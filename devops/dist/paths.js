import path from 'path';
const ROOT_DIR = process.cwd();
export const paths = {
    root: ROOT_DIR,
    assets: path.join(ROOT_DIR, 'assets'),
    snippets: path.join(ROOT_DIR, 'snippets'),
    sections: path.join(ROOT_DIR, 'sections'),
    blocks: path.join(ROOT_DIR, 'blocks'),
    locales: path.join(ROOT_DIR, 'locales'),
    src: {
        sections: path.join(ROOT_DIR, 'src/sections'),
        snippets: path.join(ROOT_DIR, 'src/snippets'),
        blocks: path.join(ROOT_DIR, 'src/blocks'),
        core: path.join(ROOT_DIR, 'src/core'),
        scss: path.join(ROOT_DIR, 'src/scss'),
        schemaFragments: path.join(ROOT_DIR, 'src/schema-fragments'),
    },
    scss: {
        // Landing zone for the auto-generated blocks SCSS aggregator — see
        // devops/gulp/blocks/blockCompilation.ts's generateBlocksScssIndex.
        blocksDir: path.join(ROOT_DIR, 'src/scss/components/blocks'),
    },
};
