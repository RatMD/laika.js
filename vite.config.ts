import { defineConfig } from 'vite';
import { dts } from 'rolldown-plugin-dts';

const entries = { laika: 'src/index.ts', vite: 'src/vite/index.ts' };
const extensions: Record<string, string> = { es: 'mjs', cjs: 'cjs', umd: 'js' };

export default defineConfig({
    publicDir: false,
    builder: { sharedConfigBuild: true },
    oxc: { exclude: [/\.js$/, /\.d\.[cm]?ts$/] },
    build: {
        target: 'es2022',
        emptyOutDir: false, // All three environments write to dist.
        sourcemap: true,
        minify: true,
        rolldownOptions: {
            external: ['vue', 'vite', /^node:/],
        },
    },
    environments: {
        client: {
            build: {
                lib: {
                    entry: entries.laika,
                    name: 'Laika',
                    formats: ['es', 'cjs', 'umd'],
                    fileName: format => `laika.${extensions[format]}`,
                },
                rolldownOptions: {
                    output: { globals: { vue: 'Vue' } },
                },
            },
        },
        plugin: {
            build: {
                lib: {
                    entry: entries.vite,
                    formats: ['es'],
                },
                rolldownOptions: {
                    output: { entryFileNames: 'vite.mjs' },
                },
            },
        },
        types: {
            build: {
                lib: { entry: entries, formats: ['es'], fileName: '[name]' },
                sourcemap: false,
                minify: false,
                rolldownOptions: {
                    plugins: [dts({
                        tsconfig: 'tsconfig.types.json',
                        dtsOnly: true,
                        tsc: { eager: true },
                        typecheck: true,
                        sideEffects: true, // Keep Vue's ComponentCustomProperties augmentations.
                    })],
                },
            },
        },
    },
});
