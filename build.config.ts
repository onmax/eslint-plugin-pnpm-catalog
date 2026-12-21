import { defineBuildConfig } from 'unbuild'

export default defineBuildConfig({
  entries: [
    'src/index',
  ],
  declaration: 'node16',
  clean: true,
  rollup: {
    inlineDependencies: ['yaml-eslint-parser', 'yaml', 'eslint-visitor-keys'],
  },
  externals: [
    '@typescript-eslint/utils',
  ],
})
