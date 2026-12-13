import { FullGeometryState, GeometryCommand } from './constructionCore.js';
import { Point2D } from './geometryIntersections.js';
export type PerpendicularErrorCode = 'OBJECT_NOT_FOUND' | 'POINT_NOT_FOUND' | 'DEGENERATE_LINE' | 'PRECONDITION_FAILED';
export interface PerpendicularValidationFailure {
    success: false;
    error: PerpendicularErrorCode;
    errorMessage: string;
}
export interface PerpendicularValidationSuccess {
    success: true;
    groupId: string;
    isPointOnLine: boolean;
    commands: GeometryCommand[];
    createdObjectIds: {
        pointPId?: string;
        circle0Id: string;
        pointP1Id: string;
        pointP2Id: string;
        circle1Id: string;
        circle2Id: string;
        pointQId: string;
        perpendicularLineId: string;
        intersectionPointIds?: string[];
    };
}
export type PerpendicularLinePlan = PerpendicularValidationFailure | PerpendicularValidationSuccess;
/**
 * Plans the classical Euclidean perpendicular from point P to line/segment L.
 *
 * Case A (P outside L):
 * 1. Let d = dist(P, L) > 0.
 * 2. Constructive radius R = d * sqrt(2) (deterministic, scale-invariant, no magic pixels).
 * 3. C0 = Circle(P, R). Intersects L at P1, P2 with chord length 2d.
 * 4. C1 = Circle(P1, R), C2 = Circle(P2, R). They pass through P.
 * 5. Intersect C1 and C2 -> { P, Q }. Choose Q != P.
 * 6. Line(P, Q) is the perpendicular.
 *
 * Case B (P on L):
 * 1. Let L_scale = dist(A, B) > 0. Radius r0 = L_scale / 2.
 * 2. C0 = Circle(P, r0). Intersects L at P1, P2 on opposite sides of P.
 * 3. C1 = Circle(P1, R), C2 = Circle(P2, R) where R = 2 * r0 = L_scale.
 * 4. Intersect C1 and C2 -> { Q1, Q2 } on opposite sides of L.
 * 5. Deterministically pick Q with positive cross-product relative to vector AB (canonical orientation).
 * 6. Line(P, Q) is the perpendicular.
 *
 * Pure function: does NOT mutate state.
 */
export declare function planPerpendicularLine(state: FullGeometryState, targetLineOrSegmentId: string, pointPInput: string | Point2D | {
    x: number;
    y: number;
    id?: string;
    name?: string;
}, customGroupId?: string): PerpendicularLinePlan;
/**
 * Executes atomic transaction for Perpendicular Through Point:
 * VALIDATE -> COMPUTE -> PREPARE -> COMMIT
 *
 * If validation fails, GeometryState remains strictly untouched.
 */
export declare function applyPerpendicularLine(state: FullGeometryState, targetLineOrSegmentId: string, pointPInput: string | Point2D | {
    x: number;
    y: number;
    id?: string;
    name?: string;
}, customGroupId?: string): {
    nextState: FullGeometryState;
    plan: PerpendicularLinePlan;
};
//# sourceMappingURL=perpendicularLine.d.ts.map