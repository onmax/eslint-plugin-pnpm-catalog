# pnpm-catalog

Check that workspace dependencies use named pnpm catalogs. Run these commands from the workspace root.

```sh
pnpm add -Dw pnpm-catalog
pnpm exec pnpm-catalog-check
```

With Vite+, run `vp exec pnpm-catalog-check`. Both commands leave your files unchanged.

See the [ESLint configuration and rules](https://github.com/onmax/eslint-plugin-pnpm-catalog#eslint) for automatic fixes.
