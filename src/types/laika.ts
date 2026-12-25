import type { App, Component, ComputedRef, DefineComponent, ObjectPlugin, Plugin } from 'vue';
import type { Props, ResolveCallback, ResolveResult, ResolveTitle } from './base';
import type { OctoberComponents, OctoberPayload } from './october';

export interface ThemeObject<ThemeOptions extends Props = Props> {
    name: string | null;
    description: string | null;
    homepage: string | null;
    author: string | null;
    authorCode: string | null;
    code: string | null;
    options: ThemeOptions;
}

export interface SiteObject {
    id: number | string | null;
    name: string;
    code: string;
    url: string;
    prefix: string;
    theme: string;
    locale: string;
    fallbackLocale: string;
    timezone: string;
    contextToken: string | null;
}

export type FlashTypes = 'info' | 'error' | 'success' | 'warning';

export interface FlashObject {
    info?: string | string[];
    error?: string | string[];
    success?: string | string[];
    warning?: string | string[];
}

export interface PageObject<PageProps extends Props = Props> {
    id: string | null;
    url: string | null;
    file: string | null;
    component: string;
    props: PageProps;
    layout: string;
    theme: string;
    locale: string;
    title: string;
    head: { [id: string]: string };
    flash: FlashObject;
    content: string | null;
    placeholders: Record<string, unknown>;
}

export interface LaikaPayload<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props> {
    version: string | null;
    token: string | null;
    site: SiteObject;
    theme: ThemeObject<ThemeOptions>;
    page: PageObject<PageProps>;
    components: OctoberComponents;
    october: OctoberPayload;
    shared: SharedProps;
}

export interface LaikaAppComponentProps<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props> {
    initialPayload: LaikaPayload<PageProps, SharedProps, ThemeOptions>;
    initialComponent?: DefineComponent;
    initialLayout?: DefineComponent | null;
    resolveLayout?: ResolveCallback;
    resolveComponent: ResolveCallback;
    title?: ResolveTitle;
}

export type LaikaAppComponent<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props>
    = DefineComponent<LaikaAppComponentProps<PageProps, SharedProps, ThemeOptions>>;

export type LaikaPlugin = Plugin;

export interface LaikaRuntime<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props> {
    get component(): DefineComponent | undefined;
    get payload(): LaikaPayload | undefined;
    get layout(): any;
    get key(): number | undefined;
    title: ResolveTitle;
    resolver: ResolveCallback;
    getLayout(): any;
    setLayout(next: any): void;
}

export interface LaikaSetup<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props> {
    root: HTMLElement;
    App: LaikaAppComponent<PageProps, SharedProps, ThemeOptions> | Component; 
    props: LaikaAppComponentProps<PageProps, SharedProps, ThemeOptions>;
    payload: LaikaPayload<PageProps, SharedProps, ThemeOptions>;
    plugin: LaikaPlugin;
}

export interface LaikaNavigationOptions {
    interceptLinks?: boolean;
    history?: 'spa' | 'reload';
    scroll?: boolean;
    focus?: boolean;
}

export interface LaikaOptions<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props> {
    title?: (title: string) => string;
    resolve: (name: string) => ResolveResult;
    resolveLayout?: ResolveCallback;
    setup: (options: LaikaSetup<PageProps, SharedProps, ThemeOptions>) => App;
    rootId?: string;
    navigation?: LaikaNavigationOptions;
    onError?: (err: unknown) => void;
}

export interface LaikaVuePlugin extends ObjectPlugin<[config?: { root: HTMLElement; navigation?: LaikaNavigationOptions | undefined }]> {
    onRouterBefore(request: Request): void;
    onRouterSuccess(request: Request, response: Response, commitHistory?: () => void): void;
    onRouterFailure(request: Request, response?: Response): void;
    swap(nextPayload: LaikaPayload, preserveState?: boolean, only?: string[], commitHistory?: () => void): void;
    patch(current: LaikaPayload, next: LaikaPayload, only: string[]): LaikaPayload;
}

export type LaikaPayloadRefs<PageProps extends Props = Props, SharedProps extends Props = Props, ThemeOptions extends Props = Props> = {
    version: ComputedRef<LaikaPayload['version']>;
    token: ComputedRef<LaikaPayload['token']>;
    site: ComputedRef<LaikaPayload['site']>;
    theme: ComputedRef<LaikaPayload['theme']>;
    page: ComputedRef<LaikaPayload['page']>;
    components: ComputedRef<LaikaPayload['components']>;
    october: ComputedRef<LaikaPayload['october']>;
    shared: ComputedRef<LaikaPayload['shared']>;
};
