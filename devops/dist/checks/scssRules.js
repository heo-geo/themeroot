// Blanks comments and string contents with spaces so braces inside them
// don't count and indexes still point at the original source.
const mask = (source) => {
    let out = '';
    let i = 0;
    while (i < source.length) {
        const char = source[i];
        const next = source[i + 1];
        if (char === '/' && next === '/') {
            const end = source.indexOf('\n', i);
            const stop = end === -1 ? source.length : end;
            out += ' '.repeat(stop - i);
            i = stop;
        }
        else if (char === '/' && next === '*') {
            const end = source.indexOf('*/', i + 2);
            const stop = end === -1 ? source.length : end + 2;
            out += source.slice(i, stop).replace(/[^\n]/g, ' ');
            i = stop;
        }
        else if (char === '"' || char === "'") {
            let j = i + 1;
            while (j < source.length && source[j] !== char) {
                j += source[j] === '\\' ? 2 : 1;
            }
            out += char + ' '.repeat(Math.max(0, j - i - 1)) + char;
            i = j + 1;
        }
        else {
            out += char;
            i += 1;
        }
    }
    return out;
};
// Every style rule in an SCSS file with its depth: 1 at the top level, plus one
// per enclosing style rule (at-rules such as @include and @media don't count).
export const scssRules = (source) => {
    const text = mask(source);
    const rules = [];
    const stack = [];
    let start = 0;
    let i = 0;
    while (i < text.length) {
        const char = text[i];
        if (char === '#' && text[i + 1] === '{') {
            i = text.indexOf('}', i) + 1 || text.length;
            continue;
        }
        if (char === '{') {
            const prelude = text.slice(start, i);
            const offset = prelude.length - prelude.trimStart().length;
            const selector = prelude.trim();
            const isRule = selector !== '' && !selector.startsWith('@');
            if (isRule) {
                rules.push({
                    selector: source.slice(start + offset, start + offset + selector.length),
                    index: start + offset,
                    depth: stack.filter(Boolean).length + 1,
                });
            }
            stack.push(isRule);
            start = i + 1;
        }
        else if (char === '}') {
            stack.pop();
            start = i + 1;
        }
        else if (char === ';') {
            start = i + 1;
        }
        i += 1;
    }
    return rules;
};
const splitSelectors = (selector) => selector
    .replace(/\/\/[^\n]*/g, '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
const BEM_CHILD = /^\.([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*?)(__|--)/;
// The block of a top-level rule made only of `.block__element` /
// `.block--modifier` selectors, which belongs inside `.block { &__element … }`.
// A list that mixes blocks shares declarations and can't move as is.
export const flatBemBlock = (rule) => {
    if (rule.depth > 1)
        return null;
    const blocks = new Set(splitSelectors(rule.selector).map((selector) => BEM_CHILD.exec(selector)?.[1]));
    const [block] = blocks;
    return blocks.size === 1 && block ? block : null;
};
const GLOBAL = /:global\([^)]*\)/g;
const CAMEL_PART = /(?:__|--)([a-z0-9]+(?:-[a-z0-9]+)*)?[A-Z][A-Za-z0-9-]*/g;
// Element and modifier names that aren't kebab-case (`__arrowIcon`,
// `--fadeLeft`). Block names may be PascalCase (`.Root`); `:global()` classes
// belong to other code.
export const camelBemNames = (rule) => [...rule.selector.replace(GLOBAL, '').matchAll(CAMEL_PART)].map(([name]) => name);
