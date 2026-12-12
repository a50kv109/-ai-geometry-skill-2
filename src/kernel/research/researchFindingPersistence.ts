// src/kernel/research/researchFindingPersistence.ts
// Node.js filesystem persistence backend for ResearchFindingStore.
// Aliased to researchFindingPersistence.browser.ts during Vite client bundling
// so browser production bundles contain zero Node 'fs' imports.

import fs from 'fs';

export function isNodeFsAvailable(): boolean {
  try {
    return (
      typeof (globalThis as { window?: unknown }).window === 'undefined' &&
      typeof process !== 'undefined' &&
      Boolean(process.release) &&
      Boolean(process.version)
    );
  } catch {
    return false;
  }
}

export async function writeFindingsJsonlAtomic(filepath: string, data: string): Promise<void> {
  const tempPath = `${filepath}.tmp`;
  fs.writeFileSync(tempPath, data, 'utf-8');
  fs.renameSync(tempPath, filepath);
}

export async function readFindingsJsonl(filepath: string): Promise<string | null> {
  if (!fs.existsSync(filepath)) {
    return null;
  }
  return fs.readFileSync(filepath, 'utf-8');
}
