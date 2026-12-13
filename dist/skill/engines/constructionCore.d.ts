export type GeometryRole = 'primary' | 'auxiliary';
export interface GeometryProvenance {
    macroType: 'perpendicular_bisector' | 'angle_bisector' | 'perpendicular' | 'parallel';
    sourceIds: string[];
    groupId: string;
}
export interface GeometryPoint {
    id: string;
    name: string;
    x: number;
    y: number;
    u?: number;
    onCircle?: boolean;
    isBaseVertex?: boolean;
    color?: string;
    role?: GeometryRole;
    provenance?: GeometryProvenance;
    parentIds?: string[];
}
export interface GeometrySegment {
    id: string;
    p1Id: string;
    p2Id: string;
    length: number;
    isBaseChord?: boolean;
    color?: string;
    role?: GeometryRole;
    provenance?: GeometryProvenance;
}
export interface GeometryLine {
    id: string;
    p1Id: string;
    p2Id: string;
    color?: string;
    role?: GeometryRole;
    provenance?: GeometryProvenance;
}
export interface GeometryCircle {
    id: string;
    centerId: string;
    radiusPointId?: string;
    radius: number;
    isBaseCircumcircle?: boolean;
    color?: string;
    role?: GeometryRole;
    provenance?: GeometryProvenance;
}
export interface FullGeometryState {
    R: number;
    pointsU: {
        A: number;
        B: number;
        C: number;
    };
    points: Record<string, GeometryPoint>;
    segments: Record<string, GeometrySegment>;
    lines: Record<string, GeometryLine>;
    circles: Record<string, GeometryCircle>;
    pointCounter: number;
    segmentCounter: number;
    lineCounter: number;
    circleCounter: number;
}
export type GeometryCommand = {
    type: 'ADD_POINT';
    point: {
        id?: string;
        name?: string;
        x: number;
        y: number;
        u?: number;
        onCircle?: boolean;
        color?: string;
        role?: GeometryRole;
        provenance?: GeometryProvenance;
        parentIds?: string[];
    };
} | {
    type: 'ADD_SEGMENT';
    segment: {
        id?: string;
        p1Id: string;
        p2Id: string;
        color?: string;
        role?: GeometryRole;
        provenance?: GeometryProvenance;
    };
} | {
    type: 'ADD_LINE';
    line: {
        id?: string;
        p1Id: string;
        p2Id: string;
        color?: string;
        role?: GeometryRole;
        provenance?: GeometryProvenance;
    };
} | {
    type: 'ADD_CIRCLE';
    circle: {
        id?: string;
        centerId: string;
        radiusPointId?: string;
        radius?: number;
        color?: string;
        role?: GeometryRole;
        provenance?: GeometryProvenance;
    };
} | {
    type: 'BATCH_COMMANDS';
    commands: GeometryCommand[];
} | {
    type: 'MOVE_POINT';
    pointId: string;
    x: number;
    y: number;
    u?: number;
} | {
    type: 'ERASE_OBJECT';
    objectType?: 'point' | 'segment' | 'line' | 'circle';
    id?: string;
    target?: {
        type: 'point' | 'segment' | 'line' | 'circle';
        id: string;
    };
} | {
    type: 'SYNC_BASE_POINTS';
    pointsU: {
        A: number;
        B: number;
        C: number;
    };
    R: number;
} | {
    type: 'CLEAR_USER_CONSTRUCTIONS';
};
/**
 * Calculates Euclidean distance between two 2D points in model space
 */
export declare function calculateEuclideanDistance(p1: {
    x: number;
    y: number;
}, p2: {
    x: number;
    y: number;
}): number;
/**
 * Convert screen coordinates (pixels) to model coordinates
 */
export declare function screenToModel(screenPt: {
    x: number;
    y: number;
}, centerX: number, centerY: number, renderRadius: number, R: number, rotationRad: number): {
    x: number;
    y: number;
};
/**
 * Convert model coordinates to screen coordinates (pixels)
 */
export declare function modelToScreen(modelPt: {
    x: number;
    y: number;
}, centerX: number, centerY: number, renderRadius: number, R: number, rotationRad: number): {
    x: number;
    y: number;
};
/**
 * Initializes the default FullGeometryState containing:
 * - Center O(0, 0)
 * - Base vertices A, B, C on circle C(O, R)
 * - Base circumcircle C(O, R)
 * - Base chords AB, BC, CA
 */
export declare function createDefaultGeometryState(pointsU: {
    A: number;
    B: number;
    C: number;
}, R: number): FullGeometryState;
export interface CircleMatchResult {
    circle: GeometryCircle;
    center: GeometryPoint;
    deviation: number;
    normalizedU: number;
}
/**
 * Finds the best geometrically matching registered circle in state.circles for point (x, y).
 * Evaluates EVERY circle against its actual center point and radius using unified circle tolerance.
 * Returns null if no registered circle exists or the point does not lie on any circle.
 */
export declare function findMatchingCircleForPoint(pt: {
    x: number;
    y: number;
}, state: Pick<FullGeometryState, 'points' | 'circles'>): CircleMatchResult | null;
/**
 * Snaps a model point to existing points or any registered circle in state.circles
 */
export declare function snapToGeometry(modelPt: {
    x: number;
    y: number;
}, state: FullGeometryState, snapThreshold?: number): {
    x: number;
    y: number;
    snappedPointId?: string;
    snappedToCircle?: boolean;
    snappedCircleId?: string;
    u?: number;
};
/**
 * Pure deterministic reducer/dispatcher for GeometryState
 * Single source of geometric truth for constructions.
 */
export declare function dispatchGeometryCommand(state: FullGeometryState, command: GeometryCommand): FullGeometryState;
//# sourceMappingURL=constructionCore.d.ts.map