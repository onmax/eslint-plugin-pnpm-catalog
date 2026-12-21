// @ts-check
import antfu from '@antfu/eslint-config'
import { configs } from './packages/pnpm-catalog/src'

export default antfu(
  {
    type: 'lib',
    formatters: true,
  },
  ...configs.recommended,
)
