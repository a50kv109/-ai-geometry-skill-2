export declare const CONTRACTS_PACKAGE_NAME: "ai-geometry-skill/contracts";
export declare const CONTRACTS_VERSION: "1.0.0";
export declare const CONTRACTS_MAJOR: 1;
export declare const CONTRACTS_MINOR: 0;
export declare const CONTRACTS_PATCH: 0;
export declare const STAND_SUPPORTED_CONTRACTS_RANGE: "^1.0.0";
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
export declare function parseSemVer(version: string): ParsedSemVer | null;
/**
 * Deterministic SemVer compatibility check supporting exact ("1.0.0"),
 * caret ("^1.0.0"), and tilde ("~1.0.0") ranges.
 */
export declare function isContractVersionCompatible(actualVersion: string, requiredRange: string): ContractCompatibilityReport;
//# sourceMappingURL=version.d.ts.map