// src/engines/constructionCore.ts
// Single source of geometric truth for constructions and School Mode primitives
// Complies with Deterministic Geometry Reasoning Stand invariants
import { normalizeU } from './geometryState.js';
import { recomputeDependentGeometry } from './dependencyRecomputer.js';
import { GEOMETRY_MIN_ABSOLUTE_TOLERANCE, isFinitePoint2D, isPointOnCircle, } from './geometryIntersections.js';
/**
 * Calculates Euclidean distance between two 2D points in model space
 */
export function calculateEuclideanDistance(p1, p2) {
    return Math.hypot(p2.x - p1.x, p2.y - p1.y);
}
/**
 * Convert screen coordinates (pixels) to model coordinates
 */
export function screenToModel(screenPt, centerX, centerY, renderRadius, R, rotationRad) {
    const dx = screenPt.x - centerX;
    const dy = screenPt.y - centerY;
    const cos = Math.cos(-rotationRad);
    const sin = Math.sin(-rotationRad);
    const unrotX = dx * cos - dy * sin;
    const unrotY = dx * sin + dy * cos;
    const scale = renderRadius > 0 ? R / renderRadius : 1;
    return {
        x: unrotX * scale,
        y: unrotY * scale,
    };
}
/**
 * Convert model coordinates to screen coordinates (pixels)
 */
export function modelToScreen(modelPt, centerX, centerY, renderRadius, R, rotationRad) {
    const scale = R > 0 ? renderRadius / R : 1;
    const scaledX = modelPt.x * scale;
    const scaledY = modelPt.y * scale;
    const cos = Math.cos(rotationRad);
    const sin = Math.sin(rotationRad);
    const rotX = scaledX * cos - scaledY * sin;
    const rotY = scaledX * sin + scaledY * cos;
    return {
        x: centerX + rotX,
        y: centerY + rotY,
    };
}
/**
 * Initializes the default FullGeometryState containing:
 * - Center O(0, 0)
 * - Base vertices A, B, C on circle C(O, R)
 * - Base circumcircle C(O, R)
 * - Base chords AB, BC, CA
 */
export function createDefaultGeometryState(pointsU, R) {
    const normA = normalizeU(pointsU.A);
    const normB = normalizeU(pointsU.B);
    const normC = normalizeU(pointsU.C);
    const ptO = {
        id: 'O',
        name: 'O',
        x: 0,
        y: 0,
        isBaseVertex: true,
        color: '#6366F1',
    };
    const ptA = {
        id: 'A',
        name: 'A',
        x: R * Math.cos(normA * 2 * Math.PI),
        y: R * Math.sin(normA * 2 * Math.PI),
        u: normA,
        onCircle: true,
        isBaseVertex: true,
        color: '#4F46E5',
    };
    const ptB = {
        id: 'B',
        name: 'B',
        x: R * Math.cos(normB * 2 * Math.PI),
        y: R * Math.sin(normB * 2 * Math.PI),
        u: normB,
        onCircle: true,
        isBaseVertex: true,
        color: '#059669',
    };
    const ptC = {
        id: 'C',
        name: 'C',
        x: R * Math.cos(normC * 2 * Math.PI),
        y: R * Math.sin(normC * 2 * Math.PI),
        u: normC,
        onCircle: true,
        isBaseVertex: true,
        color: '#D97706',
    };
    const segAB = {
        id: 'chord_AB',
        p1Id: 'A',
        p2Id: 'B',
        length: calculateEuclideanDistance(ptA, ptB),
        isBaseChord: true,
        color: '#10B981',
    };
    const segBC = {
        id: 'chord_BC',
        p1Id: 'B',
        p2Id: 'C',
        length: calculateEuclideanDistance(ptB, ptC),
        isBaseChord: true,
        color: '#F59E0B',
    };
    const segCA = {
        id: 'chord_CA',
        p1Id: 'C',
        p2Id: 'A',
        length: calculateEuclideanDistance(ptC, ptA),
        isBaseChord: true,
        color: '#3B82F6',
    };
    const baseCircle = {
        id: 'base_circle',
        centerId: 'O',
        radius: R,
        isBaseCircumcircle: true,
        color: '#6366F1',
    };
    return {
        R,
        pointsU: { ...pointsU },
        points: { O: ptO, A: ptA, B: ptB, C: ptC },
        segments: { chord_AB: segAB, chord_BC: segBC, chord_CA: segCA },
        lines: {},
        circles: { base_circle: baseCircle },
        pointCounter: 0,
        segmentCounter: 0,
        lineCounter: 0,
        circleCounter: 0,
    };
}
/**
 * Finds the best geometrically matching registered circle in state.circles for point (x, y).
 * Evaluates EVERY circle against its actual center point and radius using unified circle tolerance.
 * Returns null if no registered circle exists or the point does not lie on any circle.
 */
export function findMatchingCircleForPoint(pt, state) {
    if (!isFinitePoint2D(pt)) {
        return null;
    }
    let best = null;
    const circles = Object.values(state.circles).sort((a, b) => {
        if (a.isBaseCircumcircle && !b.isBaseCircumcircle)
            return -1;
        if (!a.isBaseCircumcircle && b.isBaseCircumcircle)
            return 1;
        return a.id.localeCompare(b.id);
    });
    for (const circ of circles) {
        const center = state.points[circ.centerId];
        if (!center || !isFinitePoint2D(center))
            continue;
        if (!Number.isFinite(circ.radius) || circ.radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE)
            continue;
        if (!isPointOnCircle(pt, center, circ.radius))
            continue;
        const dx = pt.x - center.x;
        const dy = pt.y - center.y;
        const deviation = Math.abs(Math.hypot(dx, dy) - circ.radius);
        const angle = Math.atan2(dy, dx);
        const normalizedU = normalizeU(angle / (2 * Math.PI));
        if (!best || deviation < best.deviation - GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
            best = {
                circle: circ,
                center,
                deviation,
                normalizedU,
            };
        }
    }
    return best;
}
/**
 * Snaps a model point to existing points or any registered circle in state.circles
 */
export function snapToGeometry(modelPt, state, snapThreshold = 8) {
    if (!isFinitePoint2D(modelPt)) {
        return { x: 0, y: 0 };
    }
    const effectiveThreshold = Number.isFinite(snapThreshold) && snapThreshold > 0 ? snapThreshold : 0;
    // 1. Snap to existing point
    let closestId;
    let minPointDist = Infinity;
    for (const [id, pt] of Object.entries(state.points)) {
        if (!isFinitePoint2D(pt))
            continue;
        const d = calculateEuclideanDistance(modelPt, pt);
        if (d < effectiveThreshold && d < minPointDist) {
            minPointDist = d;
            closestId = id;
        }
    }
    if (closestId) {
        const pt = state.points[closestId];
        return {
            x: pt.x,
            y: pt.y,
            snappedPointId: closestId,
            snappedToCircle: pt.onCircle,
            u: pt.u,
        };
    }
    // 2. Snap to closest registered circle in state.circles (never fabricate fallback from (0,0)/state.R)
    let bestCircle = null;
    let bestCenter = null;
    let minCircleDelta = Infinity;
    let bestDx = 0;
    let bestDy = 0;
    const circles = Object.values(state.circles).sort((a, b) => {
        if (a.isBaseCircumcircle && !b.isBaseCircumcircle)
            return -1;
        if (!a.isBaseCircumcircle && b.isBaseCircumcircle)
            return 1;
        return a.id.localeCompare(b.id);
    });
    for (const circ of circles) {
        const center = state.points[circ.centerId];
        if (!center || !isFinitePoint2D(center))
            continue;
        if (!Number.isFinite(circ.radius) || circ.radius <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE)
            continue;
        const dx = modelPt.x - center.x;
        const dy = modelPt.y - center.y;
        const distFromCenter = Math.hypot(dx, dy);
        if (!Number.isFinite(distFromCenter) || distFromCenter <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
            continue;
        }
        const delta = Math.abs(distFromCenter - circ.radius);
        if (delta < effectiveThreshold && delta < minCircleDelta - GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
            minCircleDelta = delta;
            bestCircle = circ;
            bestCenter = center;
            bestDx = dx;
            bestDy = dy;
        }
    }
    if (bestCircle && bestCenter) {
        const angle = Math.atan2(bestDy, bestDx);
        const u = normalizeU(angle / (2 * Math.PI));
        return {
            x: bestCenter.x + bestCircle.radius * Math.cos(angle),
            y: bestCenter.y + bestCircle.radius * Math.sin(angle),
            snappedToCircle: true,
            snappedCircleId: bestCircle.id,
            u,
        };
    }
    // 3. No snap, free-form
    return {
        x: modelPt.x,
        y: modelPt.y,
    };
}
/**
 * Pure deterministic reducer/dispatcher for GeometryState
 * Single source of geometric truth for constructions.
 */
export function dispatchGeometryCommand(state, command) {
    switch (command.type) {
        case 'ADD_POINT': {
            const x = command.point.x;
            const y = command.point.y;
            if (!Number.isFinite(x) || !Number.isFinite(y)) {
                return state;
            }
            const nextCount = state.pointCounter + 1;
            const id = command.point.id || `P${nextCount}`;
            const name = command.point.name || `P${nextCount}`;
            let onCircle = false;
            let u = command.point.u !== undefined && Number.isFinite(command.point.u)
                ? normalizeU(command.point.u)
                : undefined;
            // Explicit onCircle === false is preserved; otherwise verify strictly against registered circles
            if (command.point.onCircle === false) {
                onCircle = false;
                u = undefined;
            }
            else {
                const matchedCircle = findMatchingCircleForPoint({ x, y }, state);
                if (matchedCircle) {
                    onCircle = true;
                    if (u === undefined) {
                        u = matchedCircle.normalizedU;
                    }
                }
                else {
                    // Reject explicit onCircle: true or implicit attribution if no registered circle matches geometrically
                    onCircle = false;
                    u = undefined;
                }
            }
            const newPoint = {
                id,
                name,
                x,
                y,
                u,
                onCircle,
                isBaseVertex: false,
                color: command.point.color || (command.point.role === 'auxiliary' ? '#8B5CF6' : '#475569'),
                role: command.point.role || 'primary',
                provenance: command.point.provenance,
                parentIds: command.point.parentIds,
            };
            return {
                ...state,
                points: {
                    ...state.points,
                    [id]: newPoint,
                },
                pointCounter: nextCount,
            };
        }
        case 'ADD_SEGMENT': {
            const { p1Id, p2Id } = command.segment;
            if (p1Id === p2Id)
                return state; // Degenerate segment rejected
            const p1 = state.points[p1Id];
            const p2 = state.points[p2Id];
            if (!p1 || !p2)
                return state;
            // Duplicate check (undirected segment between p1 and p2)
            const existing = Object.values(state.segments).find((s) => (s.p1Id === p1Id && s.p2Id === p2Id) ||
                (s.p1Id === p2Id && s.p2Id === p1Id));
            if (existing)
                return state;
            const nextCount = state.segmentCounter + 1;
            const id = command.segment.id || `seg_${nextCount}`;
            const length = calculateEuclideanDistance(p1, p2);
            const newSegment = {
                id,
                p1Id,
                p2Id,
                length,
                isBaseChord: false,
                color: command.segment.color || (command.segment.role === 'auxiliary' ? '#A78BFA' : '#0284C7'),
                role: command.segment.role || 'primary',
                provenance: command.segment.provenance,
            };
            return {
                ...state,
                segments: {
                    ...state.segments,
                    [id]: newSegment,
                },
                segmentCounter: nextCount,
            };
        }
        case 'ADD_LINE': {
            const { p1Id, p2Id } = command.line;
            if (p1Id === p2Id)
                return state; // Degenerate line rejected
            const p1 = state.points[p1Id];
            const p2 = state.points[p2Id];
            if (!p1 || !p2)
                return state;
            // Duplicate check (undirected line through two points)
            const existing = Object.values(state.lines).find((l) => (l.p1Id === p1Id && l.p2Id === p2Id) ||
                (l.p1Id === p2Id && l.p2Id === p1Id));
            if (existing)
                return state;
            const nextCount = state.lineCounter + 1;
            const id = command.line.id || `line_${nextCount}`;
            const newLine = {
                id,
                p1Id,
                p2Id,
                color: command.line.color || (command.line.role === 'auxiliary' ? '#94A3B8' : '#0D9488'),
                role: command.line.role || 'primary',
                provenance: command.line.provenance,
            };
            return {
                ...state,
                lines: {
                    ...state.lines,
                    [id]: newLine,
                },
                lineCounter: nextCount,
            };
        }
        case 'ADD_CIRCLE': {
            const { centerId, radiusPointId, radius } = command.circle;
            const center = state.points[centerId];
            if (!center)
                return state;
            let r = radius;
            if (radiusPointId) {
                const radPt = state.points[radiusPointId];
                if (radPt) {
                    r = calculateEuclideanDistance(center, radPt);
                }
            }
            if (r === undefined || !Number.isFinite(r) || r <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
                return state; // Degenerate or non-finite radius rejected
            }
            // Duplicate check
            if (radiusPointId) {
                const existing = Object.values(state.circles).find((c) => c.centerId === centerId && c.radiusPointId === radiusPointId);
                if (existing)
                    return state;
            }
            const nextCount = state.circleCounter + 1;
            const id = command.circle.id || `circle_${nextCount}`;
            const newCircle = {
                id,
                centerId,
                radiusPointId,
                radius: r,
                isBaseCircumcircle: false,
                color: command.circle.color || (command.circle.role === 'auxiliary' ? 'rgba(124, 58, 237, 0.45)' : '#7C3AED'),
                role: command.circle.role || 'primary',
                provenance: command.circle.provenance,
            };
            return {
                ...state,
                circles: {
                    ...state.circles,
                    [id]: newCircle,
                },
                circleCounter: nextCount,
            };
        }
        case 'BATCH_COMMANDS': {
            return command.commands.reduce((accState, cmd) => dispatchGeometryCommand(accState, cmd), state);
        }
        case 'MOVE_POINT': {
            const { pointId, x, y, u } = command;
            if (!Number.isFinite(x) || !Number.isFinite(y))
                return state;
            const pt = state.points[pointId];
            if (!pt)
                return state;
            // Updating base vertices (A, B, C)
            if (pt.isBaseVertex && (pointId === 'A' || pointId === 'B' || pointId === 'C')) {
                const vId = pointId;
                const normU = u !== undefined && Number.isFinite(u)
                    ? normalizeU(u)
                    : normalizeU(Math.atan2(y, x) / (2 * Math.PI));
                const updatedPointsU = {
                    ...state.pointsU,
                    [vId]: normU,
                };
                return dispatchGeometryCommand(state, {
                    type: 'SYNC_BASE_POINTS',
                    pointsU: updatedPointsU,
                    R: state.R,
                });
            }
            if (pointId === 'O') {
                // Circumcenter O is fixed in model coordinates
                return state;
            }
            // Re-evaluate circle membership when user point moves
            const matchedCircle = findMatchingCircleForPoint({ x, y }, state);
            const updatedPoint = {
                ...pt,
                x,
                y,
                onCircle: Boolean(matchedCircle),
                u: matchedCircle
                    ? u !== undefined && Number.isFinite(u)
                        ? normalizeU(u)
                        : matchedCircle.normalizedU
                    : undefined,
            };
            const updatedPoints = {
                ...state.points,
                [pointId]: updatedPoint,
            };
            // Recalculate lengths of attached segments
            const updatedSegments = { ...state.segments };
            for (const [sId, seg] of Object.entries(updatedSegments)) {
                if (seg.p1Id === pointId || seg.p2Id === pointId) {
                    const p1 = updatedPoints[seg.p1Id];
                    const p2 = updatedPoints[seg.p2Id];
                    if (p1 && p2) {
                        updatedSegments[sId] = {
                            ...seg,
                            length: calculateEuclideanDistance(p1, p2),
                        };
                    }
                }
            }
            // Recalculate radii of attached circles
            const updatedCircles = { ...state.circles };
            for (const [cId, circ] of Object.entries(updatedCircles)) {
                if (circ.centerId === pointId || circ.radiusPointId === pointId) {
                    const center = updatedPoints[circ.centerId];
                    const radPt = circ.radiusPointId ? updatedPoints[circ.radiusPointId] : null;
                    if (center && radPt) {
                        updatedCircles[cId] = {
                            ...circ,
                            radius: calculateEuclideanDistance(center, radPt),
                        };
                    }
                }
            }
            const updatedState = {
                ...state,
                points: updatedPoints,
                segments: updatedSegments,
                circles: updatedCircles,
            };
            return recomputeDependentGeometry(updatedState);
        }
        case 'ERASE_OBJECT': {
            const objectType = command.target ? command.target.type : command.objectType;
            const id = command.target ? command.target.id : command.id;
            if (!id || !objectType)
                return state;
            // Base elements cannot be deleted
            if (id === 'O' || id === 'A' || id === 'B' || id === 'C')
                return state;
            if (id === 'chord_AB' || id === 'chord_BC' || id === 'chord_CA')
                return state;
            if (id === 'base_circle')
                return state;
            if (state.points[id]?.isBaseVertex)
                return state;
            if (state.segments[id]?.isBaseChord)
                return state;
            if (state.circles[id]?.isBaseCircumcircle)
                return state;
            if (objectType === 'point') {
                const targetPt = state.points[id];
                if (!targetPt)
                    return state;
                // Find any macro groups where this point is a source or owner
                const impactedGroupIds = new Set();
                if (targetPt.provenance?.groupId) {
                    impactedGroupIds.add(targetPt.provenance.groupId);
                }
                // Also check if this point was a source for any other objects
                for (const obj of [
                    ...Object.values(state.points),
                    ...Object.values(state.segments),
                    ...Object.values(state.lines),
                    ...Object.values(state.circles),
                ]) {
                    if (obj.provenance?.sourceIds?.includes(id)) {
                        impactedGroupIds.add(obj.provenance.groupId);
                    }
                }
                const nextPoints = { ...state.points };
                delete nextPoints[id];
                // Delete auxiliary points belonging to impacted groups
                for (const [pId, p] of Object.entries(nextPoints)) {
                    if (!p.isBaseVertex && p.provenance?.groupId && impactedGroupIds.has(p.provenance.groupId)) {
                        delete nextPoints[pId];
                    }
                }
                // Cascade delete dependent segments
                const nextSegments = { ...state.segments };
                for (const [sId, s] of Object.entries(nextSegments)) {
                    if (!s.isBaseChord) {
                        if (s.p1Id === id ||
                            s.p2Id === id ||
                            !nextPoints[s.p1Id] ||
                            !nextPoints[s.p2Id] ||
                            (s.provenance?.groupId && impactedGroupIds.has(s.provenance.groupId))) {
                            delete nextSegments[sId];
                        }
                    }
                }
                // Cascade delete dependent lines
                const nextLines = { ...state.lines };
                for (const [lId, l] of Object.entries(nextLines)) {
                    if (l.p1Id === id ||
                        l.p2Id === id ||
                        !nextPoints[l.p1Id] ||
                        !nextPoints[l.p2Id] ||
                        (l.provenance?.groupId && impactedGroupIds.has(l.provenance.groupId))) {
                        delete nextLines[lId];
                    }
                }
                // Cascade delete dependent circles
                const nextCircles = { ...state.circles };
                for (const [cId, c] of Object.entries(nextCircles)) {
                    if (!c.isBaseCircumcircle) {
                        if (c.centerId === id ||
                            c.radiusPointId === id ||
                            !nextPoints[c.centerId] ||
                            (c.radiusPointId && !nextPoints[c.radiusPointId]) ||
                            (c.provenance?.groupId && impactedGroupIds.has(c.provenance.groupId))) {
                            delete nextCircles[cId];
                        }
                    }
                }
                return {
                    ...state,
                    points: nextPoints,
                    segments: nextSegments,
                    lines: nextLines,
                    circles: nextCircles,
                };
            }
            if (objectType === 'segment') {
                const seg = state.segments[id];
                if (!seg || seg.isBaseChord)
                    return state;
                const nextSegments = { ...state.segments };
                delete nextSegments[id];
                return { ...state, segments: nextSegments };
            }
            if (objectType === 'line') {
                const line = state.lines[id];
                if (!line)
                    return state;
                const groupId = line.provenance?.groupId;
                const nextLines = { ...state.lines };
                delete nextLines[id];
                // If this line was the primary result of a macro, cascade-delete its auxiliary helpers
                if (groupId && line.role === 'primary') {
                    const nextPoints = { ...state.points };
                    for (const [pId, p] of Object.entries(nextPoints)) {
                        if (!p.isBaseVertex && p.role === 'auxiliary' && p.provenance?.groupId === groupId) {
                            delete nextPoints[pId];
                        }
                    }
                    const nextCircles = { ...state.circles };
                    for (const [cId, c] of Object.entries(nextCircles)) {
                        if (!c.isBaseCircumcircle && c.role === 'auxiliary' && c.provenance?.groupId === groupId) {
                            delete nextCircles[cId];
                        }
                    }
                    return {
                        ...state,
                        points: nextPoints,
                        lines: nextLines,
                        circles: nextCircles,
                    };
                }
                return { ...state, lines: nextLines };
            }
            if (objectType === 'circle') {
                const circ = state.circles[id];
                if (!circ || circ.isBaseCircumcircle)
                    return state;
                const groupId = circ.provenance?.groupId;
                const nextCircles = { ...state.circles };
                delete nextCircles[id];
                // If an auxiliary or primary macro circle is erased, clean up the whole macro group
                if (groupId) {
                    const nextPoints = { ...state.points };
                    for (const [pId, p] of Object.entries(nextPoints)) {
                        if (!p.isBaseVertex && p.provenance?.groupId === groupId) {
                            delete nextPoints[pId];
                        }
                    }
                    const nextLines = { ...state.lines };
                    for (const [lId, l] of Object.entries(nextLines)) {
                        if (l.provenance?.groupId === groupId) {
                            delete nextLines[lId];
                        }
                    }
                    for (const [cId, c] of Object.entries(nextCircles)) {
                        if (!c.isBaseCircumcircle && c.provenance?.groupId === groupId) {
                            delete nextCircles[cId];
                        }
                    }
                    return {
                        ...state,
                        points: nextPoints,
                        lines: nextLines,
                        circles: nextCircles,
                    };
                }
                return { ...state, circles: nextCircles };
            }
            return state;
        }
        case 'SYNC_BASE_POINTS': {
            const { pointsU, R } = command;
            if (!Number.isFinite(R) ||
                R <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE ||
                !Number.isFinite(pointsU.A) ||
                !Number.isFinite(pointsU.B) ||
                !Number.isFinite(pointsU.C)) {
                return state;
            }
            const normA = normalizeU(pointsU.A);
            const normB = normalizeU(pointsU.B);
            const normC = normalizeU(pointsU.C);
            const ptA = {
                ...state.points.A,
                id: 'A',
                name: 'A',
                x: R * Math.cos(normA * 2 * Math.PI),
                y: R * Math.sin(normA * 2 * Math.PI),
                u: normA,
                onCircle: true,
                isBaseVertex: true,
            };
            const ptB = {
                ...state.points.B,
                id: 'B',
                name: 'B',
                x: R * Math.cos(normB * 2 * Math.PI),
                y: R * Math.sin(normB * 2 * Math.PI),
                u: normB,
                onCircle: true,
                isBaseVertex: true,
            };
            const ptC = {
                ...state.points.C,
                id: 'C',
                name: 'C',
                x: R * Math.cos(normC * 2 * Math.PI),
                y: R * Math.sin(normC * 2 * Math.PI),
                u: normC,
                onCircle: true,
                isBaseVertex: true,
            };
            const nextPoints = {
                ...state.points,
                A: ptA,
                B: ptB,
                C: ptC,
            };
            const nextSegments = {
                ...state.segments,
                chord_AB: {
                    ...state.segments.chord_AB,
                    length: calculateEuclideanDistance(ptA, ptB),
                },
                chord_BC: {
                    ...state.segments.chord_BC,
                    length: calculateEuclideanDistance(ptB, ptC),
                },
                chord_CA: {
                    ...state.segments.chord_CA,
                    length: calculateEuclideanDistance(ptC, ptA),
                },
            };
            // Also update base circle if present and radius changed
            const nextCircles = state.circles.base_circle
                ? {
                    ...state.circles,
                    base_circle: {
                        ...state.circles.base_circle,
                        radius: R,
                    },
                }
                : state.circles;
            const syncedState = {
                ...state,
                R,
                pointsU: { A: normA, B: normB, C: normC },
                points: nextPoints,
                segments: nextSegments,
                circles: nextCircles,
            };
            return recomputeDependentGeometry(syncedState);
        }
        case 'CLEAR_USER_CONSTRUCTIONS': {
            // Reverts to pure base circumcircle and triangle
            return createDefaultGeometryState(state.pointsU, state.R);
        }
        default:
            return state;
    }
}
//# sourceMappingURL=constructionCore.js.map