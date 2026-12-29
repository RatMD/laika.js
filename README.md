[![LAIKA Logo](https://raw.githubusercontent.com/RatMD/laika.js/master/.github/logo.png)](https://laika.works)

@rat.md/laika - A Vue3 Bridge for OctoberCMS
============================================

**Laika** lets you pair the power of OctoberCMS with the ease of Vue 3. Inspired by Inertia, Laika
brings your two favourites together without the headache of managing two routers.

Next stop, the Moon! ... Or visit [laika.works](https://laika.works/) first for more details.

You're currently looking at **@rat.md/laika**, which connects your Vue theme to October CMS. Its 
Vite plugin removes server-side blocks before Vue compiles your files. In the browser, laika.js 
loads the page and layout chosen by October and updates them as visitors follow links.

- [RatMD.Laika](https://github.com/RatMD/laika-plugin) (October CMS plugin)
- [@rat.md/laika](https://github.com/RatMD/laika.js) (TypeScript library) **← You’re here**
- [RatMD.Laika](https://github.com/RatMD/laika-theme) (October CMS demo theme)

> [!CAUTION]
> The Laika project is still experimental. Check the
> [upgrade guides](https://laika.works/docs/upgrade-guides) for breaking changes before updating.

## Features

- Mount your **Vue application** with the page data supplied by October CMS.
- Resolve **pages and layouts** from Vite glob imports.
- Navigate with **`<Link>`** or opt into automatic Vue links with `navigation.interceptLinks`.
- Restore **history, scroll and focus** on Back and Forward.
- Read **reactive page and site data** with `usePage()` and `useSite()`.
- Use the **Vite plugin** to extract translation keys and strip server-side blocks from Vue files.

## Requirements

- Vue `^3.5.0` for `@rat.md/laika` 0.2.2
- PHP 8.4+ and October CMS 4.0+ (4.4+ recommended) with RatMD.Laika 0.2.1.
- For theme development, use Node.js 24+ with npm, Vite and `@vitejs/plugin-vue`.

## Installation

Install [RatMD.Laika](https://github.com/RatMD/laika-plugin#installation) in October CMS.
From your theme directory, install the published npm package and Vue:

```sh
npm install "vue@^3.5.0" "@rat.md/laika@^0.2.2"
```

Starting from scratch? Follow [Create your first theme](https://laika.works/docs/first-theme)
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

Set `layout = "Home.vue"` in a page's `<october>` block. Laika renders the page in the default slot 
of `layouts/Home.vue`. Use `defineOptions({ layout: false })` to skip it.

## Documentation

See [Getting started with laika.js](https://laika.works/docs/frontend/getting-started),
[Vue layouts](https://laika.works/docs/backend/templating/layouts) and the
[API overview](https://laika.works/docs/api).

## Testing

From a checkout of this repository, run:

```sh
npm ci
npm run type-check
npm test
```

`npm test` builds the package with Vite, then runs Vitest against the public entry points. Use 
`npm run watch` to rebuild the library as you edit it.

## Copyright & License

Published under the [MIT License](LICENSE.md). \
Copyright © 2026 Sam <sam@rat.md> (https://rat.md)

Inspired by [Inertia](https://github.com/inertiajs).
