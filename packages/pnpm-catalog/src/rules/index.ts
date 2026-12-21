import jsonEnforceCatalogedDependencies from './json-enforce-cataloged-dependencies'
import jsonEnforceNamedCatalogs from './json-enforce-named-catalogs'
import jsonValidCatalogReference from './json-valid-catalog-reference'
import yamlNoUnusedCatalogItem from './yaml-no-unused-catalog-item'
import yamlValidCatalogReference from './yaml-valid-catalog-reference'

export const rules = {
  'json-enforce-named-catalogs': jsonEnforceNamedCatalogs,
  'json-enforce-cataloged-dependencies': jsonEnforceCatalogedDependencies,
  'json-valid-catalog-reference': jsonValidCatalogReference,
  'yaml-no-unused-catalog-item': yamlNoUnusedCatalogItem,
  'yaml-valid-catalog-reference': yamlValidCatalogReference,
}
