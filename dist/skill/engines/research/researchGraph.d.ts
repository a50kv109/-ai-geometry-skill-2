import { FullGeometryState } from '../constructionCore.js';
import { ConstructionTrace } from './researchTypes.js';
import { ResearchExperimentResult } from './experimentTypes.js';
import { HypothesisNode, VerificationNode, TheoremNode, ResearchGraph } from './researchGraphTypes.js';
/**
 * Deterministically verifies a single hypothesis against the canonical rule suite and geometry state.
 * Pure function: No mutations to GeometryState or hypothesis.
 */
export declare function verifyHypothesis(hypothesis: HypothesisNode, state: FullGeometryState, trace?: ConstructionTrace): {
    verificationNode?: VerificationNode;
    theoremNode?: TheoremNode;
    updatedHypothesis: HypothesisNode;
};
/**
 * Builds the complete in-memory Directed Acyclic Research Graph (DAG).
 * Pure, deterministic reconstruction from experiment results, canonical rules, and current state.
 */
export declare function buildResearchGraph(experiments: ResearchExperimentResult[], state: FullGeometryState, trace?: ConstructionTrace): ResearchGraph;
//# sourceMappingURL=researchGraph.d.ts.map