import type {
    ComponentsFacade,
    LaikaAppComponent,
    LaikaPayload,
    LaikaPayloadRefs,
    LaikaRouter,
    LaikaRuntime,
    LaikaVuePlugin,
    OctoberAPI,
    OctoberComponentHandle,
    Props,
    ResolvedComponent,
    ResolveResult,
} from "./types";
import {
    type ComputedRef,
    type DefineComponent,
    type PropType,
    type VNode,
    computed,
    defineComponent,
    h,
    markRaw,
    ref,
    shallowRef,
    Fragment,
} from "vue";
import { ProgressBar } from "./components/progress-bar";
import { createOctober, provideOctober } from "./plugins/use-october";
import { getProgressBar } from "./plugins/get-progress-bar";
import { getByPath, parseOnlyHeader, setByPath, unwrapModule } from "./utils";
import { DocumentNavigation, withNavigation } from "./navigation";
import { createRouter, provideRouter } from "./plugins/use-router";
import { useComponent } from "./plugins/use-component";
import { automaticLayout } from "./resolvers";
import { payload, placeholders } from "./state";

// States
const component = shallowRef<ResolvedComponent>();
const cmsLayout = shallowRef<DefineComponent | null>(null);
let layoutResolver: ((name: string) => ResolveResult) | undefined;
const layoutOverride = shallowRef<ResolvedComponent['layout']>();
const layout = computed(() => {
    if (layoutOverride.value !== undefined) return layoutOverride.value;
    const explicit = component.value?.layout;
    return explicit === undefined ? cmsLayout.value : explicit;
});
const key = ref<number | undefined>(undefined);

// Runtime
const runtime: LaikaRuntime = {
    get component() { return component.value; },
    get payload() { return payload.value; },
    get layout() { return layout.value; },
    get key() { return key.value; },
    title: (title: string) => title,
    resolver: () => { throw new Error('not implemented') },
    getLayout: () => layout.value,
    setLayout: (next: any) => { layoutOverride.value = next ?? undefined; },
};

// Extensions
let router: LaikaRouter | undefined;
let october: OctoberAPI | undefined;


export const App: LaikaAppComponent = defineComponent({
    /**
     * Component Name
     */
    name: "Laika",

    /**
     * Component Properties
     */
    props: {
        initialPayload: {
            type: Object as PropType<LaikaPayload>,
            required: true
        },
        initialComponent: {
            type: Object as PropType<DefineComponent>,
            required: false,
        },
        initialLayout: Object as PropType<DefineComponent | null>,
        resolveLayout: Function as PropType<(name: string) => ResolveResult>,
        resolveComponent: {
            type: Function as PropType<(name: string) => ResolveResult>,
            required: true,
        },
        title: {
            type: Function as PropType<(title: string) => string>,
            required: false,
            default: (t: string) => t,
        },
    },

    /**
     * Setup Laika Application
     * @param props
     * @returns
     */
    setup({ initialPayload, initialComponent, initialLayout, resolveLayout, resolveComponent, title: titleCallback }) {
        placeholders.clear();
        payload.value = initialPayload;
        layoutOverride.value = undefined;
        layoutResolver = resolveLayout;
        cmsLayout.value = initialLayout ?? null;
        key.value = void 0;

        // Set
        component.value = initialComponent ? markRaw(unwrapModule<ResolvedComponent>(initialComponent)) : void 0;
        if (!component.value) {
            Promise
                .resolve(resolveComponent(initialPayload.page.component))
                .then(async mod => {
                    const page = unwrapModule<ResolvedComponent>(mod);
                    cmsLayout.value = await automaticLayout(page, initialPayload.page.layout, resolveLayout);
                    component.value = markRaw(page);
                })
                .catch(console.error);
        }
        runtime.title = titleCallback ?? runtime.title;
        runtime.resolver = resolveComponent;

        // Set Title
        if ('page' in initialPayload && 'title' in initialPayload.page) {
            document.title = (runtime.title ?? ((x) => x))(initialPayload.page.title) || '';
        }

        // Return
        return () => {
            if (!component.value || !payload.value) {
                return null;
            }

            const props = payload.value.page.props ?? {};
            const child = h(component.value, { ...(props as any), key: key.value });

            // Get User Component
            let userComponent: VNode;

            const childLayout = layout.value;
            if (!childLayout) {
                userComponent = child;
            } else if (typeof childLayout === "function") {
                userComponent = childLayout(h, child);
            } else {
                const layouts = (Array.isArray(childLayout) ? childLayout : [childLayout]) as any[];
                userComponent = layouts
                    .slice()
                    .reverse()
                    .reduce<VNode>((acc, L) => h(L, { ...(props as any) }, () => acc), child as any);
            }

            // Render
            return h(Fragment, null, [
                h(ProgressBar),
                userComponent,
            ]);
        };
    },
});

/**
 * Handle Components
 * @returns 
 */
export function createComponentsFacade(): ComponentsFacade {
    const { components } = usePayload();

    return new Proxy({} as ComponentsFacade, {
        get(_t, prop) {
            if (prop === "has") {
                return (alias: string) => !!components.value && alias in components.value;
            }
            if (prop === "get") {
                return (alias: string): OctoberComponentHandle | null => {
                    if (!components.value || !(alias in components.value)) {
                        return null;
                    } else {
                        return useComponent(alias);
                    }
                };
            }

        if (typeof prop !== "string") {
            return undefined;
        }
        if (!components.value || !(prop in components.value)) return null;
            return useComponent(prop);
        },
    });
}

/**
 * Laika Vue Plugin
 */
export const plugin: LaikaVuePlugin = {
    /**
     * Install Laika Plugin
     * @param app 
     */
    install(app, config) {
        const self = this;
        const getRuntime = () => runtime;
        
        // Composable
        const componentsFacade = createComponentsFacade();
        const progress = getProgressBar();

        // install router plugin
        router = createRouter(getRuntime, {
            onBefore: async (request) => { 
                progress.start();
                await self.onRouterBefore(request);
            },
            onSuccess: async (request, response, commitHistory) => {
                progress.done();
                await self.onRouterSuccess(request, response, commitHistory);
            },
            onFailure: async (_error, request, response) => {
                progress.fail();
                await self.onRouterFailure(request, response);
            }
        });
        if (typeof window !== 'undefined') {
            router = withNavigation(router, app, getRuntime, config?.root, config?.navigation);
        }
        provideRouter(router, app);

        // install october plugin
        october = createOctober(
            getRuntime,
            router as LaikaRouter,
            async (nextPayload, only) => this.swap(nextPayload as LaikaPayload, true, only),
        );
        provideOctober(october, app);

        // Attach global properties
        Object.defineProperty(app.config.globalProperties, '$laika', {
            get: () => runtime
        });
        Object.defineProperty(app.config.globalProperties, '$router', {
            get: () => router
        });
        Object.defineProperty(app.config.globalProperties, '$payload', {
            get: () => runtime.payload
        });
        Object.defineProperty(app.config.globalProperties, '$site', {
            get: () => runtime.payload?.site || {}
        });
        Object.defineProperty(app.config.globalProperties, '$theme', {
            get: () => runtime.payload?.theme || {}
        });
        Object.defineProperty(app.config.globalProperties, '$page', {
            get: () => runtime.payload?.page || {}
        });
        Object.defineProperty(app.config.globalProperties, '$components', {
            get: () => componentsFacade
        });
        Object.defineProperty(app.config.globalProperties, '$october', {
            get: () => october
        });
        Object.defineProperty(app.config.globalProperties, '$shared', {
            get: () => runtime.payload?.shared || {}
        });
    },

    /**
     * Reserve a hook for work before a navigation request.
     * @param request 
     */
    async onRouterBefore(request) {
        // may add custom user hooks?
    },

    /**
     * Apply the navigation response or fall back to a full page load.
     * @param request 
     * @param response 
     */
    async onRouterSuccess(request, response, commitHistory) {
        // may add custom user hooks?

        if (response.status === 409) {
            const loc = response.headers.get("X-Laika-Location");
            window.location.assign(loc || request.url);
            throw new DocumentNavigation("Laika redirect");
        }

        if (!response.ok) {
            window.location.assign(request.url);
            throw new DocumentNavigation("Navigation fallback");
        }

        const only = parseOnlyHeader(
            response.headers.get("X-Laika-Only") ?? request.headers.get("X-Laika-Only"),
        );
        const data = (await response.json()) as LaikaPayload;

        // An empty selection means the server declined every requested field.
        if (!only.length && response.headers.has("X-Laika-Only")) {
            commitHistory?.();
            return;
        }
        
        const preserveState = request.headers.get("X-Laika-Preserve-State") === "1";
        await this.swap(data, preserveState, only, commitHistory);
    },

    /**
     * Reserve a hook for handling failed navigation requests.
     * @param request 
     * @param response 
     */
    async onRouterFailure(request, response) {
        // may add custom user hooks?
    },

    /**
     * Swap current Payload
     * @param nextPayload 
     * @param preserveState 
     * @param only 
     */
    async swap(nextPayload: LaikaPayload, preserveState?: boolean, only?: string[], commitHistory?: () => void) {
        const current = payload.value;
        const next = only?.length && current ? this.patch(current, nextPayload, only) : nextPayload;
        const pageChanged = !!nextPayload.page?.component && (!only?.length || next.page.component !== current?.page.component);
        const page = pageChanged
            ? unwrapModule<ResolvedComponent>(await runtime.resolver(next.page.component))
            : component.value;

        // Resolve lazy imports before changing the URL, then publish the new page synchronously.
        const updateLayout = page && (pageChanged || next.page?.layout !== current?.page?.layout);
        const resolved = page && updateLayout ? await automaticLayout(page, next.page?.layout, layoutResolver) : null;
        commitHistory?.();
        if (pageChanged) {
            placeholders.clear();
        }
        if (page && updateLayout) {
            layoutOverride.value = undefined;
            cmsLayout.value = resolved;
            component.value = markRaw(page);
        }
        payload.value = next;

        // Set body class
        if ('page' in nextPayload && nextPayload.page) {
            const currTheme = document.body.dataset.theme;
            const nextTheme = (nextPayload.page.theme || '').trim().toLowerCase();
            if (currTheme !== nextTheme && nextTheme !== '') {
                document.body.classList.remove(`theme-${currTheme}`);
                document.body.classList.add(`theme-${nextTheme}`);
                document.body.dataset.theme = nextTheme;
            }

            const currLayout = document.body.dataset.layout;
            const nextLayout = (next.page?.layout || '').trim().toLowerCase();
            if (currLayout !== nextLayout) {
                if (currLayout) {
                    document.body.classList.remove(`layout-${currLayout}`);
                }
                if (nextLayout) {
                    document.body.classList.add(`layout-${nextLayout}`);
                }
                document.body.dataset.layout = nextLayout;
            }

            const currPage = document.body.dataset.page;
            const nextPage = (nextPayload.page.id || '').trim().toLowerCase();
            if (currPage !== nextPage && nextPage !== '') {
                document.body.classList.remove(`page-${currPage}`);
                document.body.classList.add(`page-${nextPage}`);
                document.body.dataset.page = nextPage;
            }
            
            // Parse new tags
            const newTags = { ...(nextPayload.page.head ?? {}) };
            const newNodes = new Map<string, Element>();

            const temp = document.createElement("head");
            for (const [id, html] of Object.entries(newTags)) {
                temp.innerHTML = html.trim();
                const el = temp.firstElementChild;
                if (!el) {
                    continue;
                }

                el.setAttribute("data-laika-id", id);
                temp.removeChild(el);

                newNodes.set(id, el);
            }

            // Iterate existing <head> Tags
            const usedIds = new Set<string>();
            const oldTags = document.head.querySelectorAll<HTMLElement>('[data-laika-id]');
            for (const el of nextPayload.page.head ? Array.from(oldTags) : []) {
                const id = el.getAttribute("data-laika-id");
                if (!id) {
                    continue;
                }

                const newEl = newNodes.get(id);
                if (!newEl) {
                    el.remove();
                    continue;
                }

                usedIds.add(id);
                if (el.outerHTML === newEl.outerHTML) {
                    continue;
                }

                document.head.replaceChild(newEl, el);
            }

            // Append new tags
            const childs = document.head.querySelectorAll<HTMLElement>('[data-laika-id]');
            const last = childs.length > 0 ? childs[childs.length-1]?.nextElementSibling : null;
            for (const [id, el] of nextPayload.page.head ? newNodes : []) {
                if (!usedIds.has(id)) {
                    if (last) {
                        document.head.insertBefore(el, last);
                    } else {
                        document.head.appendChild(el);
                    }
                }
            }
        }

        // Set Document Title
        if ('page' in nextPayload && 'title' in nextPayload.page) {
            const title = payload.value?.page?.title;
            if (title) {
                document.title = (runtime.title ?? ((x) => x))(title) || 'Laika Unknown Title';
            }
        }

        key.value = preserveState ? key.value : Date.now();
    },
    
    /**
     * Patch current Payload
     * @param current 
     * @param next 
     * @param only 
     * @returns 
     */
    patch(current: LaikaPayload, next: LaikaPayload, only: string[]): LaikaPayload {
        let out: any = { ...(current as any) };

        for (const path of only) {
            if (!path || path.split(".").some(key => ["__proto__", "prototype", "constructor"].includes(key))) {
                continue;
            }

            // If the server returned a top-level replacement, accept it
            if (!path.includes('.')) {
                if (Object.prototype.hasOwnProperty.call(next, path)) {
                    out[path] = (next as any)[path];
                }
                continue;
            }

            // Dot-path patch: set only what was requested, if it exists in next
            const val = getByPath(next as any, path);
            if (val !== undefined) {
                out = setByPath(out as any, path, val);
            }
        }

        return out as LaikaPayload;
    }
};

/**
 * Provide Composable Support
 * @returns 
 */
export function useLaika<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props>(): LaikaRuntime<PageProps, SharedProps, ThemeOptions> {
    return runtime;
}

/**
 * Provide Composable Support
 * @returns 
 */
export function usePayload<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props>(): LaikaPayloadRefs<PageProps, SharedProps, ThemeOptions> {
    return {
        version: computed(() => payload.value?.version),
        token: computed(() => payload.value?.token),
        site: computed(() => payload.value?.site),
        theme: computed(() => payload.value?.theme),
        page: computed(() => payload.value?.page),
        components: computed(() => payload.value?.components),
        october: computed(() => payload.value?.october),
        shared: computed(() => payload.value?.shared),
    } as LaikaPayloadRefs<PageProps, SharedProps, ThemeOptions>;
}

/**
 * Provide Composable Support
 * @returns 
 */
export function useSite() {
    return computed(() => payload.value?.site) as ComputedRef<LaikaPayload<Props, Props, Props>['site']|undefined>;
}

/**
 * Provide Composable Support
 * @returns 
 */
export function usePage<PageProps extends Props = Props>() {
    return computed(() => payload.value?.page) as ComputedRef<LaikaPayload<PageProps, Props, Props>['page']|undefined>;
}

/**
 * Provide Composable Support
 * @returns 
 */
export function useShared<SharedProps extends Props = Props>() {
    return computed(() => payload.value?.shared) as ComputedRef<LaikaPayload<Props, SharedProps, Props>['shared']|undefined>;
}

/**
 * Provide Composable Support
 * @returns 
 */
export function useTheme<ThemeOptions extends Props = Props>() {
    return computed(() => payload.value?.theme) as ComputedRef<LaikaPayload<Props, Props, ThemeOptions>['theme']|undefined>;
}
