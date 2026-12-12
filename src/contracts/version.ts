// src/contracts/version.ts
// Contract versioning & SemVer compatibility verification for `ai-geometry-skill/contracts`.
// Pure TypeScript — zero DOM, React, Vite, Node fs, or kernel imports.

export const CONTRACTS_PACKAGE_NAME = 'ai-geometry-skill/contracts' as const;
export const CONTRACTS_VERSION = '1.0.0' as const;
export const CONTRACTS_MAJOR = 1 as const;
export const CONTRACTS_MINOR = 0 as const;
export const CONTRACTS_PATCH = 0 as const;
export const STAND_SUPPORTED_CONTRACTS_RANGE = '^1.0.0' as const;

export interface ParsedSemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

export interface ContractCompatibilityReport {
  readonly compatible: boolean;
  readonly actualVersion: string;
  readonly requiredRange: string;
  readonly reason: string;
}

export function parseSemVer(version: string): ParsedSemVer | null {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/.exec(String(version).trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

/**
 * Deterministic SemVer compatibility check supporting exact ("1.0.0"),
 * caret ("^1.0.0"), and tilde ("~1.0.0") ranges.
 */
export function isContractVersionCompatible(
  actualVersion: string,
  requiredRange: string
): ContractCompatibilityReport {
  const actual = parseSemVer(actualVersion);
  if (!actual) {
    return {
      compatible: false,
      actualVersion,
      requiredRange,
      reason: `Invalid actual contract version "${actualVersion}".`,
    };
  }

  const trimmed = String(requiredRange).trim();
  const isCaret = trimmed.startsWith('^');
  const isTilde = trimmed.startsWith('~');
  const rawMin = isCaret || isTilde ? trimmed.slice(1) : trimmed;
  const min = parseSemVer(rawMin);

  if (!min) {
    return {
      compatible: false,
      actualVersion,
      requiredRange,
      reason: `Invalid required contract range "${requiredRange}".`,
    };
  }

  const cmp = (a: ParsedSemVer, b: ParsedSemVer): number => {
    if (a.major !== b.major) return a.major - b.major;
    if (a.minor !== b.minor) return a.minor - b.minor;
    return a.patch - b.patch;
  };

  if (cmp(actual, min) < 0) {
    return {
      compatible: false,
      actualVersion,
      requiredRange,
      reason: `Contract version ${actualVersion} is below minimum ${rawMin}.`,
    };
  }

  if (isCaret) {
    const upperCompatible =
      min.major === 0
        ? actual.major === 0 && actual.minor === min.minor
        : actual.major === min.major;
    if (!upperCompatible) {
      return {
        compatible: false,
        actualVersion,
        requiredRange,
        reason: `Contract major mismatch: ${actualVersion} does not satisfy ${requiredRange}.`,
      };
    }
  } else if (isTilde) {
    if (actual.major !== min.major || actual.minor !== min.minor) {
      return {
        compatible: false,
        actualVersion,
        requiredRange,
        reason: `Contract minor mismatch: ${actualVersion} does not satisfy ${requiredRange}.`,
      };
    }
  } else if (cmp(actual, min) !== 0) {
    return {
      compatible: false,
      actualVersion,
      requiredRange,
      reason: `Contract version ${actualVersion} does not exactly match ${requiredRange}.`,
    };
  }

  return {
    compatible: true,
    actualVersion,
    requiredRange,
    reason: `Contract version ${actualVersion} satisfies ${requiredRange}.`,
  };
}
