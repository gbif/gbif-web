import { fileURLToPath } from 'node:url';

// canopy (the phylogenetic tree viewer) is installed from GitHub as a single monorepo package, and its packages are not built: they are
// TypeScript source, so the @canopy/* names point at that source. Every vite config that bundles src/ needs these (the app and hp).
// Remove this when the packages are published to npm.
const packages = fileURLToPath(new URL('../../node_modules/canopy/packages', import.meta.url));

export const canopyAliases = [
  { find: /^@canopy\/(io|viewer|react)\/(.+\.css)$/, replacement: `${packages}/$1/css/$2` },
  { find: /^@canopy\/react\/icons$/, replacement: `${packages}/react/src/icons/index.ts` },
  { find: /^@canopy\/(io|viewer|react|tree-ops)$/, replacement: `${packages}/$1/src/index.ts` },
];
