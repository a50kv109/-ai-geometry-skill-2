import { FullGeometryState } from '../constructionCore.js';
import { DerivedChordArcRelation, CentralInscribedAngleRelation } from './researchTypes.js';
/**
 * Derives chord <-> minor/major arc relations for all segments on the circumcircle.
 * Reuses existing geometric state without creating any persistent Arc entities.
 */
export declare function deriveChordArcRelations(state: FullGeometryState, scale?: number): DerivedChordArcRelation[];
/**
 * Derives central vs inscribed angle relations for the base triangle chords and vertices.
 * Directly reuses canonical computeGeometryBase().
 */
export declare function deriveCentralInscribedRelations(pointsU: {
    A: number;
    B: number;
    C: number;
}, R: number): CentralInscribedAngleRelation[];
//# sourceMappingURL=derivedRelations.d.ts.map