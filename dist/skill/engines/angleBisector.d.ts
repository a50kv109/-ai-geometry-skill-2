import { FullGeometryState, GeometryCommand } from './constructionCore.js';
export type AngleBisectorErrorCode = 'POINT_NOT_FOUND' | 'COINCIDENT_VERTEX' | 'DEGENERATE_ANGLE' | 'PRECONDITION_FAILED';
export interface AngleBisectorValidationFailure {
    success: false;
    error: AngleBisectorErrorCode;
    errorMessage: string;
}
export interface AngleBisectorValidationSuccess {
    success: true;
    groupId: string;
    commands: GeometryCommand[];
    createdObjectIds: {
        circle0Id: string;
        pointP1Id: string;
        pointP2Id: string;
        circle1Id: string;
        circle2Id: string;
        pointQId: string;
        bisectorLineId: string;
        intersectionPointIds?: string[];
    };
}
export type AngleBisectorPlan = AngleBisectorValidationFailure | AngleBisectorValidationSuccess;
/**
 * Plans the classical Euclidean angle bisector construction for angle AVB (vertex V):
 * 1. VALIDATE: Points exist, A != V, B != V, angle != 0 deg and != 180 deg (non-collinear).
 * 2. COMPUTE:
 *    R = min(|VA|, |VB|)
 *    C0 = Circle(V, R)
 *    P1 on ray VA at dist R
 *    P2 on ray VB at dist R
 *    C1 = Circle(P1, R), C2 = Circle(P2, R)
 *    Intersection of C1 and C2 gives V and Q. Q is chosen as the point != V.
 * 3. PREPARE: Atomic commands with auxiliary and primary roles, provenance, parentIds.
 *
 * Pure function: does NOT mutate state.
 */
export declare function planAngleBisector(state: FullGeometryState, pAId: string, pVId: string, pBId: string, customGroupId?: string): AngleBisectorPlan;
/**
 * Executes atomic transaction for Angle Bisector:
 * VALIDATE -> COMPUTE -> PREPARE -> COMMIT
 *
 * If validation fails, GeometryState remains strictly untouched.
 */
export declare function applyAngleBisector(state: FullGeometryState, pAId: string, pVId: string, pBId: string): {
    nextState: FullGeometryState;
    plan: AngleBisectorPlan;
};
export interface AngleBisectorTargetDescriptor {
    targetId: string;
    vertexPointId: string;
    arm1PointId: string;
    arm2PointId: string;
    vertexName: string;
    arm1Name: string;
    arm2Name: string;
    angleDeg: number;
    label: string;
}
/**
 * Discovers all valid angle vertices in the current GeometryState for which
 * the classical Euclidean Angle Bisector construction satisfies all preconditions.
 *
 * "One Geometry, Many Clients":
 * - Pure transient function.
 * - Directly evaluates existing planAngleBisector preconditions.
 * - Does NOT mutate GeometryState.
 */
export declare function getValidAngleBisectorTargets(state: FullGeometryState): AngleBisectorTargetDescriptor[];
//# sourceMappingURL=angleBisector.d.ts.map