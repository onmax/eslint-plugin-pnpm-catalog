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
    for (const { packageName, specifier, property } of iterateDependencies(context, [...DEPS_FIELDS])) {
      if (!specifier.startsWith('catalog:'))
        continue
      const workspace = getPnpmWorkspace(context.filename)
      const catalog = specifier.slice('catalog:'.length).trim() || 'default'
      if (workspace && !workspace.getPackageCatalogs(packageName).includes(catalog)) {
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
