export declare const GEOMETRY_EPSILON = 0.000001;
export declare const GEOMETRY_POINT_COINCIDENT_THRESHOLD = 0.0001;
export declare const GEOMETRY_MIN_ABSOLUTE_TOLERANCE = 1e-12;
export interface Point2D {
    x: number;
    y: number;
}
/**
 * Checks whether a 2D point has finite numeric coordinates.
 */
export declare function isFinitePoint2D(p: Point2D | null | undefined): p is Point2D;
/**
 * Computes a scale-aware linear tolerance combining a relative factor and minimum absolute floor.
 */
export declare function getScaleAwareTolerance(scaleRef: number, relativeEps?: number, minAbsTol?: number): number;
/**
 * Tolerance for declaring two points coincident in model space.
 * Preserves 1e-4 at standard R≈100 scale while adapting smoothly to micro/macro scales.
 */
export declare function getPointCoincidenceTolerance(scaleRef?: number): number;
/**
 * Tolerance for checking whether a point lies on a circle C(center, radius).
 * Matches 1e-4 at R=100, scales down for micro circles (R=1e-6 -> 1e-12)
 * and guards float precision at macro circles (R=1e10 -> 1e-2).
 */
export declare function getCircleMembershipTolerance(radius: number): number;
/**
 * Canonical geometric predicate: does point lie on circle C(center, radius)?
 */
export declare function isPointOnCircle(point: Point2D, center: Point2D, radius: number, customTolerance?: number): boolean;
/**
 * Computes Euclidean distance between two 2D points.
 */
export declare function distance2D(p1: Point2D, p2: Point2D): number;
/**
 * Computes mid-point between two 2D points.
 */
export declare function midpoint2D(p1: Point2D, p2: Point2D): Point2D;
/**
 * Computes intersection points of two circles in 2D Euclidean space.
 * Circle 1: center c1, radius r1
 * Circle 2: center c2, radius r2
 *
 * Returns array of 0, 1, or 2 intersection points.
 * Order of 2 points is deterministic:
 * p[0] is in the positive normal direction (left of vector c1->c2),
 * p[1] is in the negative normal direction (right of vector c1->c2).
 */
export declare function intersectCircleCircle(c1: Point2D, r1: number, c2: Point2D, r2: number, epsilon?: number): Point2D[];
/**
 * Computes orthogonal distance from point P to infinite line passing through lineA and lineB.
 */
export declare function pointToLineDistance(p: Point2D, lineA: Point2D, lineB: Point2D): number;
/**
 * Computes orthogonal projection of point P onto infinite line passing through lineA and lineB.
 */
export declare function projectPointToLine(p: Point2D, lineA: Point2D, lineB: Point2D): Point2D;
/**
 * Computes intersection of infinite line through lineA and lineB with circle C(center, radius).
 * Returns:
 * - [] if no intersection (distance > radius + tol)
 * - [P] if tangent (distance close to radius)
 * - [P1, P2] if secant (distance < radius - tol)
 *
 * The order of points [P1, P2] is directed along lineA -> lineB.
 */
export declare function intersectLineCircle(lineA: Point2D, lineB: Point2D, center: Point2D, radius: number, epsilon?: number): Point2D[];
/**
 * Computes intersection of infinite line (lineA, lineB) with finite line segment [segA, segB].
 * Returns Point2D if intersection exists on segment within [0, 1] parameter range, otherwise null.
 */
export declare function intersectLineSegment(lineA: Point2D, lineB: Point2D, segA: Point2D, segB: Point2D, epsilon?: number): Point2D | null;
/**
 * Computes intersection point of two infinite 2D lines (line1A->line1B) and (line2A->line2B).
 * Returns Point2D if lines intersect, or null if parallel / collinear.
 */
export declare function intersectLineLine(line1A: Point2D, line1B: Point2D, line2A: Point2D, line2B: Point2D, epsilon?: number): Point2D | null;
export interface TransientIntersectionPoint {
    x: number;
    y: number;
    targetType: 'segment' | 'circle' | 'line';
    targetId: string;
    targetName?: string;
    isTangent?: boolean;
}
export interface ParallelPreviewGeometryTargetState {
    R?: number;
    points: Record<string, {
        x: number;
        y: number;
        name?: string;
        isBaseVertex?: boolean;
    }>;
    segments: Record<string, {
        p1Id: string;
        p2Id: string;
        isBaseChord?: boolean;
        id: string;
    }>;
    lines: Record<string, {
        p1Id: string;
        p2Id: string;
        id: string;
    }>;
    circles: Record<string, {
        centerId: string;
        radius: number;
        isBaseCircumcircle?: boolean;
        id: string;
    }>;
}
export type PreviewGeometryTargetState = ParallelPreviewGeometryTargetState;
/**
 * Pure function: computes all transient intersection points for a parallel line preview
 * passing through previewPoint with direction matching referenceLineOrSegment.
 *
 * Invariant: Does NOT mutate GeometryState, zero side effects.
 */
export declare function computeParallelPreviewIntersections(referenceLineOrSegment: {
    p1: Point2D;
    p2: Point2D;
}, previewPoint: Point2D, geometryState: ParallelPreviewGeometryTargetState, epsilon?: number): TransientIntersectionPoint[];
/**
 * Pure function: computes all transient intersection points for a perpendicular line preview
 * passing through previewPoint with direction perpendicular (90° normal) to referenceLineOrSegment.
 *
 * Invariant: Does NOT mutate GeometryState, zero side effects.
 */
export declare function computePerpendicularPreviewIntersections(referenceLineOrSegment: {
    p1: Point2D;
    p2: Point2D;
}, previewPoint: Point2D, geometryState: PreviewGeometryTargetState, epsilon?: number): TransientIntersectionPoint[];
/**
 * Pure function: computes all transient intersection points for an angle bisector line
 * passing through vertexPoint and directionPoint (e.g. auxiliary point Q).
 *
 * Invariant: Does NOT mutate GeometryState, zero side effects.
 */
export declare function computeAngleBisectorPreviewIntersections(vertexPoint: Point2D, directionPoint: Point2D, geometryState: PreviewGeometryTargetState, epsilon?: number): TransientIntersectionPoint[];
//# sourceMappingURL=geometryIntersections.d.ts.map