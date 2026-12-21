#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import process from 'node:process'
import { parseArgs } from 'node:util'

const ENFORCE_FIELDS = ['dependencies', 'devDependencies']
const ALLOWED_PROTOCOLS = ['workspace', 'link', 'file']
const REFERENCE_FIELDS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
  'packageManager',
  'pnpm.overrides',
  'resolutions',
  'overrides',
  'pnpm-workspace',
]

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function getFieldObject(root, fieldName) {
  let node = root
  for (const segment of fieldName.split('.')) {
    if (!isObject(node) || !Object.hasOwn(node, segment))
      return undefined
    node = node[segment]
  }
  return isObject(node) ? node : undefined
}

function hasManifestIssues(manifest, isRoot, catalogs, analysis) {
  if (!isObject(manifest))
    return false

  for (const fieldName of ENFORCE_FIELDS) {
    const section = getFieldObject(manifest, fieldName)
    if (!section)
      continue
    for (const specifier of Object.values(section)) {
      if (typeof specifier !== 'string')
        continue
      if (/^catalog:.+/.test(specifier))
        continue
      if (ALLOWED_PROTOCOLS.some(protocol => specifier.startsWith(protocol)))
        continue
      return true
    }
  }

  for (const fieldName of REFERENCE_FIELDS) {
    if (fieldName === 'pnpm.overrides' && !isRoot)
      continue
    const section = getFieldObject(manifest, fieldName)
    if (!section)
      continue
    for (const [key, specifier] of Object.entries(section)) {
      if (typeof specifier !== 'string')
        continue
      const catalog = analysis.catalogName(specifier)
      if (!catalog)
        continue
      const packageName = fieldName === 'pnpm.overrides' || fieldName === 'overrides'
        ? analysis.overridePackageName(key)
        : key
      if (analysis.catalogSpecifier(catalogs, catalog, packageName) === undefined)
        return true
    }
  }

  return false
}

async function check() {
  const { values } = parseArgs({ options: { help: { type: 'boolean', short: 'h' } } })
  if (values.help) {
    process.stdout.write('Usage: pnpm-catalog-check\nCheck named catalogs from the pnpm workspace root without writing files.\n')
    return
  }

  const [{ parsePnpmWorkspaceYaml }, { workspaceManifests }, analysis] = await Promise.all([
    import('pnpm-workspace-yaml'),
    import('./manifests.mjs'),
    import('../analysis.mjs'),
  ])

  const workspace = parsePnpmWorkspaceYaml(await readFile('pnpm-workspace.yaml', 'utf8'))
  const [error] = workspace.getDocument().errors
  if (error)
    throw error
  const config = workspace.toJSON()
  const manifests = workspaceManifests(process.cwd(), config?.packages)
  const catalogs = analysis.readCatalogs(config)

  const dirty = []
  for (const reference of analysis.catalogOverrides(config?.overrides)) {
    if (analysis.catalogSpecifier(catalogs, reference.catalog, reference.name) === undefined) {
      dirty.push('pnpm-workspace.yaml')
      break
    }
  }

  const manifestIssues = await Promise.all(manifests.map(async (file) => {
    try {
      const manifest = JSON.parse(await readFile(file, 'utf8'))
      return hasManifestIssues(manifest, file === 'package.json', catalogs, analysis)
    }
    catch {
      return true
    }
  }))
  for (let i = 0; i < manifests.length; i++) {
    if (manifestIssues[i])
      dirty.push(manifests[i])
  }

  if (!dirty.length)
    return

  const [{ ESLint }, { configs }] = await Promise.all([
    import('eslint'),
    import('pnpm-catalog'),
  ])

  // ESLint evaluates fixers even during a check. Disable the rules' queued YAML writes too.
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        ...configs.recommended[0],
        rules: {
          'pnpm-catalog/json-enforce-named-catalogs': ['error', { autofix: false }],
          'pnpm-catalog/json-valid-catalog-reference': 'error',
        },
      },
      {
        ...configs.recommended[1],
        rules: { 'pnpm-catalog/yaml-valid-catalog-reference': 'error' },
      },
    ],
  })
  const results = await eslint.lintFiles(dirty)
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
