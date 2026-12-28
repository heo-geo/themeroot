import { execFileSync } from 'child_process';
import { pathToFileURL } from 'url';
import { config } from '../buildConfig.js';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
// Checks the git index, not the working tree: `pnpm dev` keeps rewriting
// assets/ with unminified, unsplit bundles, and only what gets committed
// has to be `pnpm build` output.
const PRELOADS_PATH = `snippets/${config.chunkPreloadsSnippetName}.liquid`;
const DEV_PRELOADS_MARKER = 'Dev mode';
const PRELOADED_CHUNK = /'([^']+\.js)' \| asset_url/g;
const git = (args) => execFileSync('git', args, { encoding: 'utf-8' });
// git grep exits 1 when nothing matches.
const gitLines = (args) => {
    try {
        return git(args).split('\n').filter(Boolean);
    }
    catch (error) {
        if (error instanceof Error && 'status' in error && error.status === 1) {
            return [];
        }
        throw error;
    }
};
export const findCompiledOutputProblems = () => {
    const problems = [];
    const indexedAssets = new Set(gitLines(['ls-files', '--', 'assets/']));
    for (const file of indexedAssets) {
        if (file.endsWith('.map')) {
            problems.push(`${file} is a dev source map`);
        }
    }
    for (const file of gitLines([
        'grep',
        '--cached',
        '-l',
        'sourceMappingURL=',
        '--',
        'assets/*.js',
    ])) {
        problems.push(`${file} was built by the dev watcher (has a source map)`);
    }
    if (!gitLines(['ls-files', '--', PRELOADS_PATH]).length) {
        problems.push(`${PRELOADS_PATH} is missing`);
        return problems;
    }
    const preloads = git(['show', `:${PRELOADS_PATH}`]);
    if (preloads.includes(DEV_PRELOADS_MARKER)) {
        problems.push(`${PRELOADS_PATH} is the dev placeholder (no chunks)`);
    }
    for (const [, chunk] of preloads.matchAll(PRELOADED_CHUNK)) {
        if (!indexedAssets.has(`assets/${chunk}`)) {
            problems.push(`${PRELOADS_PATH} preloads assets/${chunk}, not staged`);
        }
    }
    return problems;
};
const entryPath = process.argv[1];
if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
    const problems = findCompiledOutputProblems();
    if (problems.length === 0) {
        console.log(getConsoleLogColors('success'), '✓ staged compiled output is a production build');
    }
    else {
        console.error(getConsoleLogColors('error'), `✗ staged compiled output isn't a production build:\n` +
            problems.map((problem) => `  ${problem}`).join('\n') +
            '\n  Stop `pnpm dev`, run `pnpm build`, then stage assets/ and ' +
            'snippets/ again (`git add -A assets snippets`).');
        process.exitCode = 1;
    }
}
