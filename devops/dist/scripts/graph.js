import fs from 'fs';
import path from 'path';
import { paths } from '../paths.js';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
import { buildThemeGraph } from '../graph/themeGraph.js';
// Usage:
//   pnpm graph            write theme-graph.json and print a summary
//   pnpm graph <query>    print every node whose id or source contains <query>
const OUTPUT = path.join(paths.root, 'theme-graph.json');
const main = () => {
    const query = process.argv[2]?.toLowerCase();
    const graph = buildThemeGraph();
    if (!query) {
        fs.writeFileSync(OUTPUT, JSON.stringify(graph, null, 2) + '\n', 'utf-8');
        console.log(getConsoleLogColors('success'), `✓ theme-graph.json: ${graph.sections.length} sections, ` +
            `${graph.blocks.length} blocks, ${graph.snippets.length} snippets, ` +
            `${graph.elements.length} custom elements, ` +
            `${graph.fragments.length} schema fragments, ` +
            `${graph.templates.length} templates/groups`);
        return;
    }
    const matches = [
        ...graph.sections.map((node) => ({ kind: 'section', id: node.type, node })),
        ...graph.blocks.map((node) => ({ kind: 'block', id: node.type, node })),
        ...graph.snippets.map((node) => ({ kind: 'snippet', id: node.name, node })),
        ...graph.elements.map((node) => ({ kind: 'element', id: node.tag, node })),
        ...graph.fragments.map((node) => ({
            kind: 'fragment',
            id: node.name,
            node,
        })),
        ...graph.templates.map((node) => ({
            kind: 'template',
            id: node.file,
            node,
        })),
    ].filter(({ id, node }) => id.toLowerCase().includes(query) ||
        ('source' in node && node.source.toLowerCase().includes(query)));
    if (matches.length === 0) {
        console.error(getConsoleLogColors('error'), `No node matches "${query}"`);
        process.exitCode = 1;
        return;
    }
    console.log(JSON.stringify(matches, null, 2));
};
main();
