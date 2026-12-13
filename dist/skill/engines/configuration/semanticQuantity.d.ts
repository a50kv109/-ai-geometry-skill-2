import { EpistemicStatus } from '../research/researchTypes.js';
import { FullGeometryState } from '../constructionCore.js';
/**
 * Standardized semantic quantity types distinguishing geometric meaning.
 */
export type SemanticQuantityType = 'INTERIOR_ANGLE' | 'ORIENTED_ANGLE' | 'CENTRAL_ANGLE' | 'INSCRIBED_ANGLE' | 'ANGLE_BETWEEN_LINES' | 'CHORD_LENGTH' | 'SEGMENT_LENGTH' | 'ARC_LENGTH' | 'RADIUS' | 'DIAMETER' | 'PERIMETER' | 'AREA' | 'RATIO_CHORD_TO_DIAMETER' | 'CIRCLE_FRACTION' | 'DISTANCE_TO_ORIGIN' | 'SLOPE' | 'COORDINATE_U' | 'COORDINATE_X' | 'COORDINATE_Y';
/**
 * Standard physical and mathematical units.
 */
export type QuantityUnit = 'DEGREE' | 'RADIAN' | 'MM' | 'MM2' | 'UNITLESS_RATIO' | 'CYCLE_FRACTION' | 'COORDINATE';
/**
 * Context describing what geometric entities define this quantity.
 */
export interface SemanticQuantityContext {
    readonly entityId?: string;
    readonly vertexId?: string;
    readonly arms?: readonly string[];
    readonly endpoints?: readonly [string, string];
    readonly chordLabel?: string;
    readonly arcId?: string;
    readonly referenceId?: string;
    readonly [key: string]: unknown;
}
/**
 * Immutable Semantic Quantity DTO.
 */
export interface SemanticQuantity {
    readonly id: string;
    readonly name: string;
    readonly value: number;
    readonly unit: QuantityUnit;
    readonly semanticType: SemanticQuantityType;
    readonly context: SemanticQuantityContext;
    readonly source: string;
    readonly epistemicStatus: EpistemicStatus;
    readonly formatted: string;
    readonly isExact?: boolean;
    readonly bounds?: {
        readonly min: number;
        readonly max: number;
    };
}
/**
 * Factory for creating an immutable SemanticQuantity DTO.
 */
export declare function createSemanticQuantity(params: {
    id: string;
    name: string;
    value: number;
    unit: QuantityUnit;
    semanticType: SemanticQuantityType;
    context?: SemanticQuantityContext;
    source?: string;
    epistemicStatus?: EpistemicStatus;
    formatted?: string;
    isExact?: boolean;
    bounds?: {
        min: number;
        max: number;
    };
}): SemanticQuantity;
/**
 * Pure projection function: Extracts all semantic quantities from the canonical geometry state.
 * Never mutates state, zero background caches.
 */
export declare function extractSemanticQuantities(state: FullGeometryState, scale?: number): readonly SemanticQuantity[];
/**
 * Filters a list of semantic quantities by entity ID.
 */
export declare function findSemanticQuantitiesByEntity(quantities: readonly SemanticQuantity[], entityId: string): readonly SemanticQuantity[];
//# sourceMappingURL=semanticQuantity.d.ts.map