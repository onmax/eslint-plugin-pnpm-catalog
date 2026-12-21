export type Catalogs = Map<string, Record<string, string>>

export interface CatalogEntry {
  catalog: string
  name: string
  version: string
}

export interface CatalogOverride {
  selector: string
  catalog: string
  name: string
  specifier: string
}

export function readCatalogs(config: unknown): Catalogs
export function catalogName(specifier: string): string | undefined
export function catalogSpecifier(catalogs: Catalogs, catalog: string, name: string): string | undefined
export function matchingCatalogs(catalogs: Catalogs, name: string, version: string): string[]
export function overridePackageName(selector: string): string
export function catalogOverride(selector: string, specifier: unknown): CatalogOverride | undefined
export function catalogOverrides(overrides: unknown): Iterable<CatalogOverride>
/** Pass workspace and root manifest override maps separately. */
export function usedCatalogEntries(manifests: Iterable<unknown>, ...overrides: unknown[]): Map<string, Set<string>>
export function duplicateCatalogEntries<E extends CatalogEntry>(entries: Iterable<E>): Iterable<{ previous: string, entry: E }>
