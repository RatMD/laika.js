import { nextTick, type App } from 'vue';
import type { LaikaNavigationOptions, LaikaRouter, LaikaRuntime, LaikaVisitOptions, OctoberPayload } from './types';

// A redirect already handed to the browser must not trigger another fallback.
export class DocumentNavigation extends Error {}

/**
 * Compile October placeholders, escaping all literal route text.
 * @param path 
 * @returns 
 */
function routePattern(path: string): RegExp {
    const source = path.split('/').filter(Boolean).map(part => {
        if (/^:\w+\?$/.test(part)) {
            return '(?:/[^/]+)?';
        } else if (/^:\w+\*$/.test(part)) {
            return '/.+';
        } else if (/^:\w+$/.test(part)) {
            return '/[^/]+';
        } else {
            return '/' + part.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&');
        }
    }).join('');
    return new RegExp('^' + source + '/?$');
}

/**
 * Match known Vue routes only. A matching classic CMS destination takes precedence.
 * @param october 
 * @returns 
 */
export function pageMatcher(october?: OctoberPayload): (url: URL) => boolean {
    const prefix = new URL(october?.baseUrl || '/', location.href).pathname.replace(/\/$/, '');
    const routes = new Map<string, boolean>();
    for (const { pattern, vue } of Object.values(october?.pages ?? {})) {
        const path = prefix + '/' + pattern.replace(/^\/+/, '');
        routes.set(path, vue === true && routes.get(path) !== false);
    }

    const matchers = Array.from(routes, ([path, vue]) => ({ match: routePattern(path), vue }));
    return url => {
        if (url.origin !== location.origin) {
            return false;
        }

        let found = false;
        for (const route of matchers) {
            if (!route.match.test(url.pathname)) {
                continue;
            }
            if (!route.vue) {
                return false;
            }
            found = true;
        }
        return found;
    };
}

/**
 * Keep modified clicks, downloads, named targets and October AJAX controls native.
 * @param event 
 * @param link 
 * @returns 
 */
export function canFollow(event: MouseEvent, link: HTMLAnchorElement): boolean {
    return !event.defaultPrevented && event.button === 0 &&
        !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey &&
        (!link.target || link.target === '_self') && link.origin === location.origin &&
        !link.relList.contains('external') && !link.hasAttribute('download') &&
        !link.closest('[data-request], [data-laika-native], [contenteditable="true"]');
}

/**
 * Resolve encoded fragment IDs without interpreting them as CSS selectors.
 * @param url 
 * @returns 
 */
function anchor(url: URL): HTMLElement | null {
    if (!url.hash) {
        return null;
    }

    try {
        return document.getElementById(decodeURIComponent(url.hash.slice(1)));
    } catch {
        return null;
    }
}

/**
 * Share history, scroll and focus between explicit GET visits and delegated links.
 * @param router 
 * @param app 
 * @param runtime 
 * @param root 
 * @param options 
 * @returns 
 */
export function withNavigation(
    router: LaikaRouter & {
        visit(url: string, options: LaikaVisitOptions, commitHistory: () => void): Promise<void>;
    },
    app: App,
    runtime: () => LaikaRuntime,
    root?: HTMLElement,
    options: LaikaNavigationOptions = {},
): LaikaRouter {
    const { history: mode = 'spa', scroll = true, focus = true, interceptLinks = false } = options;
    const restoration = history.scrollRestoration;
    const positions = new Map<number, [number, number]>();

    let current = new URL(location.href);
    let entry = Date.now();
    let sequence = entry;
    let pending = Promise.resolve();
    let disposed = false;
    let matches: ReturnType<typeof pageMatcher> | undefined;

    /**
     * Move focus independently from scrolling, after Vue has rendered the new page.
     * @param url 
     * @param saved 
     * @returns 
     */
    async function position(url: URL, saved?: [number, number]): Promise<void> {
        if (!scroll && !focus) {
            return;
        }
        await nextTick();
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

        if (disposed) {
            return;
        }

        const target = anchor(url);
        const element = target ?? document.querySelector<HTMLElement>('main');
        if (focus && element) {
            if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
                element.tabIndex = -1;
            }
            element.focus({ preventScroll: true });
        }

        if (!scroll) {
            return;
        }

        if (target && !saved) {
            target.scrollIntoView();
        } else {
            window.scrollTo({ left: saved?.[0] ?? 0, top: saved?.[1] ?? 0, behavior: 'instant' });
        }
    }

    /**
     * Serialize visits and commit history just before Vue receives the resolved page.
     * @param url 
     * @param visit 
     * @param restore 
     * @returns 
     */
    function navigate(url: URL, visit: LaikaVisitOptions = {}, restore?: number): Promise<void> {
        const task = pending.then(async () => {
            if (disposed) {
                return;
            }

            const returning = restore !== undefined;
            const samePage = current.pathname === url.pathname && current.search === url.search;
            const fragment = samePage && (current.hash !== url.hash || !!url.hash);
            const preserve = !returning && (visit.preserveState || visit.only?.length);

            if (scroll && mode === 'spa') {
                positions.set(entry, [window.scrollX, window.scrollY]);
            }

            /**
             * Keep failed requests out of history and expose the destination during setup().
             */
            function commitHistory(): void {
                if (disposed) return;
                if (restore !== undefined) {
                    entry = restore;
                } else if (history.state?.laikaEntry === entry) {
                    if (visit.replace || current.href === url.href) {
                        history.replaceState(history.state, '', url.href);
                    } else {
                        history.pushState({ laikaEntry: ++sequence }, '', url.href);
                        entry = sequence;
                    }
                }
                current = url;
            }

            if (!fragment || preserve || visit.force) {
                try {
                    await router.visit(url.href, visit, commitHistory);
                } catch (error) {
                    if (error instanceof DocumentNavigation) {
                        return;
                    }
                    throw error;
                }
            } else {
                commitHistory();
            }

            if (!disposed && !preserve) {
                await position(url, returning ? positions.get(entry) : undefined);
            }
        });
        pending = task.catch(() => undefined);
        return task;
    }

    /**
     * Fallback to the browser for unmanaged history entries and unsupported responses.
     * @param event 
     * @returns 
     */
    function restore(event: PopStateEvent): void {
        const url = new URL(location.href);
        if (typeof event.state?.laikaEntry !== 'number' && current.hash !== url.hash && current.pathname === url.pathname && current.search === url.search) {
            // Native fragment jumps have no Laika state. Keep them in the same document.
            entry = ++sequence;
            current = url;
            history.replaceState({ ...history.state, laikaEntry: entry }, '');
            return;
        }
        if (mode === 'reload' || typeof event.state?.laikaEntry !== 'number') {
            location.reload();
            return;
        }
        void navigate(url, {}, event.state.laikaEntry).catch(() => location.reload());
    }

    /**
     * Route plain anchors, including links inside CMS rich text.
     * @param event 
     * @returns 
     */
    function follow(event: MouseEvent): void {
        if (!(event.target instanceof Element)) {
            return;
        }

        const link = event.target.closest<HTMLAnchorElement>('a[href]');
        if (!link || !canFollow(event, link)) {
            return;
        }

        const url = new URL(link.href);
        matches ??= pageMatcher(runtime().payload?.october);
        if (!matches(url)) {
            return;
        }

        event.preventDefault();
        void navigate(url).catch(() => location.assign(url.href));
    }

    history.replaceState({ ...history.state, laikaEntry: entry }, '');
    if (scroll && mode === 'spa') {
        history.scrollRestoration = 'manual';
    }
    if (interceptLinks) {
        root?.addEventListener('click', follow);
    }

    window.addEventListener('popstate', restore);
    app.onUnmount(() => {
        disposed = true;
        root?.removeEventListener('click', follow);
        window.removeEventListener('popstate', restore);
        history.scrollRestoration = restoration;
    });

    return {
        ...router,
        get: (url, opts) => navigate(new URL(url, location.href), opts),
        visit: (url, opts) => !opts?.method || opts.method === 'get'
            ? navigate(new URL(url, location.href), opts)
            : router.visit(url, opts),
    };
}
