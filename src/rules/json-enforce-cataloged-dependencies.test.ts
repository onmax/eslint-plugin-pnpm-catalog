import { testCatalogRule } from './catalog-cases'
import rule, { RULE_NAME } from './json-enforce-cataloged-dependencies'

testCatalogRule(RULE_NAME, rule)
