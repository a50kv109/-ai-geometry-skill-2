# Package delivery contract

The provider keeps TypeScript source authoritative and checks in the generated `dist/skill/` tree so Git dependency consumers do not depend on lifecycle scripts to create the package entry points. Vite continues to own the `dist/` root for the web application.

## Build

Run `bun run build:pkg` to compile the public entry points in `tsconfig.build.json` and all their relative TypeScript imports. The build emits JavaScript, declarations, and source maps under `dist/skill/`. The full `bun run build` runs Vite first, then compiles the package so Vite's clean output cannot erase the package artifacts.

The package exports resolve as follows:

| Export | Runtime entry | Type entry |
|---|---|---|
| `ai-geometry-skill` | `dist/skill/headless/index.js` | `dist/skill/headless/index.d.ts` |
| `ai-geometry-skill/contracts` | `dist/skill/contracts/index.js` | `dist/skill/contracts/index.d.ts` |

The public package graph uses explicit `.js` extensions in relative source imports. TypeScript resolves those specifiers to the corresponding `.ts` source, and the emitted ESM imports work in Node without extension-resolution flags.

## Freshness check

Run `bun run verify:package-dist`. It compiles to a unique temporary directory, compares file lists and contents with `dist/skill/`, normalizes only source-map paths that differ because of the temporary output location, and fails on any stale or missing artifact. It does not write into or bless committed artifacts.

CI installs the locked dependencies with scripts disabled so the root `prepare` hook cannot rewrite distribution artifacts before the check. It then builds the application and package, and runs the non-mutating verifier.
