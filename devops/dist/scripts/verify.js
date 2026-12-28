// page.evaluate() callbacks run in the browser
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { paths } from '../paths.js';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
const VIEWPORTS = [
    { name: 'mobile', width: 375, height: 812 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'desktop', width: 1440, height: 900 },
];
const OUTPUT_DIR = path.join(paths.root, '.verify');
// Serious/critical axe results fail the run; moderate/minor are reported.
// Contrast depends on merchant images and colors, not code, so it only warns.
const FAILING_IMPACTS = ['serious', 'critical'];
const WARN_ONLY_RULES = ['color-contrast'];
const SETTLE_TIMEOUT = 5000;
const fail = (message) => {
    console.error(getConsoleLogColors('error'), message);
    process.exit(1);
};
const readEnv = () => {
    try {
        process.loadEnvFile(path.join(paths.root, '.env'));
    }
    catch {
        // mise (or the shell) may already provide the variables
    }
};
const storeUrl = () => {
    const toml = path.join(paths.root, 'shopify.theme.toml');
    const store = fs.existsSync(toml)
        ? /^store\s*=\s*"([^"]+)"/m.exec(fs.readFileSync(toml, 'utf-8'))?.[1]
        : undefined;
    if (!store) {
        return fail('No store in shopify.theme.toml (README → Setup)');
    }
    return `https://${store.includes('.') ? store : `${store}.myshopify.com`}`;
};
const devThemeId = () => {
    const cache = path.join(paths.root, '.shopify-dev-theme');
    if (!fs.existsSync(cache)) {
        return fail('No .shopify-dev-theme yet — run `pnpm dev` once to create it');
    }
    const raw = fs.readFileSync(cache, 'utf-8').trim();
    return /"id"\s*:\s*"?(\d+)/.exec(raw)?.[1] ?? raw;
};
const login = async (context, base) => {
    const password = process.env.STORE_PASSWORD;
    if (!password || password === 'store_password_if_needed')
        return;
    const response = await context.request.post(`${base}/password`, {
        form: { form_type: 'storefront_password', utf8: '✓', password },
    });
    if (new URL(response.url()).pathname === '/password') {
        fail('STORE_PASSWORD was rejected by the storefront password page');
    }
};
const firstHandle = async (context, url, key) => {
    const response = await context.request.get(url);
    if (!response.ok())
        return null;
    const body = await response.json();
    if (body === null || typeof body !== 'object' || !(key in body))
        return null;
    const list = Reflect.get(body, key);
    const first = Array.isArray(list) ? list[0] : null;
    const handle = first !== null && typeof first === 'object' && 'handle' in first
        ? first.handle
        : null;
    return typeof handle === 'string' ? handle : null;
};
const discoverPaths = async (context, base) => {
    const [page, collection, product] = await Promise.all([
        firstHandle(context, `${base}/pages.json?limit=1`, 'pages'),
        firstHandle(context, `${base}/collections.json?limit=1`, 'collections'),
        firstHandle(context, `${base}/products.json?limit=1`, 'products'),
    ]);
    return [
        '/',
        // Any page renders the Style Guide through its alternate template
        ...(page ? [`/pages/${page}?view=styleguide`] : []),
        `/collections/${collection ?? 'all'}`,
        ...(product ? [`/products/${product}`] : []),
        '/cart',
    ];
};
const withPreview = (base, pagePath, themeId) => {
    const url = new URL(pagePath, base);
    url.searchParams.set('preview_theme_id', themeId);
    url.searchParams.set('pb', '0');
    return url.toString();
};
// Sections load their scripts on intersection, so scroll everything into view
const scrollThrough = async (page) => {
    await page.evaluate(async () => {
        const step = Math.max(window.innerHeight / 2, 200);
        for (let y = 0; y < document.body.scrollHeight; y += step) {
            window.scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 60));
        }
        window.scrollTo(0, 0);
    });
    await page
        .waitForLoadState('networkidle', { timeout: SETTLE_TIMEOUT })
        .catch(() => undefined);
};
const overflowingElements = (page) => page.evaluate(() => {
    // scrollWidth also counts content the viewport clips, so try scrolling
    window.scrollTo(100000, window.scrollY);
    const scrolls = window.scrollX > 0;
    window.scrollTo(0, window.scrollY);
    if (!scrolls)
        return [];
    const limit = document.documentElement.clientWidth + 1;
    const describe = (el) => {
        const id = el.id ? `#${el.id}` : '';
        const cls = [...el.classList]
            .slice(0, 2)
            .map((c) => `.${c}`)
            .join('');
        return `${el.tagName.toLowerCase()}${id}${cls}`;
    };
    // Fixed elements (off-canvas drawers) and clipped content can't widen
    // the page, so only flowing elements whose box passes the edge count.
    const widensPage = (el) => {
        if (el.getBoundingClientRect().right <= limit)
            return false;
        for (let node = el; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            if (style.position === 'fixed' || style.display === 'none') {
                return false;
            }
            const isRoot = node === document.body || node === document.documentElement;
            if (node !== el && !isRoot && style.overflowX !== 'visible') {
                return false;
            }
        }
        return true;
    };
    const offenders = [...document.body.querySelectorAll('*')]
        .filter(widensPage)
        .filter((el) => !el.parentElement || !widensPage(el.parentElement))
        .slice(0, 5)
        .map(describe);
    return offenders.length > 0 ? offenders : ['(not attributable)'];
});
const isThemeAsset = (url) => /\/cdn\/shop\/t\/\d+\/assets\//.test(url) || /\/assets\/tr-/.test(url);
const checkPage = async (context, base, themeId, pagePath, viewport) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const findings = [];
    const add = (status, check, message) => findings.push({ status, check, message });
    page.on('pageerror', (error) => add('error', 'exception', error.message));
    page.on('console', (message) => {
        if (message.type() !== 'error')
            return;
        const source = message.location().url;
        if (isThemeAsset(source)) {
            add('error', 'console', `${message.text()} (${source})`);
        }
    });
    page.on('response', (response) => {
        if (response.status() >= 400 && isThemeAsset(response.url())) {
            add('error', 'asset', `${response.status()} ${response.url()}`);
        }
    });
    const url = withPreview(base, pagePath, themeId);
    const response = await page.goto(url, { waitUntil: 'load' });
    const slug = `${pagePath.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'}-${viewport.name}`;
    const screenshot = path.join(OUTPUT_DIR, `${slug}.png`);
    if (new URL(page.url()).pathname === '/password') {
        add('error', 'password', 'redirected to /password — set STORE_PASSWORD in .env');
    }
    else if (!response || response.status() >= 400) {
        add('error', 'http', `HTTP ${response?.status() ?? 'no response'}`);
    }
    else {
        const renderedTheme = await page.evaluate('window.Shopify?.theme?.id');
        if (String(renderedTheme) !== themeId) {
            add('error', 'preview', `rendered theme ${String(renderedTheme)}, expected dev theme ${themeId}`);
        }
        await scrollThrough(page);
        const overflow = await overflowingElements(page);
        if (overflow.length > 0) {
            add('error', 'overflow', `page scrolls horizontally; widest offenders: ${overflow.join(', ')}`);
        }
        const axe = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();
        for (const violation of axe.violations) {
            const targets = violation.nodes
                .slice(0, 3)
                .map((node) => node.target.join(' '))
                .join(' | ');
            add(FAILING_IMPACTS.includes(violation.impact ?? '') &&
                !WARN_ONLY_RULES.includes(violation.id)
                ? 'error'
                : 'warning', `a11y:${violation.id}`, `${violation.impact ?? 'unknown'} — ${violation.help} (${violation.nodes.length}×: ${targets})`);
        }
        await page.screenshot({ path: screenshot, fullPage: true });
    }
    await page.close();
    return {
        path: pagePath,
        viewport: viewport.name,
        url,
        screenshot: path.relative(paths.root, screenshot),
        findings,
    };
};
const print = (results) => {
    for (const result of results) {
        const errors = result.findings.filter((f) => f.status === 'error').length;
        const warnings = result.findings.length - errors;
        const color = errors > 0 ? 'error' : warnings > 0 ? 'warn' : 'success';
        const mark = errors > 0 ? '✗' : warnings > 0 ? '⚠' : '✓';
        console.log(getConsoleLogColors(color), `${mark} ${result.path} @ ${result.viewport} — ${errors} error(s), ${warnings} warning(s) → ${result.screenshot}`);
        for (const { status, check, message } of result.findings) {
            console.log(`    ${status === 'error' ? '✗' : '⚠'} [${check}] ${message}`);
        }
    }
};
const main = async () => {
    readEnv();
    const args = process.argv.slice(2);
    const asJson = args.includes('--json');
    const requested = args.filter((arg) => arg.startsWith('/'));
    const base = storeUrl();
    const themeId = devThemeId();
    fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const browser = await chromium.launch().catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        return fail(`Could not start Chromium — run \`pnpm exec playwright install chromium\`\n${message}`);
    });
    const context = await browser.newContext();
    try {
        await login(context, base);
        const pagePaths = requested.length > 0 ? requested : await discoverPaths(context, base);
        const results = [];
        for (const pagePath of pagePaths) {
            for (const viewport of VIEWPORTS) {
                results.push(await checkPage(context, base, themeId, pagePath, viewport));
            }
        }
        fs.writeFileSync(path.join(OUTPUT_DIR, 'report.json'), JSON.stringify(results, null, 2) + '\n', 'utf-8');
        if (asJson) {
            console.log(JSON.stringify(results, null, 2));
        }
        else {
            print(results);
        }
        process.exitCode = results.some((r) => r.findings.some((f) => f.status === 'error'))
            ? 1
            : 0;
    }
    finally {
        await browser.close();
    }
};
main().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    fail(`verify failed: ${message}`);
});
