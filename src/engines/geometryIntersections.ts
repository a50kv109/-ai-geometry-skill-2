// src/engines/geometryIntersections.ts
// Pure analytical 2D geometry functions (Euclidean geometry)
// Complies with "One Geometry, Many Clients" invariant. Pure functions, no state, no side effects.

// Centralized geometry tolerance policy
export const GEOMETRY_EPSILON = 1e-6;
export const GEOMETRY_POINT_COINCIDENT_THRESHOLD = 1e-4;
export const GEOMETRY_MIN_ABSOLUTE_TOLERANCE = 1e-12;

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Checks whether a 2D point has finite numeric coordinates.
 */
export function isFinitePoint2D(p: Point2D | null | undefined): p is Point2D {
  return Boolean(p && Number.isFinite(p.x) && Number.isFinite(p.y));
}

/**
 * Computes a scale-aware linear tolerance combining a relative factor and minimum absolute floor.
 */
export function getScaleAwareTolerance(
  scaleRef: number,
  relativeEps: number = GEOMETRY_EPSILON,
  minAbsTol: number = GEOMETRY_MIN_ABSOLUTE_TOLERANCE
): number {
  if (!Number.isFinite(scaleRef) || scaleRef <= 0) {
    return minAbsTol;
  }
  return Math.max(minAbsTol, Math.abs(scaleRef) * relativeEps);
}

/**
 * Tolerance for declaring two points coincident in model space.
 * Preserves 1e-4 at standard R≈100 scale while adapting smoothly to micro/macro scales.
 */
export function getPointCoincidenceTolerance(scaleRef: number = 100): number {
  if (!Number.isFinite(scaleRef) || scaleRef <= 0) {
    return GEOMETRY_MIN_ABSOLUTE_TOLERANCE;
  }
  const absScale = Math.abs(scaleRef);
  return Math.max(
    GEOMETRY_MIN_ABSOLUTE_TOLERANCE,
    Math.min(GEOMETRY_POINT_COINCIDENT_THRESHOLD, absScale * GEOMETRY_EPSILON),
    absScale * 1e-12
  );
}

/**
 * Tolerance for checking whether a point lies on a circle C(center, radius).
 * Matches 1e-4 at R=100, scales down for micro circles (R=1e-6 -> 1e-12)
 * and guards float precision at macro circles (R=1e10 -> 1e-2).
 */
export function getCircleMembershipTolerance(radius: number): number {
  if (!Number.isFinite(radius) || radius <= 0) {
    return GEOMETRY_MIN_ABSOLUTE_TOLERANCE;
  }
  const absR = Math.abs(radius);
  return Math.max(
    GEOMETRY_MIN_ABSOLUTE_TOLERANCE,
    Math.min(GEOMETRY_POINT_COINCIDENT_THRESHOLD, absR * GEOMETRY_EPSILON),
    absR * 1e-12
  );
}

/**
 * Canonical geometric predicate: does point lie on circle C(center, radius)?
 */
export function isPointOnCircle(
  point: Point2D,
  center: Point2D,
  radius: number,
  customTolerance?: number
): boolean {
  if (!isFinitePoint2D(point) || !isFinitePoint2D(center)) {
    return false;
  }
  if (!Number.isFinite(radius) || radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return false;
  }
  const tol =
    customTolerance !== undefined && Number.isFinite(customTolerance) && customTolerance >= 0
      ? customTolerance
      : getCircleMembershipTolerance(radius);
  const dist = Math.hypot(point.x - center.x, point.y - center.y);
  return Number.isFinite(dist) && Math.abs(dist - radius) <= tol;
}

/**
 * Computes Euclidean distance between two 2D points.
 */
export function distance2D(p1: Point2D, p2: Point2D): number {
  return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}

/**
 * Computes mid-point between two 2D points.
 */
export function midpoint2D(p1: Point2D, p2: Point2D): Point2D {
  return {
    x: (p1.x + p2.x) / 2,
    y: (p1.y + p2.y) / 2,
  };
}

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
export function intersectCircleCircle(
  c1: Point2D,
  r1: number,
  c2: Point2D,
  r2: number,
  epsilon?: number
): Point2D[] {
  if (!isFinitePoint2D(c1) || !isFinitePoint2D(c2)) {
    return [];
  }
  if (
    !Number.isFinite(r1) ||
    !Number.isFinite(r2) ||
    r1 <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE ||
    r2 <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE
  ) {
    return [];
  }

  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);

  const scaleRef = Math.max(r1, r2, d);
  const eps =
    epsilon !== undefined && Number.isFinite(epsilon)
      ? Math.max(GEOMETRY_MIN_ABSOLUTE_TOLERANCE, Math.min(epsilon, scaleRef * 1e-6), scaleRef * 1e-12)
      : getScaleAwareTolerance(scaleRef, 1e-8, GEOMETRY_MIN_ABSOLUTE_TOLERANCE);

  // Concentric circles or degenerate center distance
  if (!Number.isFinite(d) || d <= eps) {
    return [];
  }

  // Circles are too far apart (no intersection)
  if (d > r1 + r2 + eps) {
    return [];
  }

  // One circle is completely contained within the other without touching
  if (d < Math.abs(r1 - r2) - eps) {
    return [];
  }

  // Normalize lengths by scaleRef to prevent overflow/underflow at extreme scales
  const nr1 = r1 / scaleRef;
  const nr2 = r2 / scaleRef;
  const nd = d / scaleRef;

  // Distance from c1 to the chord connecting intersection points (normalized)
  const na = (nr1 * nr1 - nr2 * nr2 + nd * nd) / (2 * nd);
  const nh2 = nr1 * nr1 - na * na;
  const nEps = eps / scaleRef;

  if (nh2 < -Math.max(nEps, nEps * nr1 * 4)) {
    return [];
  }

  const h = (nh2 <= 0 ? 0 : Math.sqrt(nh2)) * scaleRef;
  const a = na * scaleRef;

  // Base point on center-line
  const ux = dx / d;
  const uy = dy / d;
  const p0x = c1.x + a * ux;
  const p0y = c1.y + a * uy;

  // Single tangent point
  if (h <= eps) {
    return [{ x: p0x, y: p0y }];
  }

  // Unit normal vector perpendicular to c1->c2 (rotated 90 degrees CCW: (-dy/d, dx/d))
  const rx = -uy;
  const ry = ux;

  return [
    {
      x: p0x + h * rx,
      y: p0y + h * ry,
    },
    {
      x: p0x - h * rx,
      y: p0y - h * ry,
    },
  ];
}

/**
 * Computes orthogonal distance from point P to infinite line passing through lineA and lineB.
 */
export function pointToLineDistance(p: Point2D, lineA: Point2D, lineB: Point2D): number {
  if (!isFinitePoint2D(p) || !isFinitePoint2D(lineA) || !isFinitePoint2D(lineB)) {
    return 0;
  }
  const dx = lineB.x - lineA.x;
  const dy = lineB.y - lineA.y;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return distance2D(p, lineA);
  }
  const ux = dx / len;
  const uy = dy / len;
  return Math.abs(ux * (lineA.y - p.y) - (lineA.x - p.x) * uy);
}

/**
 * Computes orthogonal projection of point P onto infinite line passing through lineA and lineB.
 */
export function projectPointToLine(p: Point2D, lineA: Point2D, lineB: Point2D): Point2D {
  if (!isFinitePoint2D(p) || !isFinitePoint2D(lineA) || !isFinitePoint2D(lineB)) {
    return { x: lineA?.x ?? 0, y: lineA?.y ?? 0 };
  }
  const dx = lineB.x - lineA.x;
  const dy = lineB.y - lineA.y;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return { x: lineA.x, y: lineA.y };
  }
  const ux = dx / len;
  const uy = dy / len;
  const projLen = (p.x - lineA.x) * ux + (p.y - lineA.y) * uy;
  return {
    x: lineA.x + projLen * ux,
    y: lineA.y + projLen * uy,
  };
}

/**
 * Computes intersection of infinite line through lineA and lineB with circle C(center, radius).
 * Returns:
 * - [] if no intersection (distance > radius + tol)
 * - [P] if tangent (distance close to radius)
 * - [P1, P2] if secant (distance < radius - tol)
 *
 * The order of points [P1, P2] is directed along lineA -> lineB.
 */
export function intersectLineCircle(
  lineA: Point2D,
  lineB: Point2D,
  center: Point2D,
  radius: number,
  epsilon?: number
): Point2D[] {
  if (!isFinitePoint2D(lineA) || !isFinitePoint2D(lineB) || !isFinitePoint2D(center)) {
    return [];
  }
  if (!Number.isFinite(radius) || radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return [];
  }

  const dx = lineB.x - lineA.x;
  const dy = lineB.y - lineA.y;
  const lineLen = Math.hypot(dx, dy);

  if (!Number.isFinite(lineLen) || lineLen <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return [];
  }

  const tol =
    epsilon !== undefined && Number.isFinite(epsilon)
      ? Math.max(GEOMETRY_MIN_ABSOLUTE_TOLERANCE, Math.min(epsilon, radius * 1e-6), radius * 1e-12)
      : getScaleAwareTolerance(radius, 1e-8, GEOMETRY_MIN_ABSOLUTE_TOLERANCE);

  // Orthogonal projection of circle center onto line
  const H = projectPointToLine(center, lineA, lineB);
  const dist = distance2D(center, H);

  // Line does not intersect circle
  if (dist > radius + tol) {
    return [];
  }

  // Tangent line
  if (Math.abs(dist - radius) <= tol) {
    return [H];
  }

  // Secant line: compute half-chord length safely without overflow/cancellation
  const diff = Math.max(0, radius - dist);
  const halfChord = Math.sqrt(diff * (radius + dist));
  const ux = dx / lineLen;
  const uy = dy / lineLen;

  return [
    {
      x: H.x - ux * halfChord,
      y: H.y - uy * halfChord,
    },
    {
      x: H.x + ux * halfChord,
      y: H.y + uy * halfChord,
    },
  ];
}

/**
 * Computes intersection of infinite line (lineA, lineB) with finite line segment [segA, segB].
 * Returns Point2D if intersection exists on segment within [0, 1] parameter range, otherwise null.
 */
export function intersectLineSegment(
  lineA: Point2D,
  lineB: Point2D,
  segA: Point2D,
  segB: Point2D,
  epsilon: number = GEOMETRY_EPSILON
): Point2D | null {
  if (
    !isFinitePoint2D(lineA) ||
    !isFinitePoint2D(lineB) ||
    !isFinitePoint2D(segA) ||
    !isFinitePoint2D(segB)
  ) {
    return null;
  }

  const dxLine = lineB.x - lineA.x;
  const dyLine = lineB.y - lineA.y;
  const dxSeg = segB.x - segA.x;
  const dySeg = segB.y - segA.y;

  const lenLine = Math.hypot(dxLine, dyLine);
  const lenSeg = Math.hypot(dxSeg, dySeg);
  if (
    !Number.isFinite(lenLine) ||
    !Number.isFinite(lenSeg) ||
    lenLine <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE ||
    lenSeg <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE
  ) {
    return null;
  }

  const uxLine = dxLine / lenLine;
  const uyLine = dyLine / lenLine;
  const uxSeg = dxSeg / lenSeg;
  const uySeg = dySeg / lenSeg;

  // Normalized cross product |sin(theta)|
  const normDenom = uxLine * uySeg - uyLine * uxSeg;
  const angleEps = Number.isFinite(epsilon) ? Math.max(GEOMETRY_MIN_ABSOLUTE_TOLERANCE, epsilon) : GEOMETRY_EPSILON;
  if (Math.abs(normDenom) < angleEps) {
    // Line and segment are parallel or collinear
    return null;
  }

  const dxP = segA.x - lineA.x;
  const dyP = segA.y - lineA.y;

  // Parameter s along segment length in distance units, normalized to t in [0, 1]
  const t = ((uxLine * dyP - uyLine * dxP) / -normDenom) / lenSeg;

  if (!Number.isFinite(t) || t < -angleEps || t > 1 + angleEps) {
    return null;
  }

  const tClamped = Math.max(0, Math.min(1, t));
  return {
    x: segA.x + tClamped * dxSeg,
    y: segA.y + tClamped * dySeg,
  };
}

/**
 * Computes intersection point of two infinite 2D lines (line1A->line1B) and (line2A->line2B).
 * Returns Point2D if lines intersect, or null if parallel / collinear.
 */
export function intersectLineLine(
  line1A: Point2D,
  line1B: Point2D,
  line2A: Point2D,
  line2B: Point2D,
  epsilon: number = GEOMETRY_EPSILON
): Point2D | null {
  if (
    !isFinitePoint2D(line1A) ||
    !isFinitePoint2D(line1B) ||
    !isFinitePoint2D(line2A) ||
    !isFinitePoint2D(line2B)
  ) {
    return null;
  }

  const dx1 = line1B.x - line1A.x;
  const dy1 = line1B.y - line1A.y;
  const dx2 = line2B.x - line2A.x;
  const dy2 = line2B.y - line2A.y;

  const len1 = Math.hypot(dx1, dy1);
  const len2 = Math.hypot(dx2, dy2);
  if (
    !Number.isFinite(len1) ||
    !Number.isFinite(len2) ||
    len1 <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE ||
    len2 <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE
  ) {
    return null;
  }

  const ux1 = dx1 / len1;
  const uy1 = dy1 / len1;
  const ux2 = dx2 / len2;
  const uy2 = dy2 / len2;

  const normDenom = ux1 * uy2 - uy1 * ux2;
  const angleEps = Number.isFinite(epsilon) ? Math.max(GEOMETRY_MIN_ABSOLUTE_TOLERANCE, epsilon) : GEOMETRY_EPSILON;
  if (Math.abs(normDenom) < angleEps) {
    return null;
  }

  const dxP = line2A.x - line1A.x;
  const dyP = line2A.y - line1A.y;

  const s = (ux1 * dyP - uy1 * dxP) / -normDenom;
  if (!Number.isFinite(s)) {
    return null;
  }

  return {
    x: line2A.x + s * ux2,
    y: line2A.y + s * uy2,
  };
}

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
  points: Record<string, { x: number; y: number; name?: string; isBaseVertex?: boolean }>;
  segments: Record<string, { p1Id: string; p2Id: string; isBaseChord?: boolean; id: string }>;
  lines: Record<string, { p1Id: string; p2Id: string; id: string }>;
  circles: Record<string, { centerId: string; radius: number; isBaseCircumcircle?: boolean; id: string }>;
}

export type PreviewGeometryTargetState = ParallelPreviewGeometryTargetState;

/**
 * Pure function: computes all transient intersection points for a parallel line preview
 * passing through previewPoint with direction matching referenceLineOrSegment.
 *
 * Invariant: Does NOT mutate GeometryState, zero side effects.
 */
export function computeParallelPreviewIntersections(
  referenceLineOrSegment: { p1: Point2D; p2: Point2D },
  previewPoint: Point2D,
  geometryState: ParallelPreviewGeometryTargetState,
  epsilon: number = GEOMETRY_EPSILON
): TransientIntersectionPoint[] {
  const dirX = referenceLineOrSegment.p2.x - referenceLineOrSegment.p1.x;
  const dirY = referenceLineOrSegment.p2.y - referenceLineOrSegment.p1.y;
  const len = Math.hypot(dirX, dirY);

  if (!Number.isFinite(len) || len <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return [];
  }

  const lineP1 = previewPoint;
  const lineP2 = { x: previewPoint.x + dirX, y: previewPoint.y + dirY };

  const results: TransientIntersectionPoint[] = [];
  const coincidenceThreshold = getPointCoincidenceTolerance(geometryState.R ?? 100);

  const isCoincidentWithExisting = (pt: Point2D): boolean => {
    return results.some((existing) => distance2D(existing, pt) < coincidenceThreshold);
  };

  // 1. Intersect with segments (triangle sides and auxiliary segments)
  for (const seg of Object.values(geometryState.segments)) {
    const pt1 = geometryState.points[seg.p1Id];
    const pt2 = geometryState.points[seg.p2Id];
    if (!pt1 || !pt2) continue;

    const intPt = intersectLineSegment(lineP1, lineP2, pt1, pt2, epsilon);
    if (intPt && !isCoincidentWithExisting(intPt)) {
      const segName = seg.isBaseChord
        ? `Сторона ${pt1.name || seg.p1Id}${pt2.name || seg.p2Id}`
        : `Отрезок [${pt1.name || seg.p1Id}${pt2.name || seg.p2Id}]`;
      results.push({
        x: intPt.x,
        y: intPt.y,
        targetType: 'segment',
        targetId: seg.id,
        targetName: segName,
      });
    }
  }

  // 2. Intersect with circles (circumcircle and auxiliary circles)
  for (const circ of Object.values(geometryState.circles)) {
    const center = geometryState.points[circ.centerId];
    if (!center || !Number.isFinite(circ.radius) || circ.radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) continue;

    const circIntersections = intersectLineCircle(lineP1, lineP2, center, circ.radius, epsilon);
    for (const cPt of circIntersections) {
      if (!isCoincidentWithExisting(cPt)) {
        const circName = circ.isBaseCircumcircle
          ? 'Окружность Γ'
          : `Окружность (R=${circ.radius.toFixed(1)})`;
        results.push({
          x: cPt.x,
          y: cPt.y,
          targetType: 'circle',
          targetId: circ.id,
          targetName: circName,
          isTangent: circIntersections.length === 1,
        });
      }
    }
  }

  // 3. Intersect with lines (other lines in scene, within bounded view range)
  const maxBound = (geometryState.R || 100) * 4;
  for (const line of Object.values(geometryState.lines)) {
    const pt1 = geometryState.points[line.p1Id];
    const pt2 = geometryState.points[line.p2Id];
    if (!pt1 || !pt2) continue;

    const lineInt = intersectLineLine(lineP1, lineP2, pt1, pt2, epsilon);
    if (lineInt && Math.hypot(lineInt.x, lineInt.y) <= maxBound) {
      if (!isCoincidentWithExisting(lineInt)) {
        results.push({
          x: lineInt.x,
          y: lineInt.y,
          targetType: 'line',
          targetId: line.id,
          targetName: `Прямая (${pt1.name || line.p1Id}${pt2.name || line.p2Id})`,
        });
      }
    }
  }

  return results;
}

/**
 * Pure function: computes all transient intersection points for a perpendicular line preview
 * passing through previewPoint with direction perpendicular (90° normal) to referenceLineOrSegment.
 *
 * Invariant: Does NOT mutate GeometryState, zero side effects.
 */
export function computePerpendicularPreviewIntersections(
  referenceLineOrSegment: { p1: Point2D; p2: Point2D },
  previewPoint: Point2D,
  geometryState: PreviewGeometryTargetState,
  epsilon: number = GEOMETRY_EPSILON
): TransientIntersectionPoint[] {
  const refDx = referenceLineOrSegment.p2.x - referenceLineOrSegment.p1.x;
  const refDy = referenceLineOrSegment.p2.y - referenceLineOrSegment.p1.y;
  const len = Math.hypot(refDx, refDy);

  if (!Number.isFinite(len) || len <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return [];
  }

  // Normal vector: (-refDy, refDx)
  const dirX = -refDy;
  const dirY = refDx;

  const lineP1 = previewPoint;
  const lineP2 = { x: previewPoint.x + dirX, y: previewPoint.y + dirY };

  const results: TransientIntersectionPoint[] = [];
  const coincidenceThreshold = getPointCoincidenceTolerance(geometryState.R ?? 100);

  const isCoincidentWithExisting = (pt: Point2D): boolean => {
    return results.some((existing) => distance2D(existing, pt) < coincidenceThreshold);
  };

  // 1. Intersect with segments (triangle sides and auxiliary segments)
  for (const seg of Object.values(geometryState.segments)) {
    const pt1 = geometryState.points[seg.p1Id];
    const pt2 = geometryState.points[seg.p2Id];
    if (!pt1 || !pt2) continue;

    const intPt = intersectLineSegment(lineP1, lineP2, pt1, pt2, epsilon);
    if (intPt && !isCoincidentWithExisting(intPt)) {
      const segName = seg.isBaseChord
        ? `Сторона ${pt1.name || seg.p1Id}${pt2.name || seg.p2Id}`
        : `Отрезок [${pt1.name || seg.p1Id}${pt2.name || seg.p2Id}]`;
      results.push({
        x: intPt.x,
        y: intPt.y,
        targetType: 'segment',
        targetId: seg.id,
        targetName: segName,
      });
    }
  }

  // 2. Intersect with circles (circumcircle and auxiliary circles)
  for (const circ of Object.values(geometryState.circles)) {
    const center = geometryState.points[circ.centerId];
    if (!center || !Number.isFinite(circ.radius) || circ.radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) continue;

    const circIntersections = intersectLineCircle(lineP1, lineP2, center, circ.radius, epsilon);
    for (const cPt of circIntersections) {
      if (!isCoincidentWithExisting(cPt)) {
        const circName = circ.isBaseCircumcircle
          ? 'Окружность Γ'
          : `Окружность (R=${circ.radius.toFixed(1)})`;
        results.push({
          x: cPt.x,
          y: cPt.y,
          targetType: 'circle',
          targetId: circ.id,
          targetName: circName,
          isTangent: circIntersections.length === 1,
        });
      }
    }
  }

  // 3. Intersect with lines (other lines in scene, within bounded view range)
  const maxBound = (geometryState.R || 100) * 4;
  for (const line of Object.values(geometryState.lines)) {
    const pt1 = geometryState.points[line.p1Id];
    const pt2 = geometryState.points[line.p2Id];
    if (!pt1 || !pt2) continue;

    const lineInt = intersectLineLine(lineP1, lineP2, pt1, pt2, epsilon);
    if (lineInt && Math.hypot(lineInt.x, lineInt.y) <= maxBound) {
      if (!isCoincidentWithExisting(lineInt)) {
        results.push({
          x: lineInt.x,
          y: lineInt.y,
          targetType: 'line',
          targetId: line.id,
          targetName: `Прямая (${pt1.name || line.p1Id}${pt2.name || line.p2Id})`,
        });
      }
    }
  }

  return results;
}

/**
 * Pure function: computes all transient intersection points for an angle bisector line
 * passing through vertexPoint and directionPoint (e.g. auxiliary point Q).
 *
 * Invariant: Does NOT mutate GeometryState, zero side effects.
 */
export function computeAngleBisectorPreviewIntersections(
  vertexPoint: Point2D,
  directionPoint: Point2D,
  geometryState: PreviewGeometryTargetState,
  epsilon: number = GEOMETRY_EPSILON
): TransientIntersectionPoint[] {
  const dx = directionPoint.x - vertexPoint.x;
  const dy = directionPoint.y - vertexPoint.y;
  const len = Math.hypot(dx, dy);

  if (!Number.isFinite(len) || len <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return [];
  }

  const lineP1 = vertexPoint;
  const lineP2 = directionPoint;

  const results: TransientIntersectionPoint[] = [];
  const coincidenceThreshold = getPointCoincidenceTolerance(geometryState.R ?? 100);

  const isCoincidentWithExisting = (pt: Point2D): boolean => {
    return results.some((existing) => distance2D(existing, pt) < coincidenceThreshold);
  };

  // 1. Intersect with segments (triangle sides and auxiliary segments)
  for (const seg of Object.values(geometryState.segments)) {
    const pt1 = geometryState.points[seg.p1Id];
    const pt2 = geometryState.points[seg.p2Id];
    if (!pt1 || !pt2) continue;

    const intPt = intersectLineSegment(lineP1, lineP2, pt1, pt2, epsilon);
    if (intPt && !isCoincidentWithExisting(intPt)) {
      const segName = seg.isBaseChord
        ? `Сторона ${pt1.name || seg.p1Id}${pt2.name || seg.p2Id}`
        : `Отрезок [${pt1.name || seg.p1Id}${pt2.name || seg.p2Id}]`;
      results.push({
        x: intPt.x,
        y: intPt.y,
        targetType: 'segment',
        targetId: seg.id,
        targetName: segName,
      });
    }
  }

  // 2. Intersect with circles (circumcircle and auxiliary circles)
  for (const circ of Object.values(geometryState.circles)) {
    const center = geometryState.points[circ.centerId];
    if (!center || !Number.isFinite(circ.radius) || circ.radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) continue;

    const circIntersections = intersectLineCircle(lineP1, lineP2, center, circ.radius, epsilon);
    for (const cPt of circIntersections) {
      if (!isCoincidentWithExisting(cPt)) {
        const circName = circ.isBaseCircumcircle
          ? 'Окружность Γ'
          : `Окружность (R=${circ.radius.toFixed(1)})`;
        results.push({
          x: cPt.x,
          y: cPt.y,
          targetType: 'circle',
          targetId: circ.id,
          targetName: circName,
          isTangent: circIntersections.length === 1,
        });
      }
    }
  }

  // 3. Intersect with lines (other lines in scene, within bounded view range)
  const maxBound = (geometryState.R || 100) * 4;
  for (const line of Object.values(geometryState.lines)) {
    const pt1 = geometryState.points[line.p1Id];
    const pt2 = geometryState.points[line.p2Id];
    if (!pt1 || !pt2) continue;

    const lineInt = intersectLineLine(lineP1, lineP2, pt1, pt2, epsilon);
    if (lineInt && Math.hypot(lineInt.x, lineInt.y) <= maxBound) {
      if (!isCoincidentWithExisting(lineInt)) {
        results.push({
          x: lineInt.x,
          y: lineInt.y,
          targetType: 'line',
          targetId: line.id,
          targetName: `Прямая (${pt1.name || line.p1Id}${pt2.name || line.p2Id})`,
        });
      }
    }
  }

  return results;
}

