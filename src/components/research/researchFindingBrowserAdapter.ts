// src/components/research/researchFindingBrowserAdapter.ts
// Stand-local browser/in-memory implementation of SharedResearchFindingPort and UI attention ranking.
// Zero imports from src/kernel/ and zero Node fs dependencies.

import type {
  SharedACPPolicyInput,
  SharedACPSignal,
  SharedResearchAttentionItem,
  SharedResearchFindingPort,
  SharedResearchFindingRecord,
} from 'ai-geometry-skill/contracts';

const DEFAULT_STORAGE_KEY = 'ai_geometry_research_findings_v1';

export function calculateResearchAttentionPriority(finding: SharedResearchFindingRecord): number {
  let statusPoints = 50;
  if (finding.status === 'VERIFIED') {
    statusPoints = 100;
  } else if (finding.status === 'REFUTED') {
    statusPoints = 1;
  }

  const noveltyPoints = finding.noveltyScore * 10;
  const impactPoints = finding.impact === 'HIGH' ? 5 : finding.impact === 'MEDIUM' ? 3 : 1;
  const recurrencePoints = Math.min(10, finding.recurrenceCount);
  const wearPoints = finding.maxWearRecorded * 5;

  return statusPoints + noveltyPoints + impactPoints + recurrencePoints + wearPoints;
}

export function evaluateUiAcpSignal(
  policy: SharedACPPolicyInput,
  effort: number = 0.5,
  velocity: number = 0.5
): SharedACPSignal {
  const normalizedWear = Math.min(1.0, Math.max(0.0, policy.researchWear));
  if (normalizedWear >= 1.0 && policy.stability === 0.0) {
    return 'EMERGENCY_STOP';
  }
  if (normalizedWear >= 0.8 || policy.stability <= 0.3) {
    return 'DEGRADE_TRUST';
  }
  if (effort >= 0.9 || velocity >= 0.9) {
    return 'THROTTLE';
  }
  return 'MAINTAIN';
}

function safeParseFindings(raw: string | null): SharedResearchFindingRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SharedResearchFindingRecord =>
        Boolean(item && typeof item.findingId === 'string' && typeof item.schemaVersion === 'string')
    );
  } catch {
    return [];
  }
}

export class BrowserResearchFindingPort implements SharedResearchFindingPort {
  private readonly storageKey: string;
  private readonly memoryStore: Map<string, SharedResearchFindingRecord> = new Map();

  constructor(storageKey: string = DEFAULT_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.hydrateFromBrowserStorage();
  }

  private hydrateFromBrowserStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const records = safeParseFindings(window.localStorage.getItem(this.storageKey));
      for (const rec of records) {
        this.memoryStore.set(rec.findingId, rec);
      }
    } catch {
      // Safe fallback to empty in-memory store when storage is restricted
    }
  }

  private persistToBrowserStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const serialized = JSON.stringify(Array.from(this.memoryStore.values()));
      window.localStorage.setItem(this.storageKey, serialized);
    } catch {
      // Ignore quota / restricted-storage errors cleanly in browser sandbox
    }
  }

  public listFindings(): readonly SharedResearchFindingRecord[] {
    return Array.from(this.memoryStore.values());
  }

  public getTopAttention(limit: number = 5): readonly SharedResearchAttentionItem[] {
    const visible = Array.from(this.memoryStore.values()).filter(
      (f) => f.status !== 'ARCHIVED'
    );

    const sorted = visible.sort((a, b) => {
      const scoreA = calculateResearchAttentionPriority(a);
      const scoreB = calculateResearchAttentionPriority(b);
      if (scoreA !== scoreB) return scoreB - scoreA;

      const timeA = new Date(a.lastObservedAt).getTime();
      const timeB = new Date(b.lastObservedAt).getTime();
      if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
        return timeB - timeA;
      }

      return a.findingId.localeCompare(b.findingId);
    });

    return sorted.slice(0, Math.max(0, limit)).map((f) => ({
      findingId: f.findingId,
      findingType: f.findingType,
      status: f.status,
      patternId: f.patternId,
      noveltyScore: f.noveltyScore,
      impact: f.impact,
      recurrenceCount: f.recurrenceCount,
      firstObservedAt: f.firstObservedAt,
      lastObservedAt: f.lastObservedAt,
      involvedLayers: [...f.involvedLayers],
      researchPriority: calculateResearchAttentionPriority(f),
    }));
  }

  public saveFinding(record: SharedResearchFindingRecord): void {
    this.memoryStore.set(record.findingId, record);
    this.persistToBrowserStorage();
  }

  public clear(): void {
    this.memoryStore.clear();
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(this.storageKey);
      } catch {
        // Ignore storage errors
      }
    }
  }
}

export function createBrowserResearchFindingPort(
  storageKey: string = DEFAULT_STORAGE_KEY
): SharedResearchFindingPort {
  return new BrowserResearchFindingPort(storageKey);
}
