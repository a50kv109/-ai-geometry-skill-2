import { FullGeometryState } from './constructionCore.js';
export interface MacroGroupInfo {
    groupId: string;
    macroType: 'perpendicular' | 'parallel' | 'perpendicular_bisector' | 'angle_bisector';
    sourceIds: string[];
    primaryLineId: string;
}
/**
 * Discovers all macro groups in GeometryState in topological/creation order.
 */
export declare function discoverMacroGroups(state: FullGeometryState): MacroGroupInfo[];
/**
 * Dynamically recomputes all parametric macro constructions and derived intersections in-place.
 * Guarantees:
 * 1. Zero duplicate entities created during dragging or parameter changes.
 * 2. Geometric invariants (90° orthogonality, parallel slope, equidistant bisectors) are maintained at every frame.
 * 3. Intersections with triangle chords, circumcircle, and other lines are continuously recalculated.
 * 4. Undo and History stacks are preserved cleanly without spurious states.
 */
export declare function recomputeDependentGeometry(state: FullGeometryState): FullGeometryState;
//# sourceMappingURL=dependencyRecomputer.d.ts.map