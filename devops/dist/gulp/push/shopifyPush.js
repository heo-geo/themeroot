import { spawn } from 'child_process';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import path from 'path';
import { getConsoleLogColors } from '../../utils/getConsoleLogColors.js';
import { parseCliOutput, pushIssues, readPushedTheme } from './cliJson.js';
// `pnpm dev --nodelete` — the startup sync keeps files that exist only on
// the remote dev theme (forwarded to `shopify theme push --nodelete`).
const NODELETE_FLAG = '--nodelete';
// Cached dev theme ID for this process — set once by initPush()
let devThemeId = null;
let pushQueue = Promise.resolve();
// ---------------------------------------------------------------------------
// .env loader — called at module init so env vars are available early
// ---------------------------------------------------------------------------
const loadEnv = () => {
    const envPath = path.join(process.cwd(), '.env');
    if (!existsSync(envPath))
        return;
    for (const line of readFileSync(envPath, 'utf-8').split('\n')) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#'))
            continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1)
            continue;
        const key = trimmed.slice(0, eqIdx).trim();
        const value = trimmed
            .slice(eqIdx + 1)
            .trim()
            .replace(/^["'](.*)["']$/, '$1');
        // Real environment variables win over .env values (safe in CI)
        if (key && !(key in process.env))
            process.env[key] = value;
    }
};
loadEnv();
// ---------------------------------------------------------------------------
// Dev theme ID cache — persisted in .shopify-dev-theme (gitignored)
// ---------------------------------------------------------------------------
const CACHE_FILE = path.join(process.cwd(), '.shopify-dev-theme');
const getCachedTheme = () => {
    try {
        const content = readFileSync(CACHE_FILE, 'utf-8').trim();
        if (!content)
            return null;
        const parsed = JSON.parse(content);
        if (typeof parsed === 'object' &&
            parsed !== null &&
            'id' in parsed &&
            typeof parsed.id === 'string' &&
            'previewUrl' in parsed &&
            typeof parsed.previewUrl === 'string' &&
            'editorUrl' in parsed &&
            typeof parsed.editorUrl === 'string') {
            return {
                id: parsed.id,
                previewUrl: parsed.previewUrl,
                editorUrl: parsed.editorUrl,
            };
        }
        return null;
    }
    catch {
        return null;
    }
};
const setCachedTheme = (id, previewUrl, editorUrl) => {
    writeFileSync(CACHE_FILE, JSON.stringify({ id, previewUrl, editorUrl }), 'utf-8');
};
// ---------------------------------------------------------------------------
// Core spawn helper — captures stdout for JSON parsing, pipes stderr natively
// ---------------------------------------------------------------------------
const spawnShopify = (args) => new Promise((resolve, reject) => {
    // On Windows `shopify` is a .cmd shim, which Node only spawns via a shell
    const proc = spawn('shopify', args, {
        stdio: ['ignore', 'pipe', 'inherit'],
        shell: process.platform === 'win32',
    });
    let stdout = '';
    proc.stdout?.on('data', (chunk) => {
        stdout += chunk.toString();
    });
    proc.on('close', (code) => {
        if (code === 0) {
            resolve(stdout);
            return;
        }
        const output = parseCliOutput(stdout);
        const cliMessage = output.ok ? null : output.message;
        reject(new Error(`shopify ${args[0]} ${args[1]} exited with code ${code}` +
            (cliMessage ? `: ${cliMessage}` : '')));
    });
    proc.on('error', reject);
});
// Lists all themes rather than using --id, which exits 1 for a missing theme
// and would be indistinguishable from an auth or network failure
const themeExists = async (id, token) => {
    const stdout = await spawnShopify([
        'theme',
        'list',
        '-e',
        'default',
        '--password',
        token,
        '--json',
    ]);
    const output = parseCliOutput(stdout);
    if (!output.ok || !Array.isArray(output.result.themes)) {
        throw new Error(`[push] Unexpected theme list from Shopify CLI${output.ok ? '' : `: ${output.message}`}`);
    }
    return output.result.themes.some((theme) => typeof theme === 'object' &&
        theme !== null &&
        'id' in theme &&
        String(theme.id) === id);
};
// ---------------------------------------------------------------------------
// Shared result parser — logs preview/editor URLs and any file-level errors
// ---------------------------------------------------------------------------
const printPushResults = (raw) => {
    const output = parseCliOutput(raw);
    if (!output.ok) {
        console.error(getConsoleLogColors('error'), `[push] ✗ ${output.message}`);
        return;
    }
    const theme = readPushedTheme(output.result);
    if (theme) {
        console.log(getConsoleLogColors('info'), `[push] Preview:  ${theme.previewUrl}`);
        console.log(getConsoleLogColors('info'), `[push] Editor:   ${theme.editorUrl}`);
    }
    for (const { file, message } of pushIssues(output.result)) {
        console.error(getConsoleLogColors('error'), `[push] ✗ ${file}: ${message}`);
    }
};
// ---------------------------------------------------------------------------
// Init — called once at watch startup (before file watchers begin)
// ---------------------------------------------------------------------------
/**
 * Resolves the development theme to push to, then syncs all local files.
 *
 * - If a theme ID is cached in `.shopify-dev-theme`, it reuses the theme and
 *   does a full push so the remote matches local files — remote-only files are
 *   deleted unless dev was started with `pnpm dev --nodelete`. Either way,
 *   local templates/section groups/settings_data.json overwrite their remote
 *   copies, so pull Theme Editor changes first (`pnpm sync`).
 * - Otherwise — no cache, or the cached theme no longer exists on the store
 *   (deleted, or expired by Shopify) — a new development theme is created via
 *   `shopify theme push --development`, its ID is cached, and all local
 *   files are pushed as the initial state of the theme.
 *
 * Must be called before the first `enqueuePush()`.
 */
export const initPush = async () => {
    const token = process.env.SHOPIFY_CLI_THEME_TOKEN;
    if (!token) {
        throw new Error('SHOPIFY_CLI_THEME_TOKEN must be set in .env (see .env.example)');
    }
    const cached = getCachedTheme();
    const cachedExists = cached ? await themeExists(cached.id, token) : false;
    if (cached && !cachedExists) {
        console.log(getConsoleLogColors('warn'), `[push] Cached dev theme #${cached.id} no longer exists on the store — creating a new one`);
    }
    if (cached && cachedExists) {
        devThemeId = cached.id;
        if (cached.previewUrl) {
            console.log(getConsoleLogColors('info'), `[push] Preview: ${cached.previewUrl}`);
            console.log(getConsoleLogColors('info'), `[push] Editor:  ${cached.editorUrl}`);
        }
        else {
            console.log(getConsoleLogColors('info'), `[push] Using dev theme #${devThemeId} (cached in .shopify-dev-theme)`);
        }
        const keepRemoteOnly = process.argv.includes(NODELETE_FLAG);
        console.log(getConsoleLogColors('info'), keepRemoteOnly
            ? '[push] Syncing all local files to dev theme (--nodelete: remote-only files kept)...'
            : '[push] Syncing all local files to dev theme...');
        const stdout = await spawnShopify([
            'theme',
            'push',
            '-e',
            'default',
            '--password',
            token,
            '--theme',
            devThemeId,
            '--json',
            ...(keepRemoteOnly ? [NODELETE_FLAG] : []),
        ]);
        printPushResults(stdout);
        return;
    }
    if (!cached) {
        console.log(getConsoleLogColors('info'), '[push] No dev theme cached — creating one (full initial push)...');
    }
    const stdout = await spawnShopify([
        'theme',
        'push',
        '-e',
        'default',
        '--password',
        token,
        '--development',
        '--json',
    ]);
    const output = parseCliOutput(stdout);
    const theme = output.ok ? readPushedTheme(output.result) : null;
    if (!theme) {
        throw new Error(`[push] Unexpected push response from Shopify CLI${output.ok ? '' : `: ${output.message}`}`);
    }
    devThemeId = theme.id;
    setCachedTheme(devThemeId, theme.previewUrl, theme.editorUrl);
    console.log(getConsoleLogColors('success'), `[push] Dev theme #${devThemeId} created`);
    console.log(getConsoleLogColors('info'), `[push] Preview: ${theme.previewUrl}`);
    console.log(getConsoleLogColors('info'), `[push] Editor:  ${theme.editorUrl}`);
};
// ---------------------------------------------------------------------------
// Incremental push
// ---------------------------------------------------------------------------
const executePush = async (files) => {
    if (files.length === 0)
        return;
    const token = process.env.SHOPIFY_CLI_THEME_TOKEN;
    if (!token || !devThemeId) {
        throw new Error('[push] Not initialised — initPush() must complete before incremental pushes');
    }
    const onlyArgs = files.flatMap((f) => ['--only', f]);
    const args = [
        'theme',
        'push',
        '-e',
        'default',
        '--password',
        token,
        '--theme',
        devThemeId,
        '--nodelete',
        '--json',
        ...onlyArgs,
    ];
    const start = Date.now();
    console.log(getConsoleLogColors('info'), `[push] ↑ ${files.join(', ')}`);
    const stdout = await spawnShopify(args);
    console.log(getConsoleLogColors('success'), `[push] ✓ done in ${Date.now() - start}ms`);
    printPushResults(stdout);
};
/**
 * Enqueues a push of the given theme-relative file paths to Shopify.
 * Uses the dev theme ID established by `initPush()`.
 * Calls are serialised so concurrent file-change events queue up safely.
 * Errors are caught and logged; the queue advances regardless.
 */
export const enqueuePush = (files) => {
    const next = pushQueue
        .then(() => executePush(files))
        .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        console.error(getConsoleLogColors('error'), `[push] Failed: ${message}`);
    });
    pushQueue = next;
    return next;
};
