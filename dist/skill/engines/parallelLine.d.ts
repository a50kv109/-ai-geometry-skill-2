import { FullGeometryState, GeometryCommand } from './constructionCore.js';
import { Point2D } from './geometryIntersections.js';
export type ParallelLineErrorCode = 'OBJECT_NOT_FOUND' | 'LINE_NOT_FOUND' | 'POINT_NOT_FOUND' | 'DEGENERATE_LINE' | 'POINT_ON_LINE' | 'PRECONDITION_FAILED';
export interface ParallelValidationFailure {
    success: false;
    error: ParallelLineErrorCode;
    errorMessage: string;
}
export interface ParallelValidationSuccess {
    success: true;
    groupId: string;
    commands: GeometryCommand[];
    createdObjectIds: {
        pointPId?: string;
        circle1Id: string;
        pointA1Id: string;
        circlePId: string;
        circleA1Id: string;
        pointQId: string;
        parallelLineId: string;
        intersectionPointIds?: string[];
    };
}
export type ParallelLinePlan = ParallelValidationFailure | ParallelValidationSuccess;
/**
 * Plans the classical Euclidean parallel line construction using the Rhombus Method:
 *
 * 1. Let L be defined by anchor points A = L.p1, B = L.p2.
 * 2. Radius R = |PA|. Since P not in L, R >= dist(P, L) > TOLERANCE.
 * 3. C1 = Circle(A, R).
 * 4. Intersect C1 with line L. Filter intersection point A1 satisfying (A1 - A) . (B - A) > 0.
 * 5. CP = Circle(P, R), CA1 = Circle(A1, R).
 * 6. Intersect CP and CA1. Filter out anchor point A to obtain intersection point Q.
 * 7. Quadrilateral AA1QP is a rhombus with 4 equal sides of length R.
 *    Therefore, line PQ is parallel to line AA1 (which is line L).
 * 8. Primary result: Line(P, Q).
 *
 * Pure function: does NOT mutate state.
 */
export declare function planParallelLine(state: FullGeometryState, targetLineOrSegmentId: string, pointPInput: string | Point2D | {
    x: number;
    y: number;
    id?: string;
    name?: string;
}, customGroupId?: string): ParallelLinePlan;
/**
 * Executes atomic transaction for Parallel Line Through Point:
 * VALIDATE -> COMPUTE -> PREPARE -> COMMIT
 *
 * If validation fails (including degenerate line, missing entity, or point on line),
 * GeometryState remains strictly untouched.
 */
export declare function applyParallelLine(state: FullGeometryState, targetLineOrSegmentId: string, pointPInput: string | Point2D | {
    x: number;
    y: number;
    id?: string;
    name?: string;
}, customGroupId?: string): {
    nextState: FullGeometryState;
    plan: ParallelLinePlan;
};
//# sourceMappingURL=parallelLine.d.ts.map