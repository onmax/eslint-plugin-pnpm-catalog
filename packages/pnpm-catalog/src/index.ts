import type { ESLint, Linter } from 'eslint'
import pnpmPlugin from 'eslint-plugin-pnpm'
import * as jsoncParser from 'jsonc-eslint-parser'
import * as yamlParser from 'yaml-eslint-parser'
import { version } from '../package.json'
import { rules } from './rules'

export const plugin: ESLint.Plugin = {
  meta: {
    name: 'eslint-plugin-pnpm-catalog',
    version,
  },
  rules: {
    ...pnpmPlugin.rules,
    ...rules,
  },
}

const jsonConfig: Linter.Config = {
  name: 'eslint-plugin-pnpm-catalog/package.json',
  files: [
    'package.json',
    '**/package.json',
  ],
  languageOptions: {
    parser: jsoncParser,
  },
  plugins: {
    'pnpm': pnpmPlugin,
    'pnpm-catalog': plugin,
  },
  rules: {
    'pnpm-catalog/json-enforce-named-catalogs': 'error',
    'pnpm-catalog/json-valid-catalog-reference': 'error',
    'pnpm/json-prefer-workspace-settings': ['error', { autofix: false }],
  },
}

const yamlConfig: Linter.Config = {
  name: 'eslint-plugin-pnpm-catalog/pnpm-workspace',
  languageOptions: {
    parser: yamlParser,
  },
  files: ['pnpm-workspace.yaml'],
  plugins: jsonConfig.plugins,
  rules: {
    'pnpm-catalog/yaml-valid-catalog-reference': 'error',
    'pnpm-catalog/yaml-no-unused-catalog-item': 'error',
    'pnpm/yaml-no-duplicate-catalog-item': 'error',
  },
}

export const configs = {
  recommended: [jsonConfig, yamlConfig],
} satisfies ESLint.Plugin['configs']

plugin.configs = configs
export default plugin
