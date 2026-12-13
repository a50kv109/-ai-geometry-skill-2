import { ResearchObservation } from './researchTypes.js';
/**
 * Identifier for research experiments in the stand.
 */
export type ExperimentId = 'chord_arc_dynamic';
/**
 * Configuration for the Canonical Chord-Arc Dynamic Relation Experiment.
 */
export interface ChordArcExperimentConfig {
    readonly experimentId: ExperimentId;
    readonly title: string;
    readonly description: string;
    readonly targetChordKey: string;
    readonly p1Id: string;
    readonly p2Id: string;
    readonly p1Name: string;
    readonly p2Name: string;
    readonly fixedVertexId?: string;
    readonly movingVertexId?: string;
}
/**
 * Exact analytical measurements recorded at a single experiment step.
 * Reuses canonical values from the geometry core.
 */
export interface ExperimentMeasurement {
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
    radius: number;
    arcComplementSumDeg: number;
}
/**
 * A single captured experiment step.
 * Strictly pure and deterministic: ZERO timestamps, ZERO wall-clock metadata, ZERO randomness.
 */
export interface ExperimentStep {
    stepIndex: number;
    stepId: string;
    geometryReference: {
        pointsU: {
            A: number;
            B: number;
            C: number;
        };
        R: number;
        scale: number;
        p1Coords: {
            x: number;
            y: number;
            u?: number;
        };
        p2Coords: {
            x: number;
            y: number;
            u?: number;
        };
    };
    measurements: ExperimentMeasurement;
    stepObservations: ResearchObservation[];
}
/**
 * Delta representation for an individual numerical metric between two steps.
 */
export interface MeasurementDelta {
    metricKey: string;
    label: string;
    unit: string;
    previousValue: number;
    currentValue: number;
    delta: number;
    isChanged: boolean;
    isConstant: boolean;
}
/**
 * Deterministic comparison between two consecutive experiment steps.
 */
export interface ExperimentStepComparison {
    fromStepIndex: number;
    toStepIndex: number;
    fromStepId: string;
    toStepId: string;
    deltas: {
        chordLength: MeasurementDelta;
        minorArcDeg: MeasurementDelta;
        majorArcDeg: MeasurementDelta;
        centralAngleDeg: MeasurementDelta;
        arcComplementSumDeg: MeasurementDelta;
        radius: MeasurementDelta;
        theoreticalChordLength: MeasurementDelta;
    };
    changedMetricKeys: string[];
    constantMetricKeys: string[];
    descriptiveSummary: string[];
    comparisonObservations: ResearchObservation[];
}
/**
 * Complete reproducible result of an experiment sequence.
 * 100% serializable and deterministic across multiple runs.
 */
export interface ResearchExperimentResult {
    readonly resultVersion: '1.0.0';
    readonly experiment: ChordArcExperimentConfig;
    readonly steps: ExperimentStep[];
    readonly stepComparisons: ExperimentStepComparison[];
    readonly aggregateObservations: ResearchObservation[];
    readonly summary: {
        totalStepsCaptured: number;
        totalComparisons: number;
        preservedInvariants: string[];
        varyingParameters: string[];
        candidateHypothesesCount: number;
        verifiedInvariantsCount: number;
    };
}
//# sourceMappingURL=experimentTypes.d.ts.map