import { GeometrySource, GeometrySnapshot, GeometryTransition, GeometryTrace, VertexId, StructuralInvariantDefinition, StructuralInvariantStatus } from '../types.js';
/**
 * Canonical dynamic structural invariants
 */
export declare const DYNAMIC_THALES_INVARIANT: StructuralInvariantDefinition;
export declare const INV_THALES_DIAM_AB: StructuralInvariantDefinition;
export declare const INV_THALES_C_BOUNDARY: StructuralInvariantDefinition;
export declare const INV_PYTHAGOREAN_RELATION: StructuralInvariantDefinition;
export declare const INV_ACUTE_ANGLES_COMPLEMENT: StructuralInvariantDefinition;
export declare const CANONICAL_INVARIANT_SUITE: readonly StructuralInvariantDefinition[];
/**
 * Computes shortest distance between two points on a normalized [0, 1) circle.
 */
export declare function cyclicDistance(u1: number, u2: number): number;
/**
 * Evaluates structural preconditions for a dynamic invariant on a GeometrySnapshot.
 * Structural premises valid -> invariant preserved.
 * Fluctuation / numeric equality alone is NEVER proof.
 */
export declare function evaluateStructuralInvariant(invariant: StructuralInvariantDefinition, snapshot: GeometrySnapshot): StructuralInvariantStatus;
/**
 * Evaluates an array of invariants against a snapshot.
 */
export declare function evaluateStructuralInvariants(snapshot: GeometrySnapshot, invariants?: readonly StructuralInvariantDefinition[]): StructuralInvariantStatus[];
/**
 * Native temporal session managing bounded history of snapshots and transitions.
 * Does NOT mutate Knowledge Graph or Navigator.
 */
export declare class NativeGeometryTemporalSession {
    private snapshots;
    private transitions;
    private readonly maxCapacity;
    private activeInvariants;
    constructor(maxCapacity?: number, invariants?: readonly StructuralInvariantDefinition[]);
    record(snapshot: GeometrySnapshot): GeometryTransition | null;
    getHistory(): readonly GeometrySnapshot[];
    getTransitions(): readonly GeometryTransition[];
    getLatestSnapshot(): GeometrySnapshot | null;
    checkInvariants(snapshot?: GeometrySnapshot): StructuralInvariantStatus[];
    reset(initialSnapshot?: GeometrySnapshot): void;
}
/**
 * Creates an immutable GeometrySnapshot strictly from source parameters,
 * ensuring zero dependence on whether Classical or Matrix engine is active.
 */
export declare function createGeometrySnapshot(source: GeometrySource, timestamp?: number): GeometrySnapshot;
/**
 * Computes state transition between two snapshots.
 * Returns null if geometry did not change.
 */
export declare function computeTransition(prev: GeometrySnapshot, curr: GeometrySnapshot): GeometryTransition | null;
/**
 * Builds an explanatory Trace for why an inscribed angle has its specific value.
 */
export declare function buildAngleTrace(vertexId: VertexId, snapshot: GeometrySnapshot): GeometryTrace;
/**
 * Builds an explanatory Trace for Radian measure.
 */
export declare function buildRadianTrace(arcKey: 'AB' | 'BC' | 'CA', snapshot: GeometrySnapshot): GeometryTrace;
//# sourceMappingURL=temporalObserver.d.ts.map