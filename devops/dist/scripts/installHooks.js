import { execFileSync } from 'child_process';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
// Runs from `prepare` on every `pnpm install`; never fails the install.
const HOOKS_PATH = '.githooks';
const git = (args) => execFileSync('git', args, { encoding: 'utf-8', stdio: 'pipe' }).trim();
const readHooksPath = () => {
    try {
        return git(['config', '--get', 'core.hooksPath']);
    }
    catch {
        return '';
    }
};
try {
    git(['rev-parse', '--is-inside-work-tree']);
    const current = readHooksPath();
    if (current === '') {
        git(['config', 'core.hooksPath', HOOKS_PATH]);
    }
    else if (current !== HOOKS_PATH) {
        console.warn(getConsoleLogColors('warn'), `⚠ core.hooksPath is "${current}", so ${HOOKS_PATH}/pre-commit ` +
            "(the compiled output check) won't run");
    }
}
catch {
    // Not a git checkout (e.g. a downloaded zip): nothing to install.
}
