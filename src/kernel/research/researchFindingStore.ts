// src/kernel/research/researchFindingStore.ts
// Phase 3A — Resilient JSONL Persistent Store for Research Findings

import { ResearchFinding } from './researchFinding';
import {
  isNodeFsAvailable,
  readFindingsJsonl,
  writeFindingsJsonlAtomic,
} from './researchFindingPersistence';

export class ResearchFindingStore {
  private filepath: string = 'research_findings.jsonl';
  private findings: Map<string, ResearchFinding> = new Map();
  private isFsAvailable: boolean = false;

  // Track skipped/corrupted records count for reporting and isolation checks
  public corruptedRecordsCount: number = 0;
  public lastError: string | null = null;

  constructor(filepath?: string) {
    if (filepath) {
      this.filepath = filepath;
    }
    this.isFsAvailable = isNodeFsAvailable();
  }

  public addFinding(finding: ResearchFinding): void {
    this.findings.set(finding.findingId, finding);
  }

  public getFinding(id: string): ResearchFinding | undefined {
    return this.findings.get(id);
  }

  public findBySnapshot(snapshot: string, version: string): ResearchFinding | undefined {
    for (const finding of this.findings.values()) {
      if (finding.fingerprintSnapshot === snapshot && finding.fingerprintVersion === version) {
        return finding;
      }
    }
    return undefined;
  }

  public listFindings(): ResearchFinding[] {
    return Array.from(this.findings.values());
  }

  public clearInMemory(): void {
    this.findings.clear();
    this.corruptedRecordsCount = 0;
    this.lastError = null;
  }

  /**
   * Persists all currently held findings into the JSONL file.
   * Leverages atomic replacement logic if filesystem is available.
   */
  public async save(): Promise<void> {
    if (typeof (globalThis as { window?: unknown }).window !== 'undefined' || !this.isFsAvailable) {
      // Fallback for browser client context to prevent failures
      return;
    }

    try {
      const lines: string[] = [];
      for (const finding of this.findings.values()) {
        lines.push(JSON.stringify(finding));
      }
      const data = lines.join('\n') + '\n';

      // Atomic replace strategy using temporary file
      await writeFindingsJsonlAtomic(this.filepath, data);
    } catch (err: any) {
      this.lastError = err.message || String(err);
      throw new Error(`PERSISTENCE_FAILURE: Could not write findings store: ${err.message}`);
    }
  }

  /**
   * Loads findings from JSONL file with robust, corrupted-record tolerant parsing.
   */
  public async load(): Promise<void> {
    if (typeof (globalThis as { window?: unknown }).window !== 'undefined' || !this.isFsAvailable) {
      return;
    }

    try {
      const content = await readFindingsJsonl(this.filepath);
      if (content === null) {
        return;
      }

      const lines = content.split('\n');

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        try {
          const finding: ResearchFinding = JSON.parse(trimmed);
          if (finding && finding.findingId && finding.schemaVersion) {
            this.findings.set(finding.findingId, finding);
          } else {
            this.corruptedRecordsCount++;
          }
        } catch (parseErr) {
          // Robust parser: skip corrupted or partially written lines
          this.corruptedRecordsCount++;
        }
      }
    } catch (err: any) {
      this.lastError = err.message || String(err);
      throw new Error(`RELOAD_FAILURE: Could not load findings store: ${err.message}`);
    }
  }
}
