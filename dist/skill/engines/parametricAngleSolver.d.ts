import { VertexId } from '../types.js';
export type { VertexId };
export interface TargetAngleSolveResult {
    readonly success: boolean;
    readonly nextPointsU?: {
        readonly A: number;
        readonly B: number;
        readonly C: number;
    };
    readonly targetVertex: VertexId;
    readonly targetAngleDeg: number;
    readonly calculatedAngles?: {
        readonly A: number;
        readonly B: number;
        readonly C: number;
    };
    readonly error?: string;
}
export interface TriangleAngleInputSpec {
    readonly A?: number | null;
    readonly B?: number | null;
    readonly C?: number | null;
}
export interface TriangleAngleConfigurationResult {
    readonly success: boolean;
    readonly mode: 'TWO_ANGLES' | 'THREE_ANGLES' | 'ONE_ANGLE_INCOMPLETE' | 'NO_ANGLES' | 'INVALID';
    readonly resolvedAngles?: {
        readonly A: number;
        readonly B: number;
        readonly C: number;
    };
    readonly autoCalculatedVertex?: VertexId;
    readonly nextPointsU?: {
        readonly A: number;
        readonly B: number;
        readonly C: number;
    };
    readonly error?: string;
    readonly infoMessage?: string;
}
export declare const MIN_TARGET_ANGLE_DEG = 0.5;
export declare const MAX_TARGET_ANGLE_DEG = 179;
export declare const MIN_VERTEX_SEPARATION = 0.001;
/**
 * Solves and builds an unambiguous triangle configuration from two or three target angles.
 * Core educational contract:
 * - 2 angles provided -> 3rd angle is automatically computed: 180° - A - B.
 * - 3 angles provided -> validated for sum = 180° (± 0.05°).
 * - 1 angle provided -> not applied, returns informative prompt requesting second angle.
 * - Zero angles provided -> returns prompt.
 *
 * Pure, deterministic mathematical function: 100% timestamp-free, zero DOM/React.
 */
export declare function solveTriangleConfiguration(currentPointsU: {
    readonly A: number;
    readonly B: number;
    readonly C: number;
}, spec: TriangleAngleInputSpec): TriangleAngleConfigurationResult;
/**
 * Computes counter-clockwise distance from u1 to u2 on normalized circle [0, 1).
 */
export declare function cyclicCcwDist(u1: number, u2: number): number;
/**
 * Solves for new vertex positions on circumcircle when a target interior angle is specified.
 * Pure mathematical function: zero UI, zero React, zero DOM, zero side-effects.
 */
export declare function solveTargetAngle(currentPointsU: {
    readonly A: number;
    readonly B: number;
    readonly C: number;
}, targetVertex: VertexId, targetAngleDeg: number): TargetAngleSolveResult;
//# sourceMappingURL=parametricAngleSolver.d.ts.map