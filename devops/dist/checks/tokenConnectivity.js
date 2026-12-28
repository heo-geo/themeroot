import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { paths } from '../paths.js';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
// The only file that emits Design Token CSS custom properties from
// settings.* — see docs/intelligence/decisions.md, "Design Tokens live in
// Theme Settings only". Any --theme-*/--font-*/--color-*/--button-* custom property that
// isn't declared here isn't a Design Token.
const INLINE_STYLES_SNIPPET = path.join(paths.root, 'src/snippets/[layout]/inline-styles/snippet.liquid');
const GLOBAL_TOKEN_FAMILIES = ['theme', 'font', 'color', 'button'];
const CUSTOM_PROPERTY_DECLARATION = /--([a-z0-9-]+)\s*:/g;
const CUSTOM_PROPERTY_USAGE = /var\(\s*--([a-z0-9-]+)/g;
const walkFiles = (dir, extensions) => {
    const results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            results.push(...walkFiles(fullPath, extensions));
        }
        else if (extensions.some((ext) => entry.name.endsWith(ext))) {
            results.push(fullPath);
        }
    }
    return results;
};
const findEmittedTokens = () => {
    const content = fs.readFileSync(INLINE_STYLES_SNIPPET, 'utf-8');
    const tokens = new Set();
    for (const match of content.matchAll(CUSTOM_PROPERTY_DECLARATION)) {
        const name = match[1];
        if (name !== undefined) {
            tokens.add(name);
        }
    }
    return tokens;
};
const findConsumedTokens = (files) => {
    const consumed = new Map();
    for (const file of files) {
        const content = fs.readFileSync(file, 'utf-8');
        const relPath = path.relative(paths.root, file);
        for (const match of content.matchAll(CUSTOM_PROPERTY_USAGE)) {
            const name = match[1];
            if (name === undefined) {
                continue;
            }
            const existing = consumed.get(name);
            if (existing) {
                if (!existing.includes(relPath)) {
                    existing.push(relPath);
                }
            }
            else {
                consumed.set(name, [relPath]);
            }
        }
    }
    return consumed;
};
/**
 * Cross-references every Design Token custom property emitted by
 * inline-styles/snippet.liquid against its usage across src/**\/*.scss and
 * src/**\/*.liquid.
 *
 * Fails on tokens that are emitted but never read anywhere: a Theme Settings
 * control that visibly does nothing.
 * Warns (non-failing) on var(--theme-*|--font-*|--color-*|--button-*)
 * references that aren't in the emitted set, since those are usually a typo
 * rather than a real gap — block/section-local custom properties don't share
 * these four prefixes.
 */
export const checkTokenConnectivity = () => {
    const emitted = findEmittedTokens();
    const srcFiles = [
        ...walkFiles(path.join(paths.root, 'src'), ['.scss']),
        ...walkFiles(path.join(paths.root, 'src'), ['.liquid']),
    ];
    const consumed = findConsumedTokens(srcFiles);
    const unconsumed = [...emitted].filter((name) => !consumed.has(name)).sort();
    const undefinedFamilyMembers = [...consumed.keys()]
        .filter((name) => {
        const family = name.split('-')[0];
        return (family !== undefined &&
            GLOBAL_TOKEN_FAMILIES.includes(family) &&
            !emitted.has(name));
    })
        .sort();
    if (unconsumed.length > 0) {
        const label = unconsumed.length === 1 ? 'property is' : 'properties are';
        console.error(getConsoleLogColors('error'), `✗ ${unconsumed.length} Design Token custom ${label} emitted by inline-styles but never read via var() anywhere in src/:\n` +
            unconsumed.map((name) => `  --${name}`).join('\n'));
    }
    if (undefinedFamilyMembers.length > 0) {
        console.warn(getConsoleLogColors('warn'), `⚠ ${undefinedFamilyMembers.length} var(--${GLOBAL_TOKEN_FAMILIES.join('-*|--')}-*) reference(s) look like Design Tokens but aren't emitted by inline-styles — check for a typo or a removed setting:\n` +
            undefinedFamilyMembers
                .map((name) => `  --${name}  (${(consumed.get(name) ?? []).join(', ')})`)
                .join('\n'));
    }
    if (unconsumed.length === 0 && undefinedFamilyMembers.length === 0) {
        console.log(getConsoleLogColors('success'), '✓ every Design Token is emitted and consumed');
    }
    return unconsumed.length === 0;
};
const entryPath = process.argv[1];
if (entryPath && import.meta.url === pathToFileURL(entryPath).href) {
    const ok = checkTokenConnectivity();
    process.exitCode = ok ? 0 : 1;
}
