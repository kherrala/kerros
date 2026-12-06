import { defineConfig } from 'vitepress';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const academic = {
  text: 'Academic interest',
  items: [
    { text: 'Mathematical foundations', link: '/guide/geometry-mathematics' },
    { text: 'Graph theory', link: '/academic/graph-theory' },
    { text: 'Computational topology', link: '/academic/computational-topology' },
    { text: 'Geometric computation', link: '/academic/geometric-computation' },
    { text: 'Geometry & topology validation', link: '/academic/validation' },
    { text: 'Image analysis & calibration', link: '/academic/image-analysis' },
  ],
};

const kerrosDslGrammar = {
  name: 'kerros',
  scopeName: 'source.kerros',
  patterns: [
    { name: 'comment.line.number-sign.kerros', match: '#.*$' },
    { name: 'string.quoted.double.kerros', match: '"[^"]*"' },
    {
      name: 'keyword.control.kerros',
      match:
        '\\b(project|building|floor|site|roof|cone|section|room|wall|boundary|fence|door|window|gate|opening|fixture|stair|elevator|object|portal|zone|hole|slope|template|use|for|in|if|else|let|grid|expect|between|and|on|at|extends|arc|cw|ccw|major|minor|segments|polygon|enclose|serves|right-of|left-of|above|below|east-of|west-of|north-of|south-of|against|swing|into|separated-by|independent|via|attests|all-reachable|lint-clean|connected)\\b',
    },
    {
      name: 'entity.other.attribute-name.kerros',
      match:
        '\\b(origin|bearing|facing|basemap|city-buildings|cadastre|lighting|view|labels|floor-plan|excavation|coverage|datum|description|initial|exterior|elevation|height|code|size|width|depth|radius|thickness|material|model|type|sill|eave|peak|ridge|apex|color|profile|align|gap|margin|rotation|base|doors|spaces|purpose|open|from|to)\\b',
    },
    { name: 'constant.numeric.kerros', match: '\\b-?\\d+(?:\\.\\d+)?(?:m2|cm|mm|m|%|deg)?\\b' },
  ],
};

export default defineConfig({
  title: 'Kerros',
  description:
    'Open-source indoor mapping & Floorplan DSL: draw or code connected multi-floor buildings, explore in 3D and POV, and export vector PDF/SVG/DXF.',
  base: '/kerros/',
  cleanUrls: false, // Support static hosts without extensionless-URL rewrites.
  // Docker's source-only context omits .git. There is no commit timestamp to read there.
  lastUpdated: existsSync(fileURLToPath(new URL('../../.git', import.meta.url))),
  markdown: { math: true, languages: [kerrosDslGrammar] },
  head: [
    ['meta', { name: 'theme-color', content: '#f6f5ef' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&family=Space+Grotesk:wght@400;500;600;700&display=swap',
      },
    ],
    ['meta', { property: 'og:title', content: 'Kerros — Indoor mapping & Floorplan DSL' }],
    [
      'meta',
      {
        property: 'og:description',
        content: 'Author connected multi-floor buildings visually or in declarative Kerros DSL. Explore in 3D and POV, connect AI agents over MCP, and export vector PDF, SVG, and DXF.',
      },
    ],
  ],
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Floorplan DSL', link: '/guide/dsl' },
      { text: 'MCP & AI', link: '/guide/mcp' },
      { text: 'Reference', link: '/reference/schema' },
      {
        text: 'Demos',
        items: [
          { text: 'Reference editor', link: '/app.html', target: '_self' },
          { text: 'Reference viewer', link: '/viewer.html', target: '_self' },
        ],
      },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Guide',
          items: [
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Floorplan DSL', link: '/guide/dsl' },
            { text: 'MCP server & live bridge', link: '/guide/mcp' },
            { text: 'Core concepts', link: '/guide/concepts' },
            { text: 'Space geometry & walls', link: '/guide/geometry' },
            { text: 'Spaces, zones & portals', link: '/guide/ontology' },
            { text: 'Glossary', link: '/guide/glossary' },
            { text: 'The editor', link: '/guide/editor' },
            { text: 'Import features', link: '/guide/ai-import' },
            { text: 'The viewer', link: '/guide/viewer' },
            { text: 'Theming', link: '/guide/theming' },
            { text: 'Extending', link: '/guide/extending' },
          ],
        },
        {
          text: 'Developer setup',
          items: [
            { text: 'Docker development stack', link: '/guide/development' },
            { text: 'Releasing npm packages', link: '/guide/releasing' },
            { text: 'MML vector maps', link: '/guide/mml-maps' },
            { text: 'Source analysis & calibration', link: '/guide/ai-import-analysis' },
          ],
        },
        academic,
      ],
      '/academic/': [academic],
      '/reference/': [
        {
          text: 'API reference',
          items: [
            { text: '@kerros/schema', link: '/reference/schema' },
            { text: 'DSL & drawing export API', link: '/reference/dsl' },
            { text: 'Portable project format', link: '/reference/portable-format' },
            { text: '@kerros/viewer', link: '/reference/viewer' },
            { text: 'CAD conversion & SVG', link: '/reference/import' },
            { text: '@kerros/server', link: '/reference/server' },
            { text: 'AI import engine & integration', link: '/reference/ai-import' },
            { text: '@kerros/editor', link: '/reference/editor' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/kherrala/kerros' }],
    search: { provider: 'local' },
    editLink: { pattern: 'https://github.com/kherrala/kerros/edit/main/docs/:path', text: 'Edit this page on GitHub' },
    footer: { message: 'Released under the MIT License.', copyright: 'Kerros — open-source indoor mapping' },
  },
});
