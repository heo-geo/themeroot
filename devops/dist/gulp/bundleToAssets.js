import { rolldown } from 'rolldown';
import { paths } from '../paths.js';
import { getExternalDependencies, PREACT_ALIASES, } from '../external-packages.js';
// Shared rolldown → write → close pattern used by both coreScriptsBundling
// and compileSectionScripts (watch mode). bundle.write() handles all output
// types (chunk + asset) so nothing is silently dropped.
export const bundleToAssets = async (input, opts) => {
    const bundle = await rolldown({
        input,
        logLevel: 'silent',
        external: getExternalDependencies(),
        resolve: {
            alias: PREACT_ALIASES,
            extensions: ['.ts', '.tsx', '.js', '.jsx'],
        },
        transform: {
            target: 'es2020',
            define: { 'process.env.NODE_ENV': `"${opts.nodeEnv}"` },
        },
    });
    try {
        await bundle.write({
            format: 'esm',
            dir: paths.assets,
            entryFileNames: '[name].min.js',
            minify: !opts.isDev,
            sourcemap: opts.isDev,
        });
    }
    finally {
        await bundle.close();
    }
};
