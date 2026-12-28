import fs from 'fs';
import path from 'path';
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNode = (value) => isRecord(value) && typeof value.type === 'string';
const toSetting = (item) => {
    if (!isRecord(item) || typeof item.type !== 'string')
        return [];
    const num = (key) => typeof item[key] === 'number' ? item[key] : undefined;
    const options = Array.isArray(item.options)
        ? item.options.flatMap((option) => isRecord(option) && typeof option.value === 'string'
            ? [{ value: option.value }]
            : [])
        : undefined;
    return [
        {
            id: typeof item.id === 'string' ? item.id : undefined,
            type: item.type,
            min: num('min'),
            max: num('max'),
            step: num('step'),
            options,
        },
    ];
};
export const toSchema = (value) => isRecord(value)
    ? {
        settings: Array.isArray(value.settings)
            ? value.settings.flatMap(toSetting)
            : [],
    }
    : null;
// The {% schema %} of a compiled section or block (`_`-prefixed types).
export const compiledSchemaReader = (root) => {
    const cache = new Map();
    return (type) => {
        const cached = cache.get(type);
        if (cached !== undefined)
            return cached;
        const file = path.join(root, type.startsWith('_') ? 'blocks' : 'sections', `${type}.liquid`);
        const match = fs.existsSync(file)
            ? /{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema/.exec(fs.readFileSync(file, 'utf-8'))
            : null;
        const schema = match?.[1] ? toSchema(JSON.parse(match[1])) : null;
        cache.set(type, schema);
        return schema;
    };
};
// Shopify rejects a template whose setting is unknown, off its range step or
// not one of its options, one file per push; this lists them all up front.
export const settingProblems = (node, schemaOf, where) => {
    if (node.type.startsWith('@'))
        return [];
    const schema = schemaOf(node.type);
    if (!schema)
        return [`${where}: unknown type ${node.type}`];
    const defs = new Map(schema.settings.flatMap((def) => (def.id ? [[def.id, def]] : [])));
    const problems = [];
    for (const [key, value] of Object.entries(node.settings ?? {})) {
        const def = defs.get(key);
        if (!def) {
            problems.push(`${where}: unknown setting ${key}`);
            continue;
        }
        if (def.type === 'range' &&
            typeof value === 'number' &&
            def.min !== undefined &&
            def.max !== undefined &&
            def.step !== undefined) {
            const steps = (value - def.min) / def.step;
            if (value < def.min ||
                value > def.max ||
                Math.abs(steps - Math.round(steps)) > 1e-6) {
                problems.push(`${where}: ${key}=${value} is not in ${def.min}..${def.max} step ${def.step}`);
            }
        }
        if ((def.type === 'select' || def.type === 'radio') &&
            !(def.options ?? []).some((option) => option.value === value)) {
            problems.push(`${where}: ${key}=${JSON.stringify(value)} is not an option`);
        }
    }
    for (const [id, child] of Object.entries(node.blocks ?? {})) {
        problems.push(...settingProblems(child, schemaOf, `${where} > ${id}`));
    }
    for (const id of node.block_order ?? []) {
        if (!node.blocks?.[id])
            problems.push(`${where}: block_order lists ${id}`);
    }
    return problems;
};
// Problems in a template or section group file's sections.
export const fileProblems = (file, parsed, schemaOf) => {
    if (!isRecord(parsed) || !isRecord(parsed.sections))
        return [];
    return Object.entries(parsed.sections).flatMap(([id, section]) => isNode(section) ? settingProblems(section, schemaOf, `${file} ${id}`) : []);
};
// Template and section group JSON starts with Shopify's comment header.
export const parseThemeJson = (source) => JSON.parse(source.replace(/^\/\*[\s\S]*?\*\//, ''));
