import { describe, expect, it } from 'vitest';
import laika from '@rat.md/laika/vite';

describe('server head blocks', () => {
    it('strips Twig before Vue sees the page and retains the Vue Head component', () => {
        const template = '<template><Head><title>Client</title></Head></template>';
        const block = '<head lang="twig"><meta name="description" content="{{ post.summary }}"></head>';
        const plugin = laika();
        for (const prefix of ['', '<october>title = "Home"</october><php>function onStart() {}</php>']) {
            expect(plugin.transform(prefix + block + template, 'Page.vue').code).toBe(template);
        }
        expect(plugin.transform(template, 'Page.vue')).toBeNull();
    });

    it('respects the existing stripOctober option', () => {
        const plugin = laika({ stripOctober: false });
        expect(plugin.transform("<head lang='twig'></head>", 'Page.vue')).toBeNull();
    });
});
