#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { parseArgs } from 'node:util'
import { ESLint } from 'eslint'
import { configs } from 'eslint-plugin-pnpm-catalog'
import { parsePnpmWorkspaceYaml } from 'pnpm-workspace-yaml'
import { glob } from 'tinyglobby'

async function check() {
  const { values } = parseArgs({ options: { help: { type: 'boolean', short: 'h' } } })
  if (values.help) {
    process.stdout.write('Usage: pnpm-catalog-check\nCheck named catalogs from the pnpm workspace root without writing files.\n')
    return
  }

  const workspace = parsePnpmWorkspaceYaml(await readFile('pnpm-workspace.yaml', 'utf8'))
  const [error] = workspace.getDocument().errors
  if (error)
    throw error
  const { packages = ['**'] } = workspace.toJSON() ?? {}
  const manifests = await glob(packages.map(pattern => `${pattern}/package.json`), {
    ignore: ['**/node_modules/**', '**/.git/**'],
    followSymbolicLinks: false,
  })

  // ESLint evaluates fixers even during a check. Disable the rules' queued YAML writes too.
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: {
      ...configs.recommended[0],
      rules: {
        'pnpm-catalog/json-enforce-named-catalogs': ['error', { autofix: false }],
        'pnpm/json-valid-catalog': ['error', { autofix: false }],
      },
    },
  })
  const results = await eslint.lintFiles([...new Set(['package.json', ...manifests])])
  const formatter = await eslint.loadFormatter('stylish')
  const output = await formatter.format(results)
  if (output)
    process.stdout.write(output)
  if (results.some(result => result.errorCount))
    process.exitCode = 1
}

check().catch((error) => {
  console.error(error.message)
  process.exitCode = 2
})
