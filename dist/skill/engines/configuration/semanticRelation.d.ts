import { FullGeometryState } from '../constructionCore.js';
/**
 * Geometric construction operation types for Semantic Construction Contract (S-02).
 */
export type SemanticConstructionOperation = 'PARALLEL' | 'PERPENDICULAR' | 'ANGLE_BISECTOR' | 'PERPENDICULAR_BISECTOR' | 'POINT_ON_CIRCLE' | 'CHORD' | 'DIAMETER' | 'INTERSECTION';
/**
 * Standardized semantic construction representation (S-02).
 * Describes the exact mathematical operation, references, target, and outcome.
 */
export interface SemanticConstruction {
    readonly operation: SemanticConstructionOperation;
    readonly referenceIds: readonly string[];
    readonly targetId?: string;
    readonly resultEntityId: string;
    readonly groupId?: string;
    readonly macroType?: string;
    readonly description: string;
}
/**
 * Relational typology for Semantic Relation Model (S-01).
 */
export type SemanticRelationType = 'PERPENDICULAR_TO' | 'PARALLEL_TO' | 'POINT_ON' | 'INTERSECTION_OF' | 'MIDPOINT_OF' | 'ANGLE_BISECTOR_OF' | 'PERPENDICULAR_BISECTOR_OF' | 'DIAMETER_OF' | 'CHORD_OF' | 'PASSES_THROUGH' | 'SUBTENDS_ARC' | 'INSCRIBED_IN' | 'INSCRIBED_ANGLE_OF' | 'TANGENT_TO';
/**
 * Epistemic status of a semantic relation.
 */
export type SemanticRelationStatus = 'CONSTRUCTED' | 'DERIVED' | 'VERIFIED';
/**
 * Standardized semantic relation representation (S-01).
 */
export interface SemanticRelation {
    readonly id: string;
    readonly sourceEntityId: string;
    readonly relationType: SemanticRelationType;
    readonly targetEntityIds: readonly string[];
    readonly status: SemanticRelationStatus;
    readonly description: string;
    readonly formalNotation: string;
    readonly theoremOrRuleId?: string;
    readonly metadata?: Readonly<Record<string, unknown>>;
}
/**
 * Pure function: Extracts all standardized semantic constructions (S-02) from the GeometryState and DAG.
 */
export declare function extractSemanticConstructions(state: FullGeometryState): readonly SemanticConstruction[];
/**
 * Pure function: Extracts all formal semantic relations (S-01) from GeometryState, DAG, and Theorems.
 */
export declare function extractSemanticRelations(state: FullGeometryState, options?: {
    scale?: number;
}): readonly SemanticRelation[];
/**
 * Pure helper: Filters semantic relations involving a specific entity ID.
 */
export declare function findSemanticRelationsByEntity(relations: readonly SemanticRelation[], entityId: string): readonly SemanticRelation[];
/**
 * Pure helper: Finds the primary semantic construction that produced an entity.
 */
export declare function findSemanticConstructionByEntity(constructions: readonly SemanticConstruction[], entityId: string): SemanticConstruction | undefined;
//# sourceMappingURL=semanticRelation.d.ts.map