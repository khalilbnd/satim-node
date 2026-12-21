import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Read the SDK version from the repository's package.json at build time. */
function readSdkVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(process.cwd(), '../package.json'), 'utf8')) as {
      version?: string;
    };
    if (pkg.version) return pkg.version;
  } catch {
    // Fall through: the docs can be built outside the monorepo checkout.
  }
  console.warn('[docs] Could not read ../package.json; showing "latest" as the SDK version.');
  return 'latest';
}

export const SITE = {
  name: 'satim-node-sdk',
  title: 'satim-node-sdk documentation',
  description:
    'Typed, zero-dependency Node.js SDK for the SATIM payment gateway (CIB and Edahabia cards, Algeria).',
  version: readSdkVersion(),
  repo: 'https://github.com/khalilbnd/satim-node',
  npm: 'https://www.npmjs.com/package/satim-node-sdk',
  issues: 'https://github.com/khalilbnd/satim-node/issues',
  changelog: 'https://github.com/khalilbnd/satim-node/blob/main/CHANGELOG.md',
  license: 'https://github.com/khalilbnd/satim-node/blob/main/LICENSE',
  contributing: 'https://github.com/khalilbnd/satim-node/blob/main/CONTRIBUTING.md',
  security: 'https://github.com/khalilbnd/satim-node/blob/main/SECURITY.md',
  editBase: 'https://github.com/khalilbnd/satim-node/edit/main/docs-site/src/content/docs/',
} as const;
