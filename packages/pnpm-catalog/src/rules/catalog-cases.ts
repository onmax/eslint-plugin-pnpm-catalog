import type { InvalidTestCase, ValidTestCase } from 'eslint-vitest-rule-tester'
import type { createCatalogRule } from './catalog'
import { expect } from 'vitest'
import { getMockedWorkspace, runJson } from '../utils/_test'

const valids: ValidTestCase[] = [
  {
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        react: 'catalog:frontend',
      },
      devDependencies: {
        'react-dom': 'catalog:frontend',
      },
    }, null, 2),
  },
  {
    description: 'Allows workspace, link, and file protocols by default',
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        '@org/local': 'workspace:*',
        'linked-pkg': 'link:../linked',
        'file-pkg': 'file:../tarball.tgz',
      },
    }, null, 2),
  },
  {
    description: 'Honors custom allowedProtocols option',
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        'jsr-pkg': 'jsr:^1.0.0',
      },
    }, null, 2),
    options: [
      {
        allowedProtocols: ['jsr'],
      },
    ],
  },
]

const invalids: InvalidTestCase[] = [
  {
    description: 'Never use a catalog reference as a version',
    filename: 'package.json',
    code: '{"dependencies":{"vue":"catalog:"}}',
    errors: [{ messageId: 'expectNamedCatalog' }],
    output: null,
  },
  {
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        'react-dom': '^18.2.0',
        'react': 'catalog:prod',
      },
      devDependencies: {
        'react-native': '^0.74.0',
      },
    }, null, 2),
    errors: [
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
    ],
    async output(value) {
      expect(value)
        .toMatchInlineSnapshot(`
          "{
            "dependencies": {
              "react-dom": "catalog:prod",
              "react": "catalog:prod"
            },
            "devDependencies": {
              "react-native": "catalog:dev"
            }
          }"
        `)

      const workspace = getMockedWorkspace()
      expect(workspace.toString())
        .toMatchInlineSnapshot(`
          "catalogs:
            prod:
              react-dom: ^18.2.0
            dev:
              react-native: ^0.74.0
          "
        `)
    },
  },
  {
    description: 'Version conflicts with new catalog',
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        react: '^18.2.0',
      },
      devDependencies: {
        'react-native': '^5.0.0',
      },
    }, null, 2),
    errors: [
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
    ],
    async before() {
      const workspace = getMockedWorkspace()
      workspace.setContent(`
        catalogs:
          frontend:
            react: ^18.2.0
            react-native: ^0.74.0
      `)
    },
    async output(value) {
      expect(value)
        .toMatchInlineSnapshot(`
          "{
            "dependencies": {
              "react": "catalog:frontend"
            },
            "devDependencies": {
              "react-native": "catalog:conflicts_frontend_h5_0_0"
            }
          }"
        `)

      const workspace = getMockedWorkspace()
      expect(workspace.toString())
        .toMatchInlineSnapshot(`
          "catalogs:
            frontend:
              react: ^18.2.0
              react-native: ^0.74.0
            conflicts_frontend_h5_0_0:
              react-native: ^5.0.0
          "
        `)
    },
  },
  {
    description: 'Version conflicts with overrides',
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        react: '^18.2.0',
      },
      devDependencies: {
        'react-native': '^5.0.0',
      },
    }, null, 2),
    options: [
      {
        conflicts: 'overrides',
      },
    ],
    errors: [
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
    ],
    async before() {
      const workspace = getMockedWorkspace()
      workspace.setContent(`
        catalogs:
          frontend:
            react: ^18.2.0
            react-native: ^0.74.0
      `)
    },
    async output(value) {
      expect(value)
        .toMatchInlineSnapshot(`
          "{
            "dependencies": {
              "react": "catalog:frontend"
            },
            "devDependencies": {
              "react-native": "catalog:frontend"
            }
          }"
        `)

      const workspace = getMockedWorkspace()
      expect(workspace.toString())
        .toMatchInlineSnapshot(`
          "catalogs:
            frontend:
              react: ^18.2.0
              react-native: ^0.74.0
            conflicts_frontend_h5_0_0:
              react-native: ^5.0.0
          "
        `)
    },
  },
  {
    description: 'Custom rules',
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        'my-custom-lib': '^1.0.0',
        'my-ui-component': '^2.0.0',
        'react': '^18.2.0',
      },
      devDependencies: {
        'my-dev-tool': '^3.0.0',
      },
    }, null, 2),
    options: [
      {
        customRules: [
          {
            name: 'custom-ui',
            match: ['my-ui-component', 'my-custom-lib'],
            priority: 100,
          },
          {
            name: 'dev-tools',
            match: 'my-dev-tool',
            priority: 90,
          },
        ],
      },
    ],
    errors: [
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
    ],
    async output(value) {
      expect(value)
        .toMatchInlineSnapshot(`
          "{
            "dependencies": {
              "my-custom-lib": "catalog:custom-ui",
              "my-ui-component": "catalog:custom-ui",
              "react": "catalog:frontend"
            },
            "devDependencies": {
              "my-dev-tool": "catalog:dev-tools"
            }
          }"
        `)

      const workspace = getMockedWorkspace()
      expect(workspace.toString())
        .toMatchInlineSnapshot(`
          "catalogs:
            frontend:
              react: ^18.2.0
              react-native: ^0.74.0
            conflicts_frontend_h5_0_0:
              react-native: ^5.0.0
            custom-ui:
              my-custom-lib: ^1.0.0
              my-ui-component: ^2.0.0
            dev-tools:
              my-dev-tool: ^3.0.0
          "
        `)
    },
  },
  {
    description: 'Custom rules with regex patterns',
    filename: 'package.json',
    code: JSON.stringify({
      dependencies: {
        '@my-org/lib-one': '^1.0.0',
        '@my-org/lib-two': '^2.0.0',
        'external-lib': '^3.0.0',
      },
    }, null, 2),
    options: [
      {
        customRules: [
          {
            name: 'my-org',
            match: '^@my-org/',
            priority: 100,
          },
        ],
      },
    ],
    errors: [
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
      { messageId: 'expectNamedCatalog' },
    ],
    async output(value) {
      expect(value)
        .toMatchInlineSnapshot(`
          "{
            "dependencies": {
              "@my-org/lib-one": "catalog:my-org",
              "@my-org/lib-two": "catalog:my-org",
              "external-lib": "catalog:prod"
            }
          }"
        `)

      const workspace = getMockedWorkspace()
      expect(workspace.toString())
        .toMatchInlineSnapshot(`
          "catalogs:
            frontend:
              react: ^18.2.0
              react-native: ^0.74.0
            conflicts_frontend_h5_0_0:
              react-native: ^5.0.0
            custom-ui:
              my-custom-lib: ^1.0.0
              my-ui-component: ^2.0.0
            dev-tools:
              my-dev-tool: ^3.0.0
            my-org:
              '@my-org/lib-one': ^1.0.0
              '@my-org/lib-two': ^2.0.0
            prod:
              external-lib: ^3.0.0
          "
        `)
    },
  },
  {
    description: 'Reports without autofix when autofix is disabled',
    filename: 'package.json',
    code: '{"dependencies":{"vue":"^3.5.0"}}',
    options: [{ autofix: false }],
    before() {
      getMockedWorkspace().setContent('catalogs:\n  frontend:\n    vue: ^3.5.0\n')
    },
    errors: [{ messageId: 'expectNamedCatalog' }],
    output: null,
  },
  {
    description: 'Reports without autofix when conflicts is set to error',
    filename: 'package.json',
    code: '{"dependencies":{"vue":"^3.6.0"}}',
    options: [{ conflicts: 'error' }],
    before() {
      getMockedWorkspace().setContent('catalogs:\n  frontend:\n    vue: ^3.5.0\n')
    },
    errors: [{ messageId: 'expectNamedCatalog' }],
    output: null,
    after() {
      expect(getMockedWorkspace().toString()).toBe('catalogs:\n  frontend:\n    vue: ^3.5.0\n')
    },
  },
  {
    description: 'Checks only configured fields when fields option is set',
    filename: 'package.json',
    code: '{"dependencies":{"unlisted":"^1.0.0"},"peerDependencies":{"vue":"^3.5.0"}}',
    options: [{ fields: ['peerDependencies'], autofix: false }],
    before() {
      getMockedWorkspace().setContent('catalogs:\n  frontend:\n    vue: ^3.5.0\n')
    },
    errors: [{ messageId: 'expectNamedCatalog', data: { packageName: 'vue', specifier: '^3.5.0', targetCatalog: 'frontend' } }],
    output: null,
  },
]

export function testCatalogRule(name: string, rule: ReturnType<typeof createCatalogRule>): void {
  runJson({ name, rule, valid: valids, invalid: invalids })
}
