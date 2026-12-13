import { FullGeometryState } from '../constructionCore.js';
import { ConstructionTrace } from './researchTypes.js';
import { RelationSignature, PreconditionCheckRecord, ProvenanceAssistance } from './researchGraphTypes.js';
export interface CanonicalRuleDefinition {
    readonly id: string;
    readonly signature: RelationSignature;
    readonly name: string;
    readonly formula: string;
    readonly formalStatement: string;
    readonly mathematicalDomain: string;
    readonly requiredPreconditions: Array<{
        readonly id: string;
        readonly description: string;
    }>;
    readonly evaluatePreconditions: (state: FullGeometryState, targetKey?: string, trace?: ConstructionTrace) => {
        readonly records: PreconditionCheckRecord[];
        readonly allSatisfied: boolean;
        readonly provenanceAssistance: ProvenanceAssistance;
    };
}
/**
 * 1. Inscribed Angle Theorem Rule (alpha = theta / 2)
 */
export declare const RULE_INSCRIBED_ANGLE: CanonicalRuleDefinition;
/**
 * 2. Cyclic Chord Metric Law Rule (c = 2R * sin(theta / 2))
 */
export declare const RULE_CYCLIC_CHORD_LAW: CanonicalRuleDefinition;
/**
 * 3. Thales Diameter Theorem Rule (angle_C = 90 deg iff AB is diameter)
 */
export declare const RULE_THALES_DIAMETER: CanonicalRuleDefinition;
/**
 * 4. Arc Complement Sum Axiom (theta_min + theta_maj = 360 deg)
 */
export declare const RULE_ARC_COMPLEMENT_SUM: CanonicalRuleDefinition;
/**
 * 5. Perpendicular Bisector Rule (Equidistance & Orthogonality)
 */
export declare const RULE_PERPENDICULAR_BISECTOR: CanonicalRuleDefinition;
/**
 * 6. Angle Bisector Rule (Half-Angle Equality)
 */
export declare const RULE_ANGLE_BISECTOR: CanonicalRuleDefinition;
/**
 * 7. Tangent-Radius Orthogonality Rule (Sutton Fig. 13-14)
 */
export declare const RULE_TANGENT_RADIUS_ORTHOGONALITY: CanonicalRuleDefinition;
/**
 * All Canonical Rules in the Research Kernel Suite.
 */
export declare const CANONICAL_RESEARCH_RULES: readonly CanonicalRuleDefinition[];
/**
 * Looks up a canonical rule by signature.
 */
export declare function findCanonicalRuleBySignature(sig: RelationSignature): CanonicalRuleDefinition | undefined;
/**
 * Looks up a canonical rule by ID.
 */
export declare function findCanonicalRuleById(ruleId: string): CanonicalRuleDefinition | undefined;
//# sourceMappingURL=canonicalRules.d.ts.map