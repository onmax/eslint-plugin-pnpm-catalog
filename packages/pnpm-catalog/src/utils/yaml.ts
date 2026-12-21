import type { RuleContext } from '@typescript-eslint/utils/ts-eslint'
import type { AST } from 'yaml-eslint-parser'

export function workspaceMapping(context: RuleContext<string, []>): AST.YAMLMapping | undefined {
  const program = context.sourceCode.ast as unknown as AST.YAMLProgram
  const root = program.body[0]?.content
  return root?.type === 'YAMLMapping' ? root : undefined
}

export function mappingAt(mapping: AST.YAMLMapping | undefined, key: string): AST.YAMLMapping | undefined {
  const node = mapping?.pairs.find(pair => pair.key?.type === 'YAMLScalar' && pair.key.value === key)?.value
  return node?.type === 'YAMLMapping' ? node : undefined
}
