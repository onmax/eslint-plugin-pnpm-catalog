import { getStaticYAMLValue } from 'yaml-eslint-parser'
import { catalogOverride, catalogSpecifier, readCatalogs } from '../../analysis.mjs'
import { createEslintRule } from '../utils/create'
import { mappingAt, workspaceMapping } from '../utils/yaml'

export default createEslintRule<[], 'invalidCatalog'>({
  name: 'yaml-valid-catalog-reference',
  meta: {
    type: 'problem',
    docs: {
      description: 'Check catalog references in workspace overrides',
    },
    schema: [],
    messages: {
      invalidCatalog: 'Catalog "{{specifier}}" for package "{{packageName}}" is not defined in `pnpm-workspace.yaml`.',
    },
  },
  defaultOptions: [],
  create(context) {
    const root = workspaceMapping(context)
    const overrides = mappingAt(root, 'overrides')
    if (!root || !overrides)
      return {}

    const catalogs = readCatalogs(getStaticYAMLValue(root))
    for (const { key, value } of overrides.pairs) {
      if (key?.type !== 'YAMLScalar' || !value)
        continue
      const reference = catalogOverride(String(key.value), getStaticYAMLValue(value))
      if (reference && catalogSpecifier(catalogs, reference.catalog, reference.name) === undefined) {
        context.report({
          loc: value.loc,
          messageId: 'invalidCatalog',
          data: { specifier: reference.specifier, packageName: reference.name },
        })
      }
    }
    return {}
  },
})
