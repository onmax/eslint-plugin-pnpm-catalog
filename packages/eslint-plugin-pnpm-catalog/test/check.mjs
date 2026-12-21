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
