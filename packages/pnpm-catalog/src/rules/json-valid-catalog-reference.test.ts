import { getMockedWorkspace, runJson } from '../utils/_test'
import rule from './json-valid-catalog-reference'

runJson({
  name: 'json-valid-catalog-reference',
  rule,
  valid: [
    {
      filename: 'package.json',
      code: '{"dependencies":{"vue":"catalog:frontend"},"peerDependencies":{"vitest":"catalog:"}}',
      before() {
        getMockedWorkspace().setContent('catalogs:\n  frontend:\n    vue: ^3.5.0\ncatalog:\n  vitest: ^3.0.0\n')
      },
    },
  ],
  invalid: [
    {
      filename: 'package.json',
      code: '{"dependencies":{"vue":"catalog:missing"},"pnpm":{"overrides":{"foo":"catalog:"}}}',
      errors: [{ messageId: 'invalidCatalog' }, { messageId: 'invalidCatalog' }],
      output: null,
    },
  ],
})
