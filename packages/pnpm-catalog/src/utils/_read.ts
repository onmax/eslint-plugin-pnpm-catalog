import type { PnpmWorkspaceYaml } from 'pnpm-workspace-yaml'
import fs from 'node:fs'
import { findUpSync } from 'find-up-simple'
import { dirname } from 'pathe'
import { parsePnpmWorkspaceYaml } from 'pnpm-workspace-yaml'

export interface PnpmWorkspaceYamlExtended extends PnpmWorkspaceYaml {
  filepath: string
  lastRead: number
  hasQueue: () => boolean
  queueWrite: () => void
}

export function findPnpmWorkspace(sourceFile: string): string | undefined {
  return findUpSync('pnpm-workspace.yaml', {
    cwd: dirname(sourceFile),
  })
}

export function readPnpmWorkspace(
  filepath: string,
): PnpmWorkspaceYamlExtended | undefined {
  const content = fs.readFileSync(filepath, 'utf-8')
  const workspace = parsePnpmWorkspaceYaml(content)

  let queueTimer: ReturnType<typeof setTimeout> | undefined
  const hasQueue = (): boolean => queueTimer != null
  const queueWrite = (): void => {
    if (queueTimer != null)
      clearTimeout(queueTimer)
    queueTimer = setTimeout(() => {
      queueTimer = undefined
      if (workspace.hasChanged())
        fs.writeFileSync(filepath, workspace.toString())
    }, 1000)
  }

  return {
    filepath,
    lastRead: Date.now(),
    ...workspace,
    hasQueue,
    queueWrite,
  }
}
