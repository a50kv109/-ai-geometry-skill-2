// src/kernel/research/researchFindingPersistence.browser.ts
// Browser-safe stub for ResearchFindingStore persistence (zero Node 'fs' dependency).

export function isNodeFsAvailable(): boolean {
  return false;
}

export async function writeFindingsJsonlAtomic(_filepath: string, _data: string): Promise<void> {
  // No-op in browser environment
}

export async function readFindingsJsonl(_filepath: string): Promise<string | null> {
  return null;
}
