import { GeometrySnapshot, EngineResult } from '../types.js';
export interface InvariantCheckResult {
    readonly name: string;
    readonly passed: boolean;
    readonly actual: string;
    readonly expected: string;
    readonly details?: string;
}
/**
 * Validates canonical geometric invariants (SOL Constraints).
 */
export declare function checkGeometryInvariants(snapshot: GeometrySnapshot, engineResult?: EngineResult): InvariantCheckResult[];
//# sourceMappingURL=invariants.d.ts.map