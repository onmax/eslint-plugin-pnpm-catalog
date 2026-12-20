import { testCatalogRule } from './catalog-cases'
import rule, { RULE_NAME } from './json-enforce-named-catalogs'

testCatalogRule(RULE_NAME, rule)
