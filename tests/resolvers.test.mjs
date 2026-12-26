import assert from 'node:assert/strict';
import { createRenderer, h } from 'vue';
import { afterEach, describe, it, vi } from 'vitest';
import { createLaikaApp, laikaPlugin, resolveLayouts, resolvePages, useLaika, useRouter } from '@rat.md/laika';

afterEach(() => vi.unstubAllGlobals());

const Home = { name: 'Home' };
const Account = { name: 'Account' };

// A cached import must never acquire a layout from a previous visit.
const Index = Object.freeze({ name: 'Index' });
const pages = {
    Index,
    Profile: { name: 'Profile' },
    Manual: { layout: Account },
    Nested: { layout: [Home, Account] },
    Bare: { layout: false },
};

/**
 * Provide the DOM hooks used to read the initial payload and update page metadata.
 * @param {string} component Initial page name.
 * @returns {void}
 */
function mockBrowser(component) {
    const page = { component, layout: 'Home', props: { count: 1 } };
    const document = {
        body: { dataset: {}, classList: { add() {}, remove() {} } },
        head: {
            querySelector: () => ({ textContent: JSON.stringify({ page }) }),
            querySelectorAll: () => [],
        },
        querySelector: () => ({}),
        createElement: () => ({}),
    };

    vi.stubGlobal('document', document);
    vi.stubGlobal('window', { addEventListener() {} });
}

/**
 * Start a fresh Laika runtime and inspect Vue's render tree without mounting a DOM.
 * @param {{ component?: string, automatic?: boolean }} options Initial page and resolver mode.
 * @returns Helpers for inspecting the page, layout lookups and navigation.
 */
async function createFixture({ component = 'Index', automatic = true } = {}) {
    mockBrowser(component);

    const resolveLayout = vi.fn(resolveLayouts({ 'Home.vue': Home, 'Account.vue': Account }));
    const render = await createLaikaApp({
        resolve: name => pages[name],
        ...(automatic ? { resolveLayout } : {}),
        setup: ({ App, props }) => App.setup(props),
    });

    return {
        // The root fragment contains the progress bar followed by the page or its outer layout.
        root: () => render().children[1],
        lookups: () => resolveLayout.mock.calls.map(([name]) => name),
        visit: (component, layout) => laikaPlugin.swap({ page: { component, layout, props: {} } }),
        runtime: useLaika(),
    };
}

it('exposes the destination in Vue setup only after the page and layout resolve', async () => {
    mockBrowser('Index');
    document.querySelector = () => new EventTarget();
    Object.assign(document, { addEventListener() {}, removeEventListener() {} });

    const location = new URL('https://example.test/');
    Object.assign(window, { location, setInterval, clearInterval, setTimeout, removeEventListener() {} });

    vi.stubGlobal('location', location);
    const replaceState = function (state, _, url) {
        this.state = state;
        if (url) location.href = url;
    };
    vi.stubGlobal('history', { replaceState, pushState: vi.fn(replaceState) });

    const seen = [];
    const article = {
        setup() {
            seen.push(location.href);
            return () => null;
        },
    };

    // Vue traverses sibling nodes when it unmounts the root fragment.
    const nodes = [];
    const renderer = createRenderer({
        createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
        insert(node, parent, anchor) {
            node.parent = parent;
            nodes.splice(anchor ? nodes.indexOf(anchor) : nodes.length, 0, node);
        },
        remove(node) { nodes.splice(nodes.indexOf(node), 1); },
        patchProp() {},
        parentNode: node => node.parent,
        nextSibling: node => nodes[nodes.indexOf(node) + 1] ?? null,
    });

    const app = await createLaikaApp({
        navigation: { scroll: false, focus: false },
        resolve: async name => {
            if (name === 'Missing') throw new Error('Page unavailable');
            return name === 'Index' ? { render: () => null } : article;
        },
        resolveLayout: async name => {
            if (name === 'Broken') throw new Error('Layout unavailable');
            return {
                props: { count: Number },
                render() {
                    return this.$slots.default();
                },
            };
        },
        setup({ App, props, plugin }) {
            const app = renderer.createApp({ render: () => h(App, props) });
            app.use(plugin);
            app.mount({});
            return app;
        },
    });

    const router = app.runWithContext(() => useRouter());
    const october = app.config.globalProperties.$october;
    october.setPlaceholder('pageTitle', 'Blog');
    const response = (component, layout) => Response.json({ page: { component, layout, props: {} } });
    vi.stubGlobal('fetch', vi.fn()
        .mockResolvedValueOnce(response('Missing', 'Home'))
        .mockResolvedValueOnce(response('Article', 'Broken'))
        .mockResolvedValueOnce(response('Article', 'Home'))
        .mockResolvedValueOnce(response('Article', 'Home')));
    try {
        await assert.rejects(router.get('/missing'), /Page unavailable/);
        await assert.rejects(router.get('/broken'), /Layout unavailable/);
        assert.equal(october.placeholder('pageTitle'), 'Blog');
        await laikaPlugin.swap({ page: { props: { count: 2 } } }, true, ['page.props']);
        assert.equal(october.placeholder('pageTitle'), 'Blog');
        assert.equal(location.pathname, '/');
        assert.equal(history.pushState.mock.calls.length, 0);
        await router.get('/docs/first?q=vue#setup');
        assert.equal(october.hasPlaceholder('pageTitle'), false);
        october.setPlaceholder('pageTitle', 'First article');
        await router.get('/docs/second', { replace: true });
        assert.equal(october.placeholder('pageTitle', 'Untitled'), 'Untitled');
        assert.deepEqual(seen, ['https://example.test/docs/first?q=vue#setup', 'https://example.test/docs/second']);
        assert.equal(history.pushState.mock.calls.length, 1);
    } finally {
        app.unmount();
    }
});

describe('Vite glob resolvers', () => {
    it('loads a lazy module only when its page is requested', async () => {
        const loadPost = vi.fn(async () => ({ default: pages.Profile }));
        const resolve = resolvePages({
            '../pages/Index.vue': Index,
            '../pages/blog/new-post.vue': loadPost,
        });

        assert.equal(await resolve('index'), Index);
        assert.equal(loadPost.mock.calls.length, 0);
        assert.equal(await resolve('Blog/NewPost.vue'), pages.Profile);
        assert.equal(loadPost.mock.calls.length, 1);
    });

    it('accepts both the nested path and the flattened October layout ID', async () => {
        const resolve = resolveLayouts({ './layouts/account/Home.vue': { default: Home } });

        assert.equal(await resolve('account-home'), Home);
        assert.equal(await resolve('Account/Home.vue'), Home);
    });

    it('reports the missing page name', async () => {
        await assert.rejects(resolvePages({})('Missing'), /no match for "Missing"/);
    });

    it('rejects ambiguous IDs instead of choosing a layout by import order', async () => {
        const resolve = resolveLayouts({ 'account/Home.vue': Home, 'account-Home.vue': Account });

        await assert.rejects(resolve('account-home'), /ambiguous.*account\/Home\.vue.*account-Home\.vue/);
    });
});

describe('Initial layout selection', () => {
    it('keeps pages unwrapped when no layout resolver is configured', async () => {
        const { root } = await createFixture({ automatic: false });
        assert.equal(root().type, Index);
    });

    it('renders the page in the default slot of the CMS layout', async () => {
        const { root, runtime } = await createFixture();

        assert.equal(runtime.getLayout(), Home);
        assert.equal(root().type, Home);
        assert.equal(root().children.default().type, Index);
    });

    it('skips the initial lookup for layout: false', async () => {
        const { root, lookups } = await createFixture({ component: 'Bare' });

        assert.equal(root().type, pages.Bare);
        assert.deepEqual(lookups(), []);
    });
});

describe('Layout changes and navigation', () => {
    it('restores the CMS layout when a runtime override is cleared', async () => {
        const { root, runtime } = await createFixture();

        runtime.setLayout(Account);
        assert.equal(root().type, Account);
        runtime.setLayout(null);
        assert.equal(root().type, Home);
    });

    it('clears a temporary override when revisiting the same page', async () => {
        const { root, runtime, visit } = await createFixture();

        runtime.setLayout(false);
        assert.equal(root().type, Index);
        await visit('Index', 'Home');

        assert.equal(root().type, Home);
        assert.equal(Index.layout, undefined);
    });

    it('patches page props without resolving the layout again', async () => {
        const { root, lookups } = await createFixture();

        await laikaPlugin.swap({ page: { props: { count: 2 } } }, true, ['page.props']);

        assert.equal(root().props.count, 2);
        assert.equal(root().type, Home);
        assert.deepEqual(lookups(), ['Home']);
    });

    it('resolves a changed layout ID even when the page stays the same', async () => {
        const { root, lookups } = await createFixture();

        await laikaPlugin.swap({ page: { layout: 'Account' } }, true, ['page.layout']);

        assert.equal(root().type, Account);
        assert.equal(root().children.default().type, Index);
        assert.deepEqual(lookups(), ['Home', 'Account']);
    });

    it('honours explicit Vue layouts without looking up the CMS ID', async () => {
        const { root, visit, lookups } = await createFixture();

        await visit('Manual', 'Missing');
        assert.equal(root().type, Account);
        await visit('Nested', 'Missing');
        assert.equal(root().type, Home);
        assert.equal(root().children.default().type, Account);
        await visit('Bare', 'Missing');
        assert.equal(root().type, pages.Bare);
        assert.deepEqual(lookups(), ['Home']);
    });

    it('renders the next page directly when the CMS provides no layout', async () => {
        const { root, visit } = await createFixture();

        await visit('Profile', null);

        assert.equal(root().type, pages.Profile);
    });

    it('keeps the previous page and layout if the next layout cannot load', async () => {
        const { root, visit, runtime } = await createFixture();

        await assert.rejects(visit('Profile', 'Missing'), /no match for "Missing"/);

        assert.equal(root().type, Home);
        assert.equal(root().children.default().type, Index);
        assert.equal(runtime.payload.page.component, 'Index');
    });
});

it('uses server patch paths for mixed only and require requests and replaces lists atomically', async () => {
    const { runtime } = await createFixture();
    await laikaPlugin.swap({ page: runtime.payload.page, shared: { keep: true, count: 3 },
        components: { blog: { props: { posts: [1, 2, 3], filter: 'mars' } } } });
    for (const posts of [[4], []]) {
        const response = Response.json({ components: { blog: { props: { posts } } }, shared: { count: posts.length } },
            { headers: { 'X-Laika-Only': 'components.blog.props.posts,shared.count' } });
        await laikaPlugin.onRouterSuccess(new Request('https://example.test/', {
            headers: { 'X-Laika-Only': 'components.blog.props.posts', 'X-Laika-Require': 'shared.count' },
        }), response);
        assert.deepEqual(runtime.payload.components.blog.props, { posts, filter: 'mars' });
        assert.deepEqual(runtime.payload.shared, { keep: true, count: posts.length });
    }
});

it('preserves current state for denied requests and accepts explicit nulls', async () => {
    const { runtime } = await createFixture();
    const before = runtime.payload;
    await laikaPlugin.onRouterSuccess(new Request('https://example.test/'), Response.json({}, { headers: { 'X-Laika-Only': '' } }));
    assert.equal(runtime.payload, before);
    const input = { shared: { old: 1, keep: 2 } };
    const output = laikaPlugin.patch(input, { shared: { old: null } }, ['shared.old', 'shared.keep']);
    assert.deepEqual(output.shared, { old: null, keep: 2 });
    assert.equal(input.shared.old, 1);
});
