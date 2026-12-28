import { execFileSync } from 'child_process';
import { pathToFileURL } from 'url';
const GENERATED_PATHS = [
    'assets/',
    'sections/',
    'blocks/',
    'snippets/',
    'devops/dist/',
    ':(glob)src/**/style.ts',
    'src/scss/components/blocks/_index.scss',
];
export const findBuildOutputChanges = (root = process.cwd()) => {
    const output = execFileSync('git', [
        'ls-files',
        '--modified',
        '--deleted',
        '--others',
        '--exclude-standard',
        '-z',
        '--',
        ...GENERATED_PATHS,
    ], { cwd: root, encoding: 'utf-8', stdio: 'pipe' });
    return [...new Set(output.split('\0').filter(Boolean))].sort();
};
const entryPath = process.argv[1];
if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
    const changes = findBuildOutputChanges();
    if (changes.length === 0) {
        console.log('✓ generated output matches the git index');
    }
    else {
        console.error('Generated output is missing from the index or differs from it:\n' +
            changes.map((file) => `  ${file}`).join('\n') +
            '\nRun pnpm build, review and stage the generated files, then retry.');
        process.exitCode = 1;
    }
}
