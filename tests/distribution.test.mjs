import { readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import * as Vue from 'vue';
import * as laika from '@rat.md/laika';
import laikaPlugin from '@rat.md/laika/vite';

const require = createRequire(import.meta.url);

it('ships every declared distribution file', () => {
    for (const file of require('../package.json').files) {
        expect(statSync(new URL('../' + file, import.meta.url)).size).toBeGreaterThan(0);
    }
});

it('exposes the same API via ESM, CommonJS and the browser global', () => {
    // A script tag receives Vue from the page and exposes Laika on the global object.
    const browser = { Vue };
    const script = readFileSync(new URL('../dist/laika.js', import.meta.url), 'utf8');
    runInNewContext(script, browser);

    const names = Object.keys(laika).sort();
    expect(Object.keys(require('@rat.md/laika')).sort()).toEqual(names);
    expect(Object.keys(browser.Laika).sort()).toEqual(names);
});

it('loads the Vite plugin from the public subpath', () => {
    expect(laikaPlugin().name).toBe('laika-plugin');
});
