import starlight from '@astrojs/starlight'
import { defineConfig } from 'astro/config'
import starlightLinksValidator from 'starlight-links-validator'

const REPO = 'https://github.com/heo-geo/themeroot'

export default defineConfig({
  site: 'https://heo-geo.github.io',
  base: '/themeroot',
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'Themeroot',
      description:
        'A Shopify Online Store 2.0 starter theme built for people and coding agents.',
      logo: {
        light: './src/assets/logo-light.svg',
        dark: './src/assets/logo-dark.svg',
      },
      favicon: '/favicon.svg',
      social: [{ icon: 'github', label: 'GitHub', href: REPO }],
      customCss: [
        '@fontsource-variable/inter',
        '@fontsource-variable/space-grotesk',
        '@fontsource-variable/jetbrains-mono',
        './src/styles/theme.css',
      ],
      lastUpdated: false,
      plugins: [starlightLinksValidator()],
      sidebar: [
        {
          label: 'Start here',
          items: [
            { slug: 'getting-started' },
            { slug: 'architecture' },
            { slug: 'feature-guide' },
          ],
        },
        {
          label: 'Guides',
          items: [
            { slug: 'custom-elements' },
            { slug: 'design' },
            { slug: 'third-party-integration' },
            { slug: 'ai-workflow' },
          ],
        },
        {
          label: 'Patterns',
          collapsed: true,
          items: [{ autogenerate: { directory: 'patterns' } }],
        },
        {
          label: 'Accessibility',
          collapsed: true,
          items: [{ autogenerate: { directory: 'a11y' } }],
        },
        {
          label: 'Project intelligence',
          items: [
            { slug: 'project-intelligence', label: 'Overview' },
            { slug: 'intelligence/decisions' },
            { slug: 'intelligence/anti-patterns' },
            { slug: 'intelligence/known-issues' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { slug: 'code-style' },
            { slug: 'contributing' },
            { slug: 'security', label: 'Security' },
            { label: 'Live preview', link: 'https://themeroot.myshopify.com/' },
          ],
        },
      ],
    }),
  ],
})
