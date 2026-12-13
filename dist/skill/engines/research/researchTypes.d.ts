import { VertexId } from '../../types.js';
import { GeometryProvenance, GeometryRole } from '../constructionCore.js';
/**
 * Derived Chord <-> Minor/Major Arc Relation
 * Computed dynamically on demand; Arc is NOT a persistent primitive in GeometryState.
 */
export interface DerivedChordArcRelation {
    chordId: string;
    p1Id: string;
    p2Id: string;
    p1Name: string;
    p2Name: string;
    chordLength: number;
    subtendsCentralAngleDeg: number;
    subtendsCentralAngleRad: number;
    minorArcDeg: number;
    minorArcLength: number;
    majorArcDeg: number;
    majorArcLength: number;
    circumference: number;
    theoreticalChordLength: number;
    isDiameter: boolean;
    ratioChordToDiameter: number;
}
/**
 * Central Angle <-> Inscribed Angle Relation
 * Relates central angle theta to inscribed angle alpha subtending the same arc.
 */
export interface CentralInscribedAngleRelation {
    arcId: string;
    chordLabel: string;
    centralAngleDeg: number;
    inscribedVertexId?: VertexId | string;
    inscribedAngleDeg?: number;
    theoreticalInscribedAngleDeg?: number;
    relationVerified: boolean;
    isRightAngle: boolean;
}
/**
 * Node in the deterministic topological construction trace.
 */
export interface StructuralTraceNode {
    id: string;
    kind: 'point' | 'segment' | 'line' | 'circle';
    name: string;
    role: GeometryRole;
    depth: number;
    groupId?: string;
    provenance?: GeometryProvenance;
    parentIds: string[];
}
/**
 * Group aggregation in the construction trace.
 */
export interface ConstructionGroupSummary {
    groupId: string;
    macroType: string;
    primaryId: string;
    auxiliaryCount: number;
    allEntityIds: string[];
}
/**
 * Deterministic structural/topological construction trace.
 * NOTE: This is a structural reconstruction, NOT an exact historical event log.
 */
export interface ConstructionTrace {
    readonly isHistoricalLog: false;
    readonly structuralNote: string;
    nodes: StructuralTraceNode[];
    groups: ConstructionGroupSummary[];
    totalEntities: number;
    maxTopologicalDepth: number;
}
/**
 * Epistemic status in the scientific reasoning pipeline:
 * Measurement -> Fact -> Observation -> Candidate Invariant -> Known Relation Match -> Verified Invariant
 */
export type EpistemicStatus = 'MEASUREMENT' | 'FACT' | 'OBSERVATION' | 'CANDIDATE_INVARIANT' | 'KNOWN_RELATION_MATCH' | 'VERIFIED_INVARIANT';
/**
 * Observation item in the epistemic pipeline.
 */
export interface ResearchObservation {
    id: string;
    epistemicLevel: EpistemicStatus;
    title: string;
    description: string;
    observedValue: string | number;
    expectedValue?: string | number;
    deviation?: number;
    isMatch: boolean;
    isFormallyVerified: boolean;
    proofPrerequisites: string[];
    mathematicalBasis: string;
}
/**
 * Deterministic Research Snapshot
 * Contains ZERO timestamps, ZERO random identifiers, ensuring byte-for-byte reproducibility.
 */
export interface ResearchSnapshot {
    readonly snapshotVersion: '1.0.0';
    source: {
        pointsU: {
            A: number;
            B: number;
            C: number;
        };
        R: number;
        scale: number;
    };
    vertices: Array<{
        id: string;
        name: string;
        u?: number;
        x: number;
        y: number;
        onCircle: boolean;
    }>;
    chordArcRelations: DerivedChordArcRelation[];
    centralInscribedRelations: CentralInscribedAngleRelation[];
    constructionTrace: ConstructionTrace;
    observations: ResearchObservation[];
    summary: {
        totalEntities: number;
        candidateCount: number;
        matchedRelationCount: number;
        verifiedInvariantCount: number;
    };
}
//# sourceMappingURL=researchTypes.d.ts.map