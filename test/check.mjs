import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../bin/check.mjs', import.meta.url))

test('checks only workspace manifests and never applies fixes', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'pnpm-catalog-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const run = () => spawnSync(process.execPath, [cli], { cwd, encoding: 'utf8' })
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
