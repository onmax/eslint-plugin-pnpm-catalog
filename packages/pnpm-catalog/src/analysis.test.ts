import { expect, it } from 'vitest'
import { catalogName, catalogOverrides, catalogSpecifier, duplicateCatalogEntries, matchingCatalogs, overridePackageName, readCatalogs, usedCatalogEntries } from '../analysis.mjs'

it('trims whitespace around catalog names and defaults to the unnamed catalog', () => {
  expect(catalogName('catalog: tools ')).toBe('tools')
  expect(catalogName('catalog:   ')).toBe('default')
})

it('resolves flat and nested default entries without treating settings as packages', () => {
  const catalogs = readCatalogs({
    catalog: { entries: { vue: '^3', bad: 'catalog:ui' }, unused: 'prune' },
    catalogs: { ui: { vue: '^3' }, web: { vue: '^3' }, next: { vue: '^4' } },
  })
  expect(catalogName('catalog:')).toBe('default')
  expect(catalogName('catalog:default')).toBe('default')
  expect(catalogName('workspace:*')).toBeUndefined()
  expect(catalogSpecifier(catalogs, 'default', 'vue')).toBe('^3')
  expect(catalogSpecifier(catalogs, 'default', 'unused')).toBeUndefined()
  expect(catalogSpecifier(catalogs, 'default', 'bad')).toBeUndefined()
  expect(catalogSpecifier(catalogs, 'default', 'constructor')).toBeUndefined()
  expect(matchingCatalogs(catalogs, 'vue', '^3')).toEqual(['ui', 'web'])
  expect(matchingCatalogs(catalogs, 'vue', '^4')).toEqual(['next'])
  const flat = { entries: '^1', unused: '^2' }
  expect(readCatalogs({ catalog: flat })).toEqual(readCatalogs({ catalogs: { default: flat } }))
})

it('retains the selector and package name from each catalog override', () => {
  const selector = '@org/parent@>=1>@org/cli@>=2'
  expect([...catalogOverrides({ [selector]: 'catalog:tools', 'foo@>1': 'catalog:', 'bar': '1' })]).toEqual([
    { selector, name: '@org/cli', catalog: 'tools', specifier: 'catalog:tools' },
    { selector: 'foo@>1', name: 'foo', catalog: 'default', specifier: 'catalog:' },
  ])
})

it('counts only package specifiers in pnx command positions and their aliases', () => {
  const used = usedCatalogEntries([
    { scripts: {
      clean: 'pnx shx@catalog: rm -rf dist',
      info: 'echo pnx stale@catalog: && echo "example; pnx ignored@catalog:"',
      check: 'pnx test@latest --command pnx other@catalog:',
    } },
    { scripts: {
      build: 'pnpm build:app && pnpm dlx "@org/cli@catalog:tools" build',
      example: 'pnpm --package=unused@catalog:tools exec some-command',
      generate: 'pnx --package="gen@catalog:tools" generate',
      publish: 'pnpm --package=\'pub@catalog:tools\' dlx publish',
      format: 'pnpx --package=fmt@catalog:tools --package lint@catalog:tools check',
    } },
  ])
  expect(used).toEqual(new Map([
    ['default', new Set(['shx'])],
    ['tools', new Set(['@org/cli', 'fmt', 'lint', 'gen', 'pub'])],
  ]))
})

it('combines dependencies and root overrides across the workspace', () => {
  const used = usedCatalogEntries([
    { dependencies: { a: 'catalog:default' } },
    { devDependencies: { c: 'catalog:' }, peerDependencies: { d: 'catalog:' }, optionalDependencies: { e: 'catalog:' }, pnpm: { overrides: { ignored: 'catalog:' } } },
  ], { 'parent>@org/dep@>=2': 'catalog:' }, { 'b@^2': 'catalog:' })
  expect(used.get('default')).toEqual(new Set(['a', 'b', 'c', 'd', 'e', '@org/dep']))
})

it('duplicate detection preserves source data and distinguishes versions', () => {
  const dep = { name: 'vue', version: '^3' }
  const repeated = { ...dep, catalog: 'web', line: 5 }
  expect([...duplicateCatalogEntries([{ ...dep, catalog: 'ui' }, repeated, { ...dep, version: '^4', catalog: 'next' }])])
    .toEqual([{ previous: 'ui', entry: repeated }])
})

it('parses override selectors with version comparisons containing > without splitting', () => {
  expect(overridePackageName('foo@>=2')).toBe('foo')
  expect(overridePackageName('foo@1 || >2')).toBe('foo')
  expect(overridePackageName('@scope/pkg@>=1')).toBe('@scope/pkg')
  expect(overridePackageName('parent@1 || >2>@scope/child@>=3')).toBe('@scope/child')
})

it('handles env prefixes, --allow-build arguments, and shell comments in script scanning', () => {
  const used = usedCatalogEntries([
    {
      scripts: {
        env: 'NODE_ENV=production FOO=bar pnx runner@catalog:tools --flag',
        allowBuild: 'pnpm dlx --allow-build ignored@catalog:tools real@catalog:tools run',
        comment: 'pnx active@catalog:tools # pnx commented@catalog:tools',
      },
    },
  ])
  expect(used).toEqual(new Map([
    ['tools', new Set(['runner', 'real', 'active'])],
  ]))
})
