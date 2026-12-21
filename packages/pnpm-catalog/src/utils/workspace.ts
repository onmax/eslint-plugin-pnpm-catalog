import type { PnpmWorkspaceYamlExtended } from './_read'
import { dirname } from 'pathe'
import { findPnpmWorkspace, readPnpmWorkspace } from './_read'

const WORKSPACE_CACHE_TIME = 10_000
const workspaces: Record<string, PnpmWorkspaceYamlExtended | undefined> = {}
const workspacePaths = new Map<string, { path: string, foundAt: number }>()

export function getPnpmWorkspace(
  sourcePath: string,
): PnpmWorkspaceYamlExtended | undefined {
  const dir = dirname(sourcePath)
  const now = Date.now()
  const cachedPath = workspacePaths.get(dir)
  let workspacePath: string | undefined
  if (cachedPath && now - cachedPath.foundAt <= WORKSPACE_CACHE_TIME) {
    workspacePath = cachedPath.path
  }
  else {
    workspacePath = findPnpmWorkspace(sourcePath)
    if (workspacePath)
      workspacePaths.set(dir, { path: workspacePath, foundAt: now })
  }
  if (!workspacePath)
    throw new Error('pnpm-workspace.yaml not found')
  let workspace = workspaces[workspacePath]
  if (workspace && !workspace.hasQueue() && now - workspace.lastRead > WORKSPACE_CACHE_TIME) {
    workspaces[workspacePath] = undefined
    workspace = undefined
  }
  if (!workspace) {
    workspace = readPnpmWorkspace(workspacePath)
    workspaces[workspacePath] = workspace
  }
  return workspace
}
