// src/contracts/researchPort.ts
// Platform-agnostic Shared Research Port & ACP UI Status Contracts.
// Strictly pure TypeScript: 0 React, 0 DOM, 0 Vite, 0 Node fs, 0 src/kernel imports.

export type SharedFindingLifecycleStatus =
  | 'CANDIDATE'
  | 'OBSERVED'
  | 'REPRODUCED'
  | 'VERIFIED'
  | 'REFUTED'
  | 'ARCHIVED';

export type SharedFindingType =
  | 'ANOMALY'
  | 'DEGENERATION_PATTERN'
  | 'PROPAGATION_VARIANT'
  | 'RECOVERY_PATH';

export type SharedImpactLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface SharedResearchFindingRecord {
  readonly findingId: string;
  readonly schemaVersion: string;
  readonly findingType: SharedFindingType;
  readonly status: SharedFindingLifecycleStatus;
  readonly patternId: string;
  readonly fingerprintSnapshot: string;
  readonly fingerprintVersion: string;
  readonly noveltyScore: number;
  readonly impact: SharedImpactLevel;
  readonly maxWearRecorded: number;
  readonly recurrenceCount: number;
  readonly firstObservedAt: string;
  readonly lastObservedAt: string;
  readonly sourceExperiments: readonly string[];
  readonly involvedLayers: readonly string[];
  readonly standVersion?: string;
  readonly humanNotes?: string;
  readonly summary?: string;
}

export interface SharedResearchAttentionItem {
  readonly findingId: string;
  readonly findingType: SharedFindingType;
  readonly status: SharedFindingLifecycleStatus;
  readonly patternId: string;
  readonly noveltyScore: number;
  readonly impact: SharedImpactLevel;
  readonly recurrenceCount: number;
  readonly firstObservedAt: string;
  readonly lastObservedAt: string;
  readonly involvedLayers: readonly string[];
  readonly researchPriority: number;
}

export interface SharedResearchFindingPort {
  listFindings(): readonly SharedResearchFindingRecord[] | Promise<readonly SharedResearchFindingRecord[]>;
  getTopAttention(limit?: number): readonly SharedResearchAttentionItem[] | Promise<readonly SharedResearchAttentionItem[]>;
  saveFinding(record: SharedResearchFindingRecord): void | Promise<void>;
  clear(): void | Promise<void>;
}

export type SharedACPSignal = 'MAINTAIN' | 'THROTTLE' | 'DEGRADE_TRUST' | 'EMERGENCY_STOP';

export interface SharedACPPolicyInput {
  readonly novelty: number;
  readonly impact: SharedImpactLevel;
  readonly researchWear: number;
  readonly stability: number;
}

export const ACP_CONTRACT_STATUS = 'NOT_CONNECTED' as const;
