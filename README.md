[![LAIKA Logo](https://raw.githubusercontent.com/RatMD/laika.js/0.2.0/.github/logo.png)](https://laika.works)

@rat.md/laika - A Vue3 Bridge for OctoberCMS
============================================

laika.js connects your Vue 3 theme to October CMS through [RatMD.Laika](https://github.com/RatMD/laika-plugin).
The plugin prepares the page data on the server. In the browser, laika.js mounts Vue, passes the
data to your components and handles navigation between pages.

Visit [laika.works](laika.works) for more details.

- [RatMD.Laika](https://github.com/RatMD/laika-plugin) (OctoberCMS Plugin) 
- [@rat.md/laika](https://github.com/RatMD/laika.js) (TypeScript library) 
- [RatMD.Laika](https://github.com/RatMD/laika-theme) (OctoberCMS Demo Template) 

> [!CAUTION]
> The Laika project is still experimental. Check for breaking changes before upgrading.

## Features

- Mount your **Vue application** with the page data supplied by October CMS.
- Resolve **pages and layouts** from Vite glob imports.
- Navigate with **`<Link>`** or opt into automatic Vue links with `navigation.interceptLinks`.
- Restore **history, scroll and focus** on Back and Forward. See [navigation options](https://laika.works/docs/frontend/runtime/router).
- Read **reactive page and site data** with `usePage()` and `useSite()`.
- Use the **Vite plugin** to extract translation keys and strip server-side blocks from Vue files.

## Requirements

- Vue 3.5+
- October CMS 4.2+ (Recommended: 4.4+), using PHP 8.4+ with RatMD.Laika.
- Development: node.js 24+, with npm, vite and `@vitejs/plugin-vue`.

## Installation

Install [RatMD.Laika](https://github.com/RatMD/laika-plugin#installation) in your October CMS project.
From your theme directory, install the published npm package and Vue:

```sh
npm install @rat.md/laika vue@^3.5
```

If you are starting from scratch, follow [Create your first theme](https://laika.works/docs/first-theme)
to configure Vite's entry point, asset paths and manifest.

## Usage

In `vite.config.ts`, register Laika before Vue so the compiler receives only the frontend code:

```ts
import laika from '@rat.md/laika/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [
        laika(), 
        vue()
    ],
});
```

In `resources/theme.ts`, tell Laika where to find the theme's pages and layouts:

```ts
import { createApp, h } from 'vue';
import { createLaikaApp, resolveLayouts, resolvePages } from '@rat.md/laika';

createLaikaApp({
    resolve: resolvePages(import.meta.glob('../pages/**/*.vue')),
    resolveLayout: resolveLayouts(import.meta.glob('../layouts/**/*.vue')),
    setup({ App, props, plugin, root }) {
        const app = createApp({ render: () => h(App, props) });
        app.use(plugin);
        app.mount(root);
        return app;
    },
});
```

Set `layout = "Home.vue"` in a page's `<october>` block. Laika renders the page in the
default slot of `layouts/Home.vue`. Use `defineOptions({ layout: false })` to skip it.

## Documentation

See [Getting started with laika.js](https://laika.works/docs/frontend/getting-started)
and [Vue layouts](https://laika.works/docs/backend/templating/layouts).

## Testing

From a checkout of this repository, run:

```sh
npm ci
npm run type-check
npm test
```

`npm test` builds the package with Vite, then runs Vitest against the public entry points.
Use `npm run watch` to rebuild the library as you edit it.

## Copyright & License

Published under the [MIT License](LICENSE.md). \
Copyright © 2026 Sam <sam@rat.md> (https://rat.md)

Inspired by [Inertia](https://github.com/inertiajs).
