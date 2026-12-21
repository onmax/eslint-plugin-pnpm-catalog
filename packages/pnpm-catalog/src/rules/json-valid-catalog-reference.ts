import type { Catalogs } from '../../analysis.mjs'
import { dirname, resolve } from 'pathe'
import { catalogName, catalogSpecifier, overridePackageName, readCatalogs } from '../../analysis.mjs'
import { createEslintRule } from '../utils/create'
import { iterateDependencies } from '../utils/iterate'
import { DEPS_FIELDS } from '../utils/rules'
import { getPnpmWorkspace } from '../utils/workspace'

export default createEslintRule<[], 'invalidCatalog'>({
  name: 'json-valid-catalog-reference',
  meta: {
    type: 'problem',
    docs: {
      description: 'Check catalog references against the workspace, including pending fixes',
    },
    schema: [],
    messages: {
      invalidCatalog: 'Catalog "{{specifier}}" for package "{{packageName}}" is not defined in `pnpm-workspace.yaml`.',
    },
  },
  defaultOptions: [],
  create(context) {
    let catalogs: Catalogs | undefined
    let rootManifest = false
    for (const { packageName: key, specifier, property, fieldName } of iterateDependencies(context, [...DEPS_FIELDS])) {
      const catalog = catalogName(specifier)
      if (!catalog)
        continue
      if (!catalogs) {
        const workspace = getPnpmWorkspace(context.filename)
        if (!workspace)
          return {}
        catalogs = readCatalogs(workspace.toJSON())
        rootManifest = resolve(context.filename) === resolve(dirname(workspace.filepath), 'package.json')
      }
      if (fieldName === 'pnpm.overrides' && !rootManifest)
        continue
      const packageName = fieldName === 'pnpm.overrides' || fieldName === 'overrides' ? overridePackageName(key) : key
      if (catalogSpecifier(catalogs, catalog, packageName) === undefined) {
        context.report({
          loc: property.value.loc,
          messageId: 'invalidCatalog',
          data: { specifier, packageName },
        })
      }
    }
    return {}
  },
})
