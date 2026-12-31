import typescript from '@rollup/plugin-typescript';

export default {
  input: 'src/index.ts',
  output: [
    { format: 'cjs', file: './dist/index.cjs' },
    { format: 'es', file: './dist/index.esm.js' }
  ],
  plugins: [
    typescript({ tsconfig: './tsconfig.json' }),
    {
      name: 'commonjs-types',
      generateBundle({ format }, bundle) {
        if (format === 'cjs') {
          this.emitFile({
            type: 'asset',
            fileName: 'index.d.cts',
            source: bundle['index.d.ts'].source
          });
        }
      }
    }
  ]
};
