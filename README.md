LAIKA for Vue and Vite
======================

> [!CAUTION]
> LAIKA is currently experimental. APIs may change before a stable release.

**LAIKA** is an Inertia-inspired Vue and Vite adapter for October CMS. It lets you build an October
CMS theme with Vue while continuing to use October components, partials, content blocks, snippets,
AJAX handlers, and other CMS features.

This package provides the browser runtime, Vue components, composables, TypeScript declarations,
and Vite integration. It is designed to be used with the
[LAIKA plugin for October CMS](https://github.com/RatMD/laika-plugin).

## Requirements

- PHP 8.4+
- October CMS 4.2+
- Vue 3
- Vite
- [LAIKA plugin](https://github.com/RatMD/laika-plugin)

## Installation

Install the JavaScript package from npm:

```sh
npm install @rat.md/laika
```

Install and configure the companion October CMS plugin separately:

```sh
php artisan plugin:install RatMD.Laika
```

## Vite Configuration

Add the LAIKA plugin to your Vite configuration:

```ts
import vue from '@vitejs/plugin-vue';
import laika from '@rat.md/laika/vite';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laika(),
        vue(),
    ],
});
```

The Vite integration extracts translation keys and removes server-side `<october>` and `<php>`
blocks from Vue components during frontend compilation.

## Creating the Vue Application

In `resources/theme.ts`, point the resolvers at the theme's pages and layouts:

```ts
import { createApp, h } from 'vue';
import { createLaikaApp, resolvePages, resolveLayouts } from '@rat.md/laika';

createLaikaApp({
    resolve: resolvePages(import.meta.glob('../pages/**/*.vue')),
    resolveLayout: resolveLayouts(import.meta.glob('../layouts/**/*.vue')),

    setup({ App, root, props, plugin }) {
        const app = createApp({
            render: () => h(App, props),
        });

        app.use(plugin);
        app.mount(root);

        return app;
    },
});
```

By default, LAIKA mounts the application on the first element matching `.app`. A different selector
can be supplied using the `rootId` option.

## Automatic Vue layouts

With `resolveLayout` configured, a page only needs `layout = "Home.vue"` in its
`<october>` block. On first render and subsequent visits Laika resolves the CMS
layout ID from `page.layout` and passes the page through the layout's default slot.
A page with no layout ID renders on its own. Without the optional resolver,
existing manual layouts continue to work.

- `defineOptions({ layout: CustomLayout })` overrides the CMS choice in Vue.
- `defineOptions({ layout: [Outer, Inner] })` nests layouts, outermost first.
- `defineOptions({ layout: false })` renders just the Vue page.

Both helpers accept lazy and eager Vite globs. Matching ignores case and the
`.vue` extension. October maps `account/Home.vue` to the layout ID `account-Home`.
Avoid a second file called `account-Home.vue` with that same ID. Missing and
ambiguous matches throw an error. You can also supply your own resolver callbacks.

The initial HTML document is a separate October CMS layout. To customise it,
use `layouts/vue-layout.htm` or `layouts/vue.htm`. Local files take precedence
over inherited files. Keep `{% laikaHead %}`, `{% vite(['resources/theme.ts']) %}`
and `{% laika %}` in the shell.

## Public API

The main `@rat.md/laika` entry point exports:

- `createLaikaApp` for application bootstrapping
- `resolvePages` and `resolveLayouts` for Vite glob resolution
- `useLaika`, `usePayload`, `useSite`, `usePage`, `useShared`, and `useTheme`
- `useRouter`, `useOctober`, `useComponent`, and `useOctoberFilter`
- `Head`, `Link`, `Flash`, `ProgressBar`, and other LAIKA Vue components
- TypeScript declarations for payloads, routing, October components, and application configuration

The `@rat.md/laika/vite` entry point exports the LAIKA Vite plugin.

## Demo

See the [LAIKA demo theme](https://github.com/RatMD/laika-demo-theme) for a complete October CMS
theme built with Vue and Vite.

## Development

```sh
npm ci
npm run type-check
npm test
```

Use Node.js 24.11 or later in the 24.x series to match CI. `npm test` builds the package
with Vite before running Vitest against the public entry points. Use `npm run build` for a
single build or `npm run watch` to rebuild on changes.

### Publishing

Configure GitHub Actions as a [trusted publisher](https://docs.npmjs.com/trusted-publishers/)
for `@rat.md/laika` on npm using `RatMD/laika.js` and the workflow filename `npm.yml`.
Publish a GitHub release with a tag matching the package version exactly (e.g. `0.1.2`).
The workflow publishes the tested build to the public npm registry under `latest`.

## Documentation

The documentation can be found on [docs.laika.works](https://docs.laika.works).

## License

Copyright © 2025–2026 [rat.md](https://rat.md).  
Published under the MIT License.
