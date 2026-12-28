const PROGRESS_LINE = /^\s*\{.*"type"\s*:\s*"progress".*\}\s*$/;
// Shopify CLI may print notices around the payload, and CLI 5.2 streams one
// progress object per line before it; keep only the outermost payload object.
const extractJson = (raw) => {
    const text = raw
        .split('\n')
        .filter((line) => !PROGRESS_LINE.test(line))
        .join('\n');
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start === -1 || end === -1 || end < start)
        return text;
    return text.slice(start, end + 1);
};
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const errorMessage = (value) => isRecord(value) &&
    isRecord(value.error) &&
    typeof value.error.message === 'string'
    ? value.error.message
    : null;
/**
 * Parses `shopify … --json` stdout. With `-e <env>`, CLI 5 wraps the payload
 * as `{ environments: [{ environment, result | error }] }`; this returns the
 * single environment's result, or the CLI's error message.
 */
export const parseCliOutput = (raw) => {
    let parsed;
    try {
        parsed = JSON.parse(extractJson(raw));
    }
    catch {
        return { ok: false, message: 'Shopify CLI printed no JSON' };
    }
    const entry = isRecord(parsed) && Array.isArray(parsed.environments)
        ? parsed.environments[0]
        : parsed;
    const message = errorMessage(entry) ?? errorMessage(parsed);
    if (message !== null)
        return { ok: false, message };
    const result = isRecord(entry) && 'environment' in entry ? entry.result : entry;
    return isRecord(result)
        ? { ok: true, result }
        : { ok: false, message: 'Unexpected JSON from Shopify CLI' };
};
const stringField = (record, ...keys) => {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'string')
            return value;
    }
    return null;
};
// The theme of a `theme push --json` result: CLI 4 and 5.1 use snake_case
// URLs, CLI 5.2 camelCase.
export const readPushedTheme = (result) => {
    const theme = result.theme;
    if (!isRecord(theme))
        return null;
    const id = typeof theme.id === 'number' ? String(theme.id) : stringField(theme, 'id');
    const previewUrl = stringField(theme, 'previewUrl', 'preview_url');
    const editorUrl = stringField(theme, 'editorUrl', 'editor_url');
    return id && previewUrl && editorUrl ? { id, previewUrl, editorUrl } : null;
};
// File-level rejections: `results[].errors` before CLI 5.2, `issues` after.
export const pushIssues = (result) => {
    const entries = [
        ...(Array.isArray(result.results) ? result.results : []),
        ...(Array.isArray(result.issues) ? result.issues : []),
    ];
    return entries.filter(isRecord).flatMap((entry) => {
        const file = stringField(entry, 'file', 'path') ?? 'theme';
        const errors = Array.isArray(entry.errors)
            ? entry.errors.filter((e) => typeof e === 'string')
            : [];
        const message = stringField(entry, 'message');
        return [...errors, ...(message ? [message] : [])].map((text) => ({
            file,
            message: text,
        }));
    });
};
