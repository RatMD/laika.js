import type { DefineComponent } from 'vue';
import type { ResolveCallback, ResolvedComponent } from './types';
import { unwrapModule } from './utils';

/**
 * Index a Vite glob once, including October's flattened layout IDs and Studly page names.
 * @param files Eager modules or lazy imports keyed by their Vite paths.
 * @param directory Theme directory to strip from each path.
 * @returns Component resolver with deterministic collision handling.
 */
function indexGlob(files: Record<string, unknown>, directory: 'pages' | 'layouts'): ResolveCallback {
    const paths = new Map<string, string[]>();
    const prefix = new RegExp('^(?:.*?/)?' + directory + '/', 'i');

    /** Normalise Vite paths and CMS identifiers without dropping nested segments.
     * @param name Path or identifier.
     * @returns Case-insensitive key without a Vue extension.
     */
    function key(name: string): string {
        const path = name.trim().replaceAll('\\', '/').replace(/^(?:\.\.?\/)+/, '')
            .replace(/^\//, '').replace(/\.vue$/i, '').toLowerCase();
        return directory === 'layouts' ? path.replaceAll('/', '-') : path.replace(/[-_ ]/g, '');
    }

    for (const path of Object.keys(files)) {
        const id = key(path.replaceAll('\\', '/').replace(prefix, ''));
        paths.set(id, [...(paths.get(id) ?? []), path]);
    }

    /**
     * Load only the requested module, leaving Vite to cache dynamic imports.
     * @param name CMS name or layout ID.
     * @returns Resolved Vue component.
     */
    return async function resolve(name: string): Promise<DefineComponent> {
        const matches = paths.get(key(name));
        if (!matches?.length) throw new Error(`Laika: no match for "${name}" in ${directory}/.`);
        if (matches.length > 1) {
            throw new Error(`Laika: ambiguous "${name}" in ${directory}/: ${matches.join(', ')}`);
        }
        const entry = files[matches[0]!];
        const module = typeof entry === 'function' ? await entry() : entry;
        const component = unwrapModule<DefineComponent>(module);
        if (!component || !['object', 'function'].includes(typeof component)) {
            throw new Error(`Laika: invalid Vue component in ${matches[0]}.`);
        }
        return component;
    };
}

/**
 * Resolve CMS page names from a Vite glob.
 * @param files Page imports.
 * @returns Page resolver for createLaikaApp.
 */
export function resolvePages(files: Record<string, unknown>): ResolveCallback {
    return indexGlob(files, 'pages');
}

/**
 * Resolve CMS layout IDs from a Vite glob.
 * @param files Layout imports.
 * @returns Layout resolver for createLaikaApp.
 */
export function resolveLayouts(files: Record<string, unknown>): ResolveCallback {
    return indexGlob(files, 'layouts');
}

/**
 * Only load a CMS layout when the page has no explicit Vue layout option.
 * @param page Resolved Vue page.
 * @param name October layout identifier.
 * @param resolve Optional layout resolver.
 * @returns Automatic layout or null when the page controls composition.
 */
export async function automaticLayout(
    page: ResolvedComponent,
    name: string | null | undefined,
    resolve?: ResolveCallback,
): Promise<DefineComponent | null> {
    if (!resolve || !name?.trim() || page.layout !== undefined) return null;
    return unwrapModule<DefineComponent>(await resolve(name));
}
