function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function readCatalogs(config) {
  const catalogs = new Map()
  function add(name, entries) {
    if (isRecord(entries))
      catalogs.set(name, Object.fromEntries(Object.entries(entries).filter(([, value]) => typeof value === 'string')))
  }
  const catalog = config?.catalog
  add('default', isRecord(catalog?.entries) ? catalog.entries : catalog)
  for (const [name, entries] of Object.entries(config?.catalogs ?? {}))
    add(name, entries)
  return catalogs
}

export function catalogName(specifier) {
  if (typeof specifier === 'string' && specifier.startsWith('catalog:'))
    return specifier.slice('catalog:'.length).trim() || 'default'
}

export function catalogSpecifier(catalogs, catalog, name) {
  const entries = catalogs.get(catalog)
  if (entries && Object.hasOwn(entries, name) && !catalogName(entries[name]))
    return entries[name]
}

export function matchingCatalogs(catalogs, name, version) {
  return [...catalogs.keys()].filter(catalog =>
    catalog && catalog !== 'default' && catalogSpecifier(catalogs, catalog, name) === version,
  )
}

export function overridePackageName(selector) {
  // pnpm's parent separator excludes comparisons such as foo@>=2 and foo@1 || >2.
  const separator = selector.search(/[^ |@]>/)
  const target = separator < 0 ? selector : selector.slice(separator + 2)
  const at = target.indexOf('@', 1)
  return at < 0 ? target : target.slice(0, at)
}

export function catalogOverride(selector, specifier) {
  const catalog = catalogName(specifier)
  if (catalog)
    return { selector, name: overridePackageName(selector), catalog, specifier }
}

export function* catalogOverrides(overrides) {
  for (const [selector, specifier] of Object.entries(overrides ?? {})) {
    const reference = catalogOverride(selector, specifier)
    if (reference)
      yield reference
  }
}

export function* duplicateCatalogEntries(entries) {
  const seen = new Map()
  for (const entry of entries) {
    const key = `${entry.name}@${entry.version}`
    const previous = seen.get(key)
    if (previous === undefined)
      seen.set(key, entry.catalog)
    else if (previous !== entry.catalog)
      yield { previous, entry }
  }
}

function commandPackages(words) {
  let index = 0
  while (/^\w+=/.test(words[index]))
    index++
  const command = words[index++]
  if (command !== 'pnx' && command !== 'pnpx' && command !== 'pnpm')
    return []

  let needsDlx = command === 'pnpm'
  const packages = []
  for (; index < words.length; index++) {
    const word = words[index]
    if (word === '--package') {
      packages.push(words[++index])
    }
    else if (word.startsWith('--package=')) {
      packages.push(word.slice('--package='.length))
    }
    else if (word === '--allow-build') {
      index++
    }
    else if (word.startsWith('-')) {
      continue
    }
    else if (needsDlx && word === 'dlx') {
      needsDlx = false
    }
    else {
      if (!packages.length)
        packages.push(word)
      break
    }
  }
  return needsDlx ? [] : packages
}

// Keep quoted arguments together so e.g. echo "run && pnx x@catalog:" cannot mark x used.
function* scriptPackages(script) {
  const tokens = /[;&|()\n]|#[^\n]*|(?:[^\s;&|()'"\\]|\\.|"[^"]*"|'[^']*')+/g
  let words = []
  for (const [token] of (`${script}\n`).matchAll(tokens)) {
    if (token.startsWith('#'))
      continue
    if (!/^[;&|()\n]$/.test(token)) {
      words.push(token.replace(/(^|=)(['"])(.*)\2$/, '$1$3'))
      continue
    }
    yield* commandPackages(words)
    words = []
  }
}

export function usedCatalogEntries(manifests, ...overrides) {
  const used = new Map()
  function use(catalog, name) {
    if (!catalog)
      return
    if (!used.has(catalog))
      used.set(catalog, new Set())
    used.get(catalog).add(name)
  }
  for (const source of overrides) {
    for (const { catalog, name } of catalogOverrides(source))
      use(catalog, name)
  }
  for (const manifest of manifests) {
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const [name, specifier] of Object.entries(manifest?.[field] ?? {}))
        use(catalogName(specifier), name)
    }
    for (const script of Object.values(manifest?.scripts ?? {})) {
      if (typeof script !== 'string' || !script.includes('@catalog:'))
        continue
      for (const pkg of scriptPackages(script)) {
        const at = pkg?.indexOf('@', 1)
        if (at > 0)
          use(catalogName(pkg.slice(at + 1)), pkg.slice(0, at))
      }
    }
  }
  return used
}
