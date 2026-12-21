import { createCatalogRule } from './catalog'

export type { ConflictStrategy, MessageIds, Options } from './catalog'

export const RULE_NAME = 'json-enforce-named-catalogs'
export default createCatalogRule(RULE_NAME)
