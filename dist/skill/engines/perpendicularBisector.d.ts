import { FullGeometryState, GeometryCommand } from './constructionCore.js';
export type PerpendicularBisectorErrorCode = 'POINTS_COINCIDENT' | 'POINT_NOT_FOUND' | 'INVALID_PRECONDITION';
export interface PerpendicularBisectorValidationFailure {
    success: false;
    error: PerpendicularBisectorErrorCode;
    errorMessage: string;
}
export interface PerpendicularBisectorValidationSuccess {
    success: true;
    groupId: string;
    commands: GeometryCommand[];
    createdObjectIds: {
        circleAId: string;
        circleBId: string;
        intersection1Id: string;
        intersection2Id: string;
        bisectorLineId: string;
    };
}
export type PerpendicularBisectorPlan = PerpendicularBisectorValidationFailure | PerpendicularBisectorValidationSuccess;
/**
 * Plans the classical Euclidean perpendicular bisector construction:
 * 1. VALIDATE: Ensure points A and B exist and are non-coincident.
 * 2. COMPUTE: Calculate two intersection points of circles C(A, |AB|) and C(B, |BA|).
 * 3. PREPARE: Generate atomic commands with role, provenance, and dependencies.
 *
 * Does NOT mutate GeometryState. Returns pure plan.
 */
export declare function planPerpendicularBisector(state: FullGeometryState, pAId: string, pBId: string, customGroupId?: string): PerpendicularBisectorPlan;
/**
 * Executes atomic transaction:
 * VALIDATE -> COMPUTE -> PREPARE -> COMMIT
 *
 * If validation fails, GeometryState remains strictly unchanged.
 */
export declare function applyPerpendicularBisector(state: FullGeometryState, pAId: string, pBId: string): {
    nextState: FullGeometryState;
    plan: PerpendicularBisectorPlan;
};
//# sourceMappingURL=perpendicularBisector.d.ts.map