import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import legacy, { configs, plugin } from 'eslint-plugin-pnpm-catalog'
import catalog from 'pnpm-catalog'

test('both package names expose the same ESLint plugin', () => {
  assert.equal(legacy, catalog)
  assert.equal(plugin, catalog)
  assert.equal(configs, catalog.configs)
  assert.equal(plugin.meta.name, 'eslint-plugin-pnpm-catalog')
  assert.equal(configs.recommended[0].plugins['pnpm-catalog'], plugin)
})

const cli = fileURLToPath(import.meta.resolve('pnpm-catalog/check'))
const legacyCli = fileURLToPath(new URL('../check.mjs', import.meta.url))

test('checks only workspace manifests and never applies fixes', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = (bin = cli) => spawnSync(process.execPath, [bin], { cwd, encoding: 'utf8' })
  const workspace = join(cwd, 'pnpm-workspace.yaml')
  const root = join(cwd, 'package.json')
  const app = join(cwd, 'packages/app/package.json')
  const yaml = 'packages: [\'packages/*\', \'!packages/ignored\']\ncatalogs:\n  prod:\n    vue: ^3.5.0\n'
  mkdirSync(join(cwd, 'packages/app'), { recursive: true })
  mkdirSync(join(cwd, 'packages/ignored'))
  writeFileSync(workspace, yaml)
  writeFileSync(root, '{"devDependencies":{"vitest":"^3.0.0"}}')
  writeFileSync(app, '{"dependencies":{"vue":"catalog:missing"}}')
  writeFileSync(join(cwd, 'packages/ignored/package.json'), '{"dependencies":{"ignored":"1"}}')
  writeFileSync(join(cwd, 'eslint.config.mjs'), 'throw new Error("unexpected config load")')

  const invalid = run()
  assert.equal(invalid.status, 1, invalid.stderr)
  const legacyResult = run(legacyCli)
  assert.equal(legacyResult.status, 1, legacyResult.stderr)
  assert.equal(legacyResult.stdout, invalid.stdout)
  assert.match(invalid.stdout, /vitest/)
  assert.match(invalid.stdout, /catalog:missing/)
  assert.doesNotMatch(invalid.stdout, /ignored/)
  assert.equal(readFileSync(workspace, 'utf8'), yaml)
  assert.equal(readFileSync(root, 'utf8'), '{"devDependencies":{"vitest":"^3.0.0"}}')
  assert.equal(readFileSync(app, 'utf8'), '{"dependencies":{"vue":"catalog:missing"}}')

  writeFileSync(root, '{}')
  writeFileSync(app, '{"dependencies":{"vue":"catalog:prod","local":"workspace:*"}}')
  const valid = run()
  assert.equal(valid.status, 0, valid.stderr || valid.stdout)

  writeFileSync(workspace, 'packages: [')
  assert.equal(run().status, 2)
})

test('a workspace file without packages covers only the root manifest, as in pnpm', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = () => spawnSync(process.execPath, [cli], { cwd, encoding: 'utf8' })
  mkdirSync(join(cwd, 'packages/app/test/fixture'), { recursive: true })
  writeFileSync(join(cwd, 'pnpm-workspace.yaml'), 'catalogs:\n  prod:\n    vue: ^3.5.0\n')
  writeFileSync(join(cwd, 'package.json'), '{"dependencies":{"vue":"catalog:prod"}}')
  writeFileSync(join(cwd, 'packages/app/test/fixture/package.json'), '{"dependencies":{"nested":"^1.0.0"}}')

  const rootOnly = run()
  assert.equal(rootOnly.status, 0, rootOnly.stderr || rootOnly.stdout)

  writeFileSync(join(cwd, 'pnpm-workspace.yaml'), 'packages: [\'packages/**\']\ncatalogs:\n  prod:\n    vue: ^3.5.0\n')
  const listed = run()
  assert.equal(listed.status, 1, listed.stderr)
  assert.match(listed.stdout, /nested/)
})

test('recommended fixes preserve versions in named catalogs on the first run', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const eslint = fileURLToPath(new URL('./bin/eslint.js', import.meta.resolve('eslint/package.json')))
  const workspace = join(cwd, 'pnpm-workspace.yaml')
  const app = join(cwd, 'apps/web/package.json')
  mkdirSync(join(cwd, 'apps/web'), { recursive: true })
  writeFileSync(workspace, 'packages:\n  - apps/*\n')
  writeFileSync(app, '{"dependencies":{"vue":"^3.5.0"},"devDependencies":{"vitest":"^3.0.0"}}')
  writeFileSync(join(cwd, 'eslint.config.mjs'), `import { configs } from '${import.meta.resolve('eslint-plugin-pnpm-catalog')}'
export default configs.recommended`)

  function fix() {
    const result = spawnSync(process.execPath, [eslint, '--fix', 'apps/web/package.json'], { cwd, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr + result.stdout)
    assert.doesNotMatch(result.stderr, /ESLintCircularFixesWarning/)
    return { manifest: readFileSync(app, 'utf8'), yaml: readFileSync(workspace, 'utf8') }
  }

  const first = fix()
  assert.deepEqual(JSON.parse(first.manifest), {
    dependencies: { vue: 'catalog:frontend' },
    devDependencies: { vitest: 'catalog:test' },
  })
  assert.match(first.yaml, /frontend:\s+vue: \^3\.5\.0/)
  assert.match(first.yaml, /test:\s+vitest: \^3\.0\.0/)
  assert.doesNotMatch(first.yaml, /^catalog:/m)
  assert.deepEqual(fix(), first)
})

test('the CLI checks override targets without editing either file', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = () => spawnSync(process.execPath, [cli], { cwd, encoding: 'utf8' })
  const workspace = join(cwd, 'pnpm-workspace.yaml')
  const root = join(cwd, 'package.json')
  const yaml = `catalog: {a: ^1}
catalogs: {tools: {"@org/cli": ^2}}
overrides:
  a: "catalog:"
  "parent>@org/cli@>=2": catalog:tools
  other: ^1
`
  const manifest = '{"pnpm":{"overrides":{"parent>@org/cli@^2":"catalog:tools"}}}'
  writeFileSync(workspace, yaml)
  writeFileSync(root, manifest)
  const valid = run()
  assert.equal(valid.status, 0, valid.stderr || valid.stdout)

  const invalidYaml = `${yaml}  "parent>@org/missing@^2": catalog:tools\n`
  const invalidManifest = manifest.replace('catalog:tools', 'catalog:missing')
  writeFileSync(workspace, invalidYaml)
  writeFileSync(root, invalidManifest)
  const invalid = run()
  assert.equal(invalid.status, 1, invalid.stderr)
  assert.match(invalid.stdout, /7:29\s+error.*@org\/missing/)
  assert.match(invalid.stdout, /catalog:missing.*@org\/cli/)
  assert.match(invalid.stdout, /2 problems/)
  assert.equal(readFileSync(workspace, 'utf8'), invalidYaml)
  assert.equal(readFileSync(root, 'utf8'), invalidManifest)
})

test('recommended checks distinguish pnx scripts, overrides and unused catalog entries', async (t) => {
  const { ESLint } = await import('eslint')
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'packages/app'), { recursive: true })
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({
    scripts: { clean: 'pnx shx@catalog: rm -rf dist', info: 'echo pnx stale@catalog:' },
    pnpm: { overrides: { 'parent>b@^2': 'catalog:tools' } },
  }))
  writeFileSync(join(cwd, 'packages/app/package.json'), JSON.stringify({
    scripts: { build: 'pnpm build:app && pnpm dlx "@org/cli@catalog:tools" build' },
  }))
  const yaml = `packages: ["packages/*"]
catalog: {entries: {shx: ^0.4.0, stale: ^1}, unused: prune}
catalogs:
  tools: {"@org/cli": ^2, a: ^1, b: ^2}
overrides:
  "parent>a@>=1": catalog:tools
  c: catalog:missing
`
  writeFileSync(join(cwd, 'pnpm-workspace.yaml'), yaml)
  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: configs.recommended })
  const [result] = await eslint.lintFiles(['pnpm-workspace.yaml'])
  assert.deepEqual(result.messages.map(({ messageId, line }) => [messageId, line]), [
    ['unusedCatalogItem', 2],
    ['invalidCatalog', 7],
  ])
  assert.match(result.messages[0].message, /stale/)
  assert.equal(result.messages[0].ruleId, 'pnpm-catalog/yaml-no-unused-catalog-item')

  writeFileSync(join(cwd, 'packages/app/package.json'), '{')
  const [partial] = await eslint.lintFiles(['pnpm-workspace.yaml'])
  assert.deepEqual(partial.messages.map(({ messageId }) => messageId), ['invalidCatalog'])
})

test('only the root manifest contributes pnpm.overrides', async (t) => {
  const { ESLint } = await import('eslint')
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, 'packages/app'), { recursive: true })
  writeFileSync(join(cwd, 'package.json'), '{}')
  writeFileSync(join(cwd, 'pnpm-workspace.yaml'), `packages: ["packages/*"]
catalogs: {tools: {ignored: ^1, pinned: ^2, resolved: ^3}}
`)
  writeFileSync(join(cwd, 'packages/app/package.json'), JSON.stringify({
    pnpm: { overrides: { ignored: 'catalog:tools', missing: 'catalog:unknown' } },
    overrides: { pinned: 'catalog:tools' },
    resolutions: { resolved: 'catalog:tools' },
  }))

  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: configs.recommended })
  const [yaml] = await eslint.lintFiles(['pnpm-workspace.yaml'])
  assert.deepEqual(yaml.messages.map(message => message.messageId), ['unusedCatalogItem'])
  assert.match(yaml.messages[0].message, /ignored/)

  const result = spawnSync(process.execPath, [cli], { cwd, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)

  rmSync(join(cwd, 'package.json'))
  const [withoutRoot] = await eslint.lintFiles(['pnpm-workspace.yaml'])
  assert.deepEqual(withoutRoot.messages, yaml.messages)
})

test('CLI --help prints usage without requiring a workspace file', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const result = spawnSync(process.execPath, [cli, '--help'], { cwd, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Usage: pnpm-catalog-check/)
})

test('CLI catches broken references in non-enforced fields and malformed package.json files', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = () => spawnSync(process.execPath, [cli], { cwd, encoding: 'utf8' })
  mkdirSync(join(cwd, 'packages/app'), { recursive: true })
  writeFileSync(join(cwd, 'pnpm-workspace.yaml'), 'packages: ["packages/*"]\ncatalogs:\n  prod:\n    vue: ^3.5.0\n')
  writeFileSync(join(cwd, 'package.json'), '{}')

  for (const [label, manifest, expected] of [
    ['peerDependencies', { peerDependencies: { vue: 'catalog:missing' } }, /catalog:missing/],
    ['optionalDependencies', { optionalDependencies: { vue: 'catalog:missing' } }, /catalog:missing/],
    ['resolutions', { resolutions: { vue: 'catalog:missing' } }, /catalog:missing/],
    ['overrides', { overrides: { 'parent>@org/dep@>=2': 'catalog:missing' } }, /@org\/dep/],
  ]) {
    writeFileSync(join(cwd, 'packages/app/package.json'), JSON.stringify(manifest))
    const result = run()
    assert.equal(result.status, 1, `${label}: ${result.stdout}\n${result.stderr}`)
    assert.match(result.stdout, expected, label)
  }

  writeFileSync(join(cwd, 'packages/app/package.json'), '{invalid')
  const malformed = run()
  assert.equal(malformed.status, 1, malformed.stderr)
  assert.ok(malformed.stdout.includes(join('packages', 'app', 'package.json')), malformed.stdout)
})
