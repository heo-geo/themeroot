import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { pathToFileURL } from 'url';
import { config } from '../buildConfig.js';
import { paths } from '../paths.js';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
import { buildThemeGraph, readLocaleKeys, } from '../graph/themeGraph.js';
const ok = (check, message) => ({
    check,
    status: 'ok',
    message,
});
const readText = (file) => fs.existsSync(path.join(paths.root, file))
    ? fs.readFileSync(path.join(paths.root, file), 'utf-8')
    : null;
const pinnedVersion = (tool) => {
    const mise = readText('mise.toml') ?? '';
    const match = new RegExp(`^'?${tool}'?\\s*=\\s*'([^']+)'`, 'm').exec(mise);
    return match?.[1] ?? null;
};
const versionCheck = (check, pinned, actual) => {
    if (!pinned)
        return ok(check, 'not pinned in mise.toml');
    if (!actual) {
        return {
            check,
            status: 'error',
            message: `not found (mise.toml pins ${pinned})`,
            fix: 'mise install, and put mise shims on PATH (README → Requirements)',
        };
    }
    return actual === pinned
        ? ok(check, actual)
        : {
            check,
            status: 'warning',
            message: `${actual}, but mise.toml pins ${pinned}`,
            fix: 'run commands through mise (shims on PATH, or `mise exec -- <cmd>`)',
        };
};
const shopifyCliVersion = () => {
    const result = spawnSync('shopify', ['version'], {
        encoding: 'utf-8',
        shell: process.platform === 'win32',
    });
    return result.status === 0
        ? (/\d+\.\d+\.\d+/.exec(result.stdout)?.[0] ?? null)
        : null;
};
const checkEnvironment = () => {
    const pnpmVersion = /pnpm\/(\d+\.\d+\.\d+)/.exec(process.env.npm_config_user_agent ?? '')?.[1] ?? null;
    const token = /^SHOPIFY_CLI_THEME_TOKEN=(.*)$/m.exec(readText('.env') ?? '');
    const tokenValue = token?.[1]?.trim() ?? '';
    return [
        versionCheck('node', pinnedVersion('node'), process.versions.node),
        versionCheck('pnpm', pinnedVersion('pnpm'), pnpmVersion),
        versionCheck('shopify-cli', pinnedVersion('npm:@shopify/cli'), shopifyCliVersion()),
        tokenValue.startsWith('shptka_') && !tokenValue.includes('your_token')
            ? ok('theme-token', '.env has SHOPIFY_CLI_THEME_TOKEN')
            : {
                check: 'theme-token',
                status: 'warning',
                message: 'no Theme Access token in .env — pnpm dev/push cannot connect',
                fix: 'cp .env.example .env and paste the shptka_ token (README → Setup)',
            },
        readText('shopify.theme.toml')
            ? ok('store', 'shopify.theme.toml present')
            : {
                check: 'store',
                status: 'warning',
                message: 'shopify.theme.toml missing — no store to push to',
                fix: 'cp shopify.theme.toml.example shopify.theme.toml and set the store',
            },
        fs.existsSync(path.join(paths.assets, config.packageManifestName))
            ? ok('runtime-packages', `assets/${config.packageManifestName} present`)
            : {
                check: 'runtime-packages',
                status: 'error',
                message: 'runtime packages were never bundled into assets/',
                fix: 'pnpm build:packages',
            },
    ];
};
const compiledSnippetExists = (name) => fs.existsSync(path.join(paths.snippets, `${name}.liquid`));
const checkGraph = (graph) => {
    const sectionTypes = new Set(graph.sections.map((s) => s.type));
    const blockTypes = new Set(graph.blocks.map((b) => b.type));
    const snippetNames = new Set(graph.snippets.map((s) => s.name));
    const definedTags = new Set(graph.elements.map((e) => e.tag));
    const nodes = [...graph.sections, ...graph.blocks, ...graph.snippets];
    const findings = [];
    for (const template of graph.templates) {
        for (const type of template.sections.filter((t) => !sectionTypes.has(t))) {
            findings.push({
                check: 'dangling-section',
                status: 'error',
                message: `${template.file} uses section "${type}", which has no source in src/sections/`,
            });
        }
        for (const type of template.blocks.filter((t) => t.startsWith('_') && !blockTypes.has(t))) {
            findings.push({
                check: 'dangling-block',
                status: 'error',
                message: `${template.file} uses block "${type}", which has no source in src/blocks/`,
            });
        }
    }
    for (const node of [...graph.sections, ...graph.blocks]) {
        for (const type of [...node.acceptsBlocks, ...node.staticBlocks].filter((t) => t.startsWith('_') && !blockTypes.has(t))) {
            findings.push({
                check: 'dangling-block',
                status: 'error',
                message: `${node.source} accepts block "${type}", which has no source in src/blocks/`,
            });
        }
    }
    for (const node of nodes) {
        for (const name of node.renders.filter((n) => !snippetNames.has(n) && !compiledSnippetExists(n))) {
            findings.push({
                check: 'dangling-render',
                status: 'error',
                message: `${node.source} renders "${name}", which does not exist`,
            });
        }
        for (const tag of node.customElements.filter((t) => !definedTags.has(t))) {
            findings.push({
                check: 'undefined-element',
                status: 'warning',
                message: `${node.source} uses <${tag}>, which is never defined — it renders as an unknown inline element`,
                fix: `pnpm new element ${tag.replace(`${config.developmentPrefix}-`, '')}, or use a plain element`,
            });
        }
    }
    for (const element of graph.elements.filter((e) => e.usedBy.length === 0)) {
        findings.push({
            check: 'unused-element',
            status: 'warning',
            message: `<${element.tag}> (${element.source}) is defined but never used in markup`,
        });
    }
    for (const snippet of graph.snippets.filter((s) => s.renderedBy.length === 0)) {
        findings.push({
            check: 'unused-snippet',
            status: 'warning',
            message: `${snippet.name} (${snippet.source}) is never rendered`,
        });
    }
    for (const block of graph.blocks.filter((b) => b.acceptedBy.length === 0)) {
        findings.push({
            check: 'unreachable-block',
            status: 'warning',
            message: `${block.type} is not accepted by any section or block, so merchants cannot add it`,
            fix: `add { "type": "${block.type}" } to a parent's "blocks"`,
        });
    }
    for (const section of graph.sections.filter((s) => s.usedIn.length === 0 &&
        s.presets.length === 0 &&
        s.fetchedBy.length === 0)) {
        findings.push({
            check: 'unreachable-section',
            status: 'warning',
            message: `${section.type} has no preset, no template uses it and no script fetches it`,
        });
    }
    if (graph.locales.defaultFile) {
        const keys = readLocaleKeys(graph.locales.defaultFile);
        for (const [key, files] of Object.entries(graph.locales.usedInScripts)) {
            if (!keys.has(key)) {
                findings.push({
                    check: 'missing-locale-key',
                    status: 'error',
                    message: `getLocaleString('${key}') in ${files.join(', ')} has no entry in locales/${graph.locales.defaultFile}`,
                });
            }
        }
    }
    return findings.length > 0
        ? findings
        : [
            ok('graph', `${graph.sections.length} sections, ${graph.blocks.length} blocks, ${graph.snippets.length} snippets — no dangling references`),
        ];
};
export const runDoctor = (options) => [
    ...(options.skipEnv ? [] : checkEnvironment()),
    ...checkGraph(buildThemeGraph()),
];
const print = (findings) => {
    const marks = { ok: '✓', warning: '⚠', error: '✗' };
    const colors = { ok: 'success', warning: 'warn', error: 'error' };
    for (const { check, status, message, fix } of findings) {
        console.log(getConsoleLogColors(colors[status]), `${marks[status]} [${check}] ${message}${fix ? `\n    fix: ${fix}` : ''}`);
    }
};
const entryPath = process.argv[1];
if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
    const findings = runDoctor({ skipEnv: process.argv.includes('--skip-env') });
    if (process.argv.includes('--json')) {
        console.log(JSON.stringify(findings, null, 2));
    }
    else {
        print(findings);
    }
    process.exitCode = findings.some(({ status }) => status === 'error') ? 1 : 0;
}
