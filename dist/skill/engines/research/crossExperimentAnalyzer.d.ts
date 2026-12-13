import { ResearchExperimentResult } from './experimentTypes.js';
import { EvidenceNode, HypothesisNode } from './researchGraphTypes.js';
/**
 * Normalizes an experiment step / comparison into structured evidence nodes.
 */
export declare function extractEvidenceFromExperiment(result: ResearchExperimentResult): EvidenceNode[];
/**
 * Synthesizes candidate hypotheses from collected evidence across experiments.
 * Deterministic and pure function.
 */
export declare function synthesizeHypothesesFromEvidence(evidenceNodes: EvidenceNode[]): HypothesisNode[];
//# sourceMappingURL=crossExperimentAnalyzer.d.ts.map