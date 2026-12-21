import { globSync } from 'tinyglobby'

export function workspaceManifests(cwd, packages = ['**']) {
  const members = globSync(packages.map(pattern => `${pattern}/package.json`), {
    cwd,
    ignore: ['**/node_modules/**', '**/.git/**'],
    followSymbolicLinks: false,
  })
  return [...new Set(['package.json', ...members])]
}
