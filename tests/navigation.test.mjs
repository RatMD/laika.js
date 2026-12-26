import { afterEach, expect, it, vi } from 'vitest';
import { canFollow, pageMatcher, withNavigation } from '../src/navigation';

afterEach(() => vi.unstubAllGlobals());

it('recognizes Vue routes and leaves native endpoints and unknown pages alone', () => {
    vi.stubGlobal('location', new URL('https://example.test/cms/'));

    const matches = pageMatcher({ baseUrl: '/cms', pages: {
        index: { pattern: '/', vue: true },
        archive: { pattern: '/de/archive/:month?', vue: true },
        posts: { pattern: '/de/blog/:slug', vue: true },
        feed: { pattern: '/de/blog/feed', vue: false },
        wiki: { pattern: '/wiki/:path*/:id', vue: true },
        legacy: { pattern: '/old' },
    } });

    for (const path of ['', 'de/archive', 'de/archive/2026-03/', 'de/blog/hello?q=1#title', 'wiki/a/b/1']) {
        expect(matches(new URL(path, location))).toBe(true);
    }

    for (const path of ['old', 'de/blog/feed', 'de/blog/', 'de/blog/post/comments', '/backend', 'https://other.test/cms/']) {
        expect(matches(new URL(path, location))).toBe(false);
    }
});

it('preserves browser actions and opt-outs', () => {
    vi.stubGlobal('location', new URL('https://example.test/'));

    const link = { origin: location.origin, relList: new Set(), hasAttribute: () => false, closest: () => null };
    link.relList.contains = name => link.relList.has(name);

    expect(canFollow({ button: 0 }, link)).toBe(true);

    for (const change of [{ ctrlKey: true }, { button: 1 }, { defaultPrevented: true }, { shiftKey: true }]) {
        expect(canFollow({ button: 0, ...change }, link)).toBe(false);
    }

    for (const change of [{ target: '_blank' }, { origin: 'https://other.test' }, { hasAttribute: () => true }, { closest: () => ({}) }]) {
        expect(canFollow({ button: 0 }, { ...link, ...change })).toBe(false);
    }
});

/**
 * Provide browser history and focus spies without requiring a DOM package.
 * @param {*} options 
 * @returns 
 */
function fixture(options = {}) {
    const location = new URL('https://example.test/');
    location.reload = vi.fn();

    const window = new EventTarget();
    window.scrollY = 250;
    window.scrollX = 0;
    window.scrollTo = vi.fn();

    const history = {
        state: { custom: 1 }, scrollRestoration: 'auto',
        replaceState(state, _, href) { this.state = state; if (href) location.href = href; },
        pushState: vi.fn(function (state, _, href) { this.replaceState(state, _, href); }),
    };
    const target = { focus: vi.fn(), scrollIntoView: vi.fn() };

    vi.stubGlobal('window', window);
    vi.stubGlobal('location', location);
    vi.stubGlobal('history', history);
    vi.stubGlobal('document', { getElementById: id => id === 'hello world' ? target : null, querySelector: () => null });
    vi.stubGlobal('requestAnimationFrame', callback => callback());

    const visit = vi.fn(async (_url, _options, commitHistory) => commitHistory());
    const app = { onUnmount: callback => { app.dispose = callback; } };
    const router = withNavigation({ visit }, app, () => ({}), undefined, options);
    return { router, visit, app, target, initial: history.state };
}

it('restores a history entry and cleans up on unmount', async () => {
    const { router, visit, app, initial } = fixture();
    expect(initial.custom).toBe(1);

    await router.get('/blog?q=moon');

    window.scrollY = 0;
    history.replaceState(initial, '', 'https://example.test/');
    window.dispatchEvent(Object.assign(new Event('popstate'), { state: initial }));
    
    await vi.waitFor(() => expect(window.scrollTo).toHaveBeenLastCalledWith({ left: 0, top: 250, behavior: 'instant' }));

    expect(visit).toHaveBeenCalledTimes(2);
    expect(history.pushState).toHaveBeenCalledTimes(1);

    app.dispose();

    expect(history.scrollRestoration).toBe('auto');
    window.dispatchEvent(new Event('popstate'));
    expect(location.reload).not.toHaveBeenCalled();
});

it('handles same-document anchors and failed visits without phantom history entries', async () => {
    const { router, visit, target } = fixture();

    await router.get('#hello%20world');

    expect(target.scrollIntoView).toHaveBeenCalledOnce();
    expect(target.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(visit).not.toHaveBeenCalled();

    visit.mockRejectedValueOnce(new Error('offline'));
    await expect(router.get('/broken')).rejects.toThrow('offline');

    expect(history.pushState).toHaveBeenCalledTimes(1);
    await router.get('/next', { replace: true });
    expect(history.pushState).toHaveBeenCalledTimes(1);
});

it('supports native history traversal and independently disabled scroll and focus', async () => {
    const { router, target } = fixture({ history: 'reload', scroll: false, focus: false });
    await router.get('/blog#hello%20world');

    expect(target.focus).not.toHaveBeenCalled();
    expect(target.scrollIntoView).not.toHaveBeenCalled();
    expect(window.scrollTo).not.toHaveBeenCalled();
    window.dispatchEvent(Object.assign(new Event('popstate'), { state: history.state }));
    expect(location.reload).toHaveBeenCalledOnce();
});

it('keeps native fragment jumps in the current document', () => {
    const { visit } = fixture();
    location.hash = 'native';
    window.dispatchEvent(Object.assign(new Event('popstate'), { state: null }));
    
    expect(location.reload).not.toHaveBeenCalled();
    expect(visit).not.toHaveBeenCalled();
    expect(history.state.laikaEntry).toBeTypeOf('number');
});
