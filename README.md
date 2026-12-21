<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/banner-dark.svg">
    <img src="./.github/assets/banner-light.svg" alt="pnpm-catalog" width="100%">
  </picture>
</h1>

[![npm version][npm-version-src]][npm-version-href]
[![npm downloads][npm-downloads-src]][npm-downloads-href]
[![JSDocs][jsdocs-src]][jsdocs-href]
[![License][license-src]][license-href]

Check that dependencies use named catalogs in a pnpm workspace. Run `pnpm-catalog-check` alongside Oxlint or use ESLint to move versions into `pnpm-workspace.yaml` and update your manifests.

## Installation

Install one package at the workspace root. Existing projects can keep the original package, imports and scripts.

```sh
pnpm add -Dw eslint-plugin-pnpm-catalog
```

For new projects, use the shorter name once [npm](https://www.npmjs.com/package/pnpm-catalog) shows a release above `0.0.0`. Version `0.0.0` only reserves the name.

```sh
pnpm add -Dw pnpm-catalog
```

## Vite+ and Oxlint

`vp lint` uses Oxlint, which skips `package.json` and `pnpm-workspace.yaml`. Run the catalog check from the workspace root with no ESLint configuration.

```sh
vp exec pnpm-catalog-check
```

The command reads the package patterns in `pnpm-workspace.yaml` and checks the root and workspace manifests. It reports plain versions and unnamed catalogs in `dependencies` and `devDependencies`, and flags references to missing catalog entries. It leaves files unchanged. Use ESLint for automatic fixes.

To run both checks with `vp run lint:all`, add this script to the root `package.json`.

```json
{
  "scripts": {
    "lint:all": "vp lint && pnpm-catalog-check"
  }
}
```

## ESLint

The examples use the original package name. If you installed `pnpm-catalog`, import from `pnpm-catalog` instead. The recommended flat config checks package manifests and the workspace YAML.

```js
import { configs } from 'eslint-plugin-pnpm-catalog'

export default configs.recommended
```

To enable only the named catalog rule, install `jsonc-eslint-parser` as a dev dependency and configure it for package manifests.

```js
import plugin from 'eslint-plugin-pnpm-catalog'
import * as parser from 'jsonc-eslint-parser'

export default [
  {
    files: ['**/package.json'],
    languageOptions: { parser },
    plugins: { 'pnpm-catalog': plugin },
    rules: {
      'pnpm-catalog/json-enforce-named-catalogs': 'warn',
    },
  },
]
```

## Rules

### Rules enabled by default

1. `pnpm-catalog/json-enforce-named-catalogs`
2. `pnpm-catalog/json-valid-catalog-reference`
3. `pnpm/json-prefer-workspace-settings` (reports only)
4. `pnpm/yaml-no-unused-catalog-item`
5. `pnpm/yaml-no-duplicate-catalog-item`

With `eslint --fix`, the named catalog rule moves versions into `pnpm-workspace.yaml`. The validator sees those changes immediately and reports missing entries without guessing a version. Move any `pnpm` settings manually so only one rule writes to the workspace file.

> This plugin is built on top of the [eslint-plugin-pnpm](https://github.com/antfu/pnpm-workspace-utils/tree/main/packages/eslint-plugin-pnpm)

### `json-enforce-named-catalogs`

Enforces the use of named catalogs instead of plain version specifiers in `package.json` files. This rule helps maintain consistency across your workspace by organizing dependencies into logical catalogs.

#### Options

```
{
  allowedProtocols?: string[]          // Default: ['workspace', 'link', 'file']
  autofix?: boolean                    // Default: true
  conflicts?: 'new-catalog' | 'overrides' | 'error'  // Default: 'new-catalog'
  fields?: string[]                    // Default: ['dependencies', 'devDependencies']
  customRules?: CatalogRule[]          // Default: []
}
```

##### `allowedProtocols`

Array of protocol prefixes that should not be converted to catalogs (e.g., `workspace:`, `link:`, `file:`).

##### `autofix`

Whether to automatically fix violations by updating both `package.json` and `pnpm-workspace.yaml`.

##### `conflicts`

Strategy for handling version conflicts when adding packages to existing catalogs:

- `new-catalog`: Create a new catalog for conflicting versions
- `overrides`: Override the existing catalog entry
- `error`: Report an error without fixing

##### `fields`

Array of package.json fields to check for dependencies.

##### `customRules`

Array of custom categorization rules:

```ts
interface CatalogRule {
  name: string // Catalog name
  match: string | string[] // Package name patterns (supports regex)
  depFields?: string[] // Dependency fields this rule applies to
  priority?: number // Rule priority (higher = more important)
}
```

#### Examples

**Basic usage:**

```json
// package.json (before)
{
  "dependencies": {
    "react": "^18.0.0",
    "vue": "^3.5.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0"
  }
}
```

```json
// package.json (after)
{
  "dependencies": {
    "react": "catalog:frontend",
    "vue": "catalog:frontend"
  },
  "devDependencies": {
    "@types/node": "catalog:dev"
  }
}
```

```yaml
# pnpm-workspace.yaml (updated)
catalogs:
  frontend:
    react: ^18.0.0
    vue: ^3.5.0
  dev:
    '@types/node': ^20.0.0
```

**With custom rules:**

```json
{
  "rules": {
    "pnpm-catalog/json-enforce-named-catalogs": ["warn", {
      "customRules": [
        {
          "name": "ui-components",
          "match": ["@mui/*", "@chakra-ui/*", "antd"],
          "priority": 100
        },
        {
          "name": "testing",
          "match": "^(vitest|jest|@testing-library/)",
          "depFields": ["devDependencies"],
          "priority": 90
        }
      ]
    }]
  }
}
```

**Conflict handling:**

```json
{
  "rules": {
    "pnpm-catalog/json-enforce-named-catalogs": ["warn", {
      "conflicts": "new-catalog" // Creates new catalogs for conflicts
    }]
  }
}
```

## Acknowledgments

This work has been inspired by the work of [pncat](https://github.com/jinghaihan/pncat).

Also special thanks to [Anthony Fu](https://github.com/antfu) for:

- His work on [pnpm-workspace-utils](https://github.com/antfu/pnpm-workspace-utils) which provided the foundation for this plugin.
- His article [Categorizing Dependencies](https://antfu.me/posts/categorize-deps) which provided great inspiration.

## License

[MIT](./LICENSE.md) License © [onmax](https://github.com/onmax)

<!-- Badges -->

[npm-version-src]: https://comark-ui.onmax.me/badge.svg?source=npm-version&package=eslint-plugin-pnpm-catalog&icon=npm
[npm-version-href]: https://npmjs.com/package/eslint-plugin-pnpm-catalog
[npm-downloads-src]: https://comark-ui.onmax.me/badge.svg?source=npm-downloads&package=eslint-plugin-pnpm-catalog&icon=npm
[npm-downloads-href]: https://npmjs.com/package/eslint-plugin-pnpm-catalog
[license-src]: https://comark-ui.onmax.me/badge.svg?label=license&value=MIT
[license-href]: https://github.com/onmax/eslint-plugin-pnpm-catalog/blob/main/LICENSE.md
[jsdocs-src]: https://comark-ui.onmax.me/badge.svg?label=jsdocs&value=reference
[jsdocs-href]: https://www.jsdocs.io/package/eslint-plugin-pnpm-catalog
