import fs from 'fs';
import path from 'path';
import * as prettier from 'prettier';
import { config } from '../buildConfig.js';
import { paths } from '../paths.js';
import { getConsoleLogColors } from '../utils/getConsoleLogColors.js';
const KINDS = ['section', 'block', 'snippet', 'element'];
const NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const GROUP_PATTERN = /^\[[a-z][a-z0-9-]*\]$/;
const PREFIX = config.developmentPrefix;
const BUILDER = path.join(paths.src.sections, 'builder/section.liquid');
const ELEMENTS_INDEX = path.join(paths.src.core, 'custom-elements/index.ts');
const fail = (message) => {
    console.error(getConsoleLogColors('error'), message);
    process.exit(1);
};
const assertName = (name, label) => {
    if (!NAME_PATTERN.test(name)) {
        fail(`${label} "${name}" must be kebab-case (e.g. "promo-banner")`);
    }
};
const titleCase = (name) => name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
const pascalCase = (name) => titleCase(name).replace(/ /g, '');
const sectionLiquid = (name, withJs, react) => {
    const hook = `js-${name}-section`;
    const body = react
        ? `  <${PREFIX}-${name}>
    <script class="js-${name}-data" type="application/json">
      {
        "title": {{ section.settings.title | json }}
      }
    </script>
  </${PREFIX}-${name}>`
        : `  <h2 class="<% style.Root__title %>">{{ section.settings.title }}</h2>`;
    const schema = {
        name: titleCase(name),
        tag: 'section',
        ...(withJs ? { class: hook } : {}),
        settings: [
            {
                type: 'text',
                id: 'title',
                label: 'Title',
                default: titleCase(name),
            },
            { $fragment: 'section-padding', var: name },
        ],
        presets: [{ name: titleCase(name) }],
    };
    return `<div class="<% style.Root %>" style="<% fragments.css %>">
${body}
</div>

{% schema %}
${JSON.stringify(schema, null, 2)}
{% endschema %}
`;
};
const sectionStyle = (name) => `@use '../../scss/mixins/mq';

.Root {
  padding-top: var(--${name}-pt, 0);
  padding-bottom: var(--${name}-pb, 0);

  &__title {
    margin: 0;
  }
}
`;
const sectionScript = (name, react) => {
    const reactImports = react
        ? `import { createReactLoader } from '../../core/utils/react/create-react-loader.js'
import { App } from './app/app.js'
import { ${pascalCase(name)}DataSchema } from './app/io.js'
`
        : '';
    const reactLoader = react
        ? `
createReactLoader({
  tagName: '${PREFIX}-${name}',
  App,
  dataSelector: 'js-${name}-data',
  dataParser: (data) => ${pascalCase(name)}DataSchema.safeParse(data),
})
`
        : '';
    return `import { sectionInit } from '../../core/sections-manager/section-initializer.js'
import { makeEventNamespace } from '../../core/utils/events/makeEventNamespace.js'
${reactImports}${reactLoader}
sectionInit('js-${name}-section', {
  onInit: () => {
    const ns = makeEventNamespace()

    return () => ns.destroy()
  },
})
`;
};
const reactIo = (name) => `import { z } from 'zod'

export const ${pascalCase(name)}DataSchema = z.looseObject({
  title: z.string(),
})

export type ${pascalCase(name)}Data = z.infer<typeof ${pascalCase(name)}DataSchema>
`;
const reactApp = (name) => `import type { AppProps } from '../../../core/utils/react/create-react-loader.js'
import type { ${pascalCase(name)}Data } from './io.js'

export const App = ({ data }: AppProps<${pascalCase(name)}Data>) => (
  <h2>{data.title}</h2>
)
`;
const scaffoldSection = (name, flags) => {
    assertName(name, 'Section name');
    const react = flags.includes('--react');
    const withJs = react || flags.includes('--js');
    const dir = path.join(paths.src.sections, name);
    const files = {
        [path.join(dir, 'section.liquid')]: sectionLiquid(name, withJs, react),
        [path.join(dir, 'style.scss')]: sectionStyle(name),
    };
    if (withJs) {
        files[path.join(dir, react ? 'index.tsx' : 'index.ts')] = sectionScript(name, react);
    }
    if (react) {
        files[path.join(dir, 'app/io.ts')] = reactIo(name);
        files[path.join(dir, 'app/app.tsx')] = reactApp(name);
    }
    return {
        files,
        registered: [],
        next: [
            'Storefront strings go in locales/en.default.json and locales/es.json',
            `Add the section to a template, or add it in the Theme Editor (preset "${titleCase(name)}")`,
        ],
    };
};
const blockLiquid = (category, name) => {
    const type = `${config.blockPrefix}-${category}-${name}`;
    const schema = {
        name: titleCase(name),
        tag: null,
        settings: [
            {
                type: 'inline_richtext',
                id: 'text',
                label: 'Text',
                default: titleCase(name),
            },
            { type: 'header', content: 'Spacing (desktop)' },
            { $fragment: 'padding', var: name },
            { type: 'header', content: 'Spacing (mobile)' },
            { $fragment: 'padding', var: name, breakpoint: 'mobile' },
            { $fragment: 'border', var: name },
        ],
        presets: [{ name: titleCase(name) }],
    };
    return `{% doc %}
TODO: one or two sentences on what this block renders.

{% render '${type}' %}
{% enddoc %}

<div
  class="<% style.Root %>"
  style="<% fragments.css %>"
  {{ block.shopify_attributes }}
>
  {{ block.settings.text }}
</div>

{% schema %}
${JSON.stringify(schema, null, 2)}
{% endschema %}
`;
};
const blockStyle = (name) => `@use '../../../scss/mixins/mq';

.Root {
  padding: var(--${name}-pt-mob, 0) var(--${name}-pr-mob, 0)
    var(--${name}-pb-mob, 0) var(--${name}-pl-mob, 0);
  border: var(--${name}-border-width-mob, 0) solid
    var(--${name}-border-color, currentColor);
  border-radius: var(--${name}-radius-mob, 0);

  @include mq.media-laptop {
    padding: var(--${name}-pt, 0) var(--${name}-pr, 0) var(--${name}-pb, 0)
      var(--${name}-pl, 0);
    border-width: var(--${name}-border-width, 0);
    border-radius: var(--${name}-radius, 0);
  }
}
`;
// The Builder's first "blocks" array lists every block a merchant can add.
const registerInBuilder = (type) => {
    const source = fs.readFileSync(BUILDER, 'utf-8');
    const listStart = source.indexOf('"blocks": [');
    const listEnd = source.indexOf('\n  ]', listStart);
    const entries = [
        ...source
            .slice(listStart, listEnd)
            .matchAll(/^(\s*)\{ "type": "_[^"]+" \},?$/gm),
    ];
    const last = entries[entries.length - 1];
    if (listStart === -1 ||
        !last ||
        last.index === undefined ||
        last[1] === undefined) {
        return fail(`Could not find the blocks list in ${BUILDER}`);
    }
    const lineEnd = listStart + last.index + last[0].length;
    const withComma = last[0].endsWith(',') ? '' : ',';
    const entry = `${last[1]}{ "type": "_${type}" }`;
    const updated = source.slice(0, lineEnd) +
        withComma +
        '\n' +
        entry +
        (withComma ? '' : ',') +
        source.slice(lineEnd);
    fs.writeFileSync(BUILDER, updated, 'utf-8');
    return path.relative(paths.root, BUILDER);
};
const scaffoldBlock = (relPath) => {
    const [category, name, ...rest] = relPath.split('/');
    if (category === undefined || name === undefined || rest.length > 0) {
        return fail('Block path must be <category>/<name>, e.g. content/badge');
    }
    assertName(category, 'Block category');
    assertName(name, 'Block name');
    const dir = path.join(paths.src.blocks, category, name);
    const type = `${config.blockPrefix}-${category}-${name}`;
    return {
        files: {
            [path.join(dir, 'block.liquid')]: blockLiquid(category, name),
            [path.join(dir, 'style.scss')]: blockStyle(name),
        },
        registered: [`_${type} → Builder blocks`],
        next: [
            'Replace the TODO in the {% doc %} header',
            `Add "_${type}" to the "blocks" of every section or block that should accept it`,
        ],
    };
};
const snippetLiquid = (snippetName, name) => `{% doc %}
  TODO: one sentence on what this snippet renders.

  @param {string} text - Text to render
  @param {string} [class] - Extra classes for the root element

  @example
  {% render '${config.snippetPrefix}-${snippetName}', text: 'Hello' %}
{% enddoc %}

<div class="<% style.${pascalCase(name)} %> {{ class }}">{{ text }}</div>
`;
const snippetStyle = (name) => `.${pascalCase(name)} {
  display: block;
}
`;
const scaffoldSnippet = (relPath) => {
    const segments = relPath.split('/');
    const [first, second] = segments;
    const grouped = segments.length === 2 && GROUP_PATTERN.test(first ?? '');
    if (first === undefined || segments.length > 2 || (second && !grouped)) {
        return fail('Snippet path must be <name> or [group]/<name>');
    }
    const name = grouped && second !== undefined ? second : first;
    assertName(name, 'Snippet name');
    const snippetName = grouped ? `${first.slice(1, -1)}-${name}` : name;
    const dir = path.join(paths.src.snippets, ...segments);
    return {
        files: {
            [path.join(dir, 'snippet.liquid')]: snippetLiquid(snippetName, name),
            [path.join(dir, 'style.scss')]: snippetStyle(name),
        },
        registered: [],
        next: [
            'Replace the TODO and the example @param lines in the {% doc %} header',
            `Consumers render '${config.snippetPrefix}-${snippetName}-styles' once, outside any fetch-swapped region`,
        ],
    };
};
const elementScript = (name) => {
    const className = pascalCase(name);
    return `class ${className} extends HTMLElement {
  connectedCallback(): void {
    this.classList.add('is-ready')
  }

  disconnectedCallback(): void {
    this.classList.remove('is-ready')
  }
}

export const register${className} = (): void => {
  if (customElements.get('${PREFIX}-${name}')) return
  customElements.define('${PREFIX}-${name}', ${className})
}
`;
};
const registerElement = (name) => {
    const register = `register${pascalCase(name)}`;
    const source = fs.readFileSync(ELEMENTS_INDEX, 'utf-8');
    const imports = [...source.matchAll(/^import .+$/gm)];
    const lastImport = imports[imports.length - 1];
    const loaderEnd = source.lastIndexOf('\n}');
    if (!lastImport || lastImport.index === undefined || loaderEnd === -1) {
        return fail(`Could not find the imports and loader in ${ELEMENTS_INDEX}`);
    }
    const importEnd = lastImport.index + lastImport[0].length;
    const updated = source.slice(0, importEnd) +
        `\nimport { ${register} } from './${name}/index'` +
        source.slice(importEnd, loaderEnd) +
        `\n  ${register}()` +
        source.slice(loaderEnd);
    fs.writeFileSync(ELEMENTS_INDEX, updated, 'utf-8');
    return path.relative(paths.root, ELEMENTS_INDEX);
};
const scaffoldElement = (name) => {
    assertName(name, 'Element name');
    const dir = path.join(paths.src.core, 'custom-elements', name);
    return {
        files: { [path.join(dir, 'index.ts')]: elementScript(name) },
        registered: [`${PREFIX}-${name} → customElementsLoader()`],
        next: [
            `Use it in Liquid as <${PREFIX}-${name}>…</${PREFIX}-${name}>`,
            'Document it in docs/custom-elements.md',
        ],
    };
};
// Liquid isn't a Prettier language here; everything else matches pnpm format.
const format = async (file, content) => {
    const info = await prettier.getFileInfo(file);
    if (info.inferredParser === null)
        return content;
    const options = await prettier.resolveConfig(file);
    return prettier.format(content, { ...options, filepath: file });
};
const main = async () => {
    const [kind, target, ...flags] = process.argv.slice(2);
    const knownKind = KINDS.find((candidate) => candidate === kind);
    if (!knownKind || !target) {
        fail('Usage: pnpm new <section|block|snippet|element> <name> [--js|--react]');
        return;
    }
    const scaffold = {
        section: () => scaffoldSection(target, flags),
        block: () => scaffoldBlock(target),
        snippet: () => scaffoldSnippet(target),
        element: () => scaffoldElement(target),
    }[knownKind]();
    const existing = Object.keys(scaffold.files).find((file) => fs.existsSync(path.dirname(file)));
    if (existing) {
        fail(`${path.relative(paths.root, path.dirname(existing))} already exists`);
    }
    for (const [file, content] of Object.entries(scaffold.files)) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, await format(file, content), 'utf-8');
        console.log(getConsoleLogColors('success'), `+ ${path.relative(paths.root, file)}`);
    }
    if (knownKind === 'block') {
        const [category, name] = target.split('/');
        registerInBuilder(`${config.blockPrefix}-${category}-${name}`);
    }
    if (knownKind === 'element')
        registerElement(target);
    for (const item of scaffold.registered) {
        console.log(getConsoleLogColors('success'), `~ registered ${item}`);
    }
    console.log('\nNext:');
    for (const step of [...scaffold.next, 'Run pnpm build, then pnpm test']) {
        console.log(`  - ${step}`);
    }
};
main().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    fail(`Scaffolding failed: ${message}`);
});
