import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'pathe'
import { getStaticYAMLValue } from 'yaml-eslint-parser'
import { readCatalogs, usedCatalogEntries } from '../../analysis.mjs'
import { workspaceManifests } from '../../bin/manifests.mjs'
import { createEslintRule } from '../utils/create'
import { mappingAt, workspaceMapping } from '../utils/yaml'

interface WorkspaceManifests {
  manifests: unknown[]
  overrides: unknown[]
}

function readManifests(cwd: string, patterns?: string[]): WorkspaceManifests | undefined {
  const manifests: unknown[] = []
  const overrides: unknown[] = []
  for (const file of workspaceManifests(cwd, patterns)) {
    const path = join(cwd, file)
    if (file === 'package.json' && !existsSync(path))
      continue
    try {
      const manifest = JSON.parse(readFileSync(path, 'utf8'))
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest))
        return
      manifests.push(manifest)
      overrides.push(manifest.overrides, manifest.resolutions)
      if (file === 'package.json')
        overrides.push(manifest.pnpm?.overrides)
    }
    catch {
      // An unreadable manifest could reference any entry.
      return
    }
  }
  return { manifests, overrides }
}

export default createEslintRule<[], 'unusedCatalogItem'>({
  name: 'yaml-no-unused-catalog-item',
  meta: {
    type: 'problem',
    docs: {
      description: 'Report unused workspace catalog entries',
    },
    schema: [],
    messages: {
      unusedCatalogItem: 'Catalog item "{{name}}" in "{{catalog}}" is not used in this workspace.',
    },
  },
  defaultOptions: [],
  create(context) {
    const root = workspaceMapping(context)
    if (!root)
      return {}

    const config = getStaticYAMLValue(root)
    const catalogs = readCatalogs(config)
    if (!catalogs.size)
      return {}

    const patterns = Array.isArray(config.packages) ? config.packages.filter(pattern => typeof pattern === 'string') : undefined
    const workspace = readManifests(dirname(context.filename), patterns)
    if (!workspace)
      return {}
    const used = usedCatalogEntries(workspace.manifests, config.overrides, ...workspace.overrides)
    const named = mappingAt(root, 'catalogs')
    const flat = mappingAt(root, 'catalog')
    for (const [catalog, entries] of catalogs) {
      const mapping = mappingAt(named, catalog) ?? (catalog === 'default' ? mappingAt(flat, 'entries') ?? flat : undefined)
      for (const pair of mapping?.pairs ?? []) {
        if (pair.key?.type !== 'YAMLScalar')
          continue
        const name = String(pair.key.value)
        if (Object.hasOwn(entries, name) && !used.get(catalog)?.has(name)) {
          context.report({
            loc: pair.loc,
            messageId: 'unusedCatalogItem',
            data: { name, catalog },
          })
        }
      }
    }
    return {}
  },
})
