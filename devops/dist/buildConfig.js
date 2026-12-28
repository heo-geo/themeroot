export const config = {
    developmentPrefix: 'tr',
    // Core output names (assets/)
    coreMainStylesName: 'tr-global-styles',
    coreMainScriptsName: 'tr-global-scripts',
    coreThemeCustomizerScriptsName: 'tr-theme-customizer-scripts',
    // Section / chunk
    sectionPrefix: 'tr-section',
    chunkPrefix: 'tr-chunk',
    // Named chunks produced by Rolldown manualChunks.
    // Filenames get a Rolldown-computed content hash appended at build time
    // (see chunkFileNames in sectionCompilation.ts) — these bare names are
    // only the logical chunk group id, not the final filename.
    chunks: {
        preact: 'tr-chunk-preact',
        cartApp: 'tr-chunk-cart-app',
        cartApi: 'tr-chunk-cart-api',
        shared: 'tr-chunk-shared',
    },
    // Snippet
    snippetPrefix: 'tr-snippet',
    // Block
    blockPrefix: 'tr-block',
    // Package self-hosting
    packageAssetPrefix: 'tr-pkg',
    packageManifestName: 'tr-pkg-manifest.json',
    // Generated snippet names (no .liquid extension — appended at call site)
    chunkPreloadsSnippetName: 'tr-chunk-preloads',
    importMapSnippetName: 'tr-import-map',
    themeLocalesSnippetName: 'tr-snippet-theme-locales',
    // Diagnostic report
    bundleReportName: 'tr-bundle-report.json',
    // Bundle size budgets in bytes. Keys include trailing "-" to match
    // startsWith() prefix checks.
    budgets: {
        'tr-section-': 50 * 1024,
        'tr-chunk-': 80 * 1024,
    },
};
