LAIKA Package / Changelog
=========================

## Version 0.2.2 (Alpha)
- Add: Share head keys across Vue and server tags and restore server values when overrides disappear.
- Update: Strip server-side Twig head blocks from Vue builds.

## Version 0.2.1 (Alpha)
- Fix: Clear local placeholders after successful page changes to prevent duplicate headings.

## Version 0.2.0 (Alpha)
- Info: Breaking change. Component metadata is optional. Declare lazy accessors with `lazy[]` on the server.
- Update: `package.json` dependencies.
- Update: Apply confirmed `only` and `require` paths together. Replace whole lists and keep unrelated props.
- Fix: Skip HTML requests for data-only components and components with a default slot.
- Fix: Keep the current payload when the server declines every requested path.

## Version 0.1.4 (Alpha)
- Add: Configure automatic Vue link handling with navigation.interceptLinks in createLaikaApp().
- Add: Restore Back and Forward visits, scroll offsets, fragment targets and keyboard focus.
- Fix: Preserve modified clicks, downloads, external targets and October AJAX controls.
- Fix: Commit history after successful GET visits and remove browser listeners on unmount.

## Version 0.1.3 (Alpha)
- Add: Declare Vue ^3.5.0 as a peer dependency.
- Add: `resolvePages()`, `resolveLayouts()` and automatic CMS layouts.
- Update: Expand layout tests and docs. Enable `noImplicitThis`.
- Update: Switch from Rollup to Vite and from Node’s test runner to Vitest.
- Update: Use npm trusted publishing.
- Fix: Correct `onRouterFailure()` arguments and clear stale layout classes.
- Remove: `setLayout()` no longer mutates page components.

## Version 0.1.2 (Alpha)
- Fix: Preserve the active October site context during link resolution.
- Fix: Correct placeholder typings for string-keyed access.

## Version 0.1.1 (Alpha)
- Update: `package.json` dependencies.
- Fix: Prevent unresolved October page links from crashing the application.

## Version 0.1.0 (Alpha)
- Info: Initial release.
