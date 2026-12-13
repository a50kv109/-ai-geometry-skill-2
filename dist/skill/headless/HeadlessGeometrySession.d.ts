import { FullGeometryState } from '../engines/constructionCore.js';
import { HeadlessSessionOptions, CompactActionResponse, ObservationMode, ObservationResult, VerificationRelationType, HeadlessVerificationResult, MeasureResult, GSASolutionArtifact, GSAImportReport } from './types.js';
export declare class HeadlessGeometrySession {
    private state;
    private sandboxes;
    private sandboxCounter;
    private intersectionCounter;
    private certifiedClaimsStore;
    private initialOptions;
    static readonly VERIFICATION_EPSILON = 0.0001;
    constructor(options?: HeadlessSessionOptions);
    private createInitialState;
    private isFiniteNumber;
    private buildDeltaDigest;
    reset(options?: HeadlessSessionOptions): CompactActionResponse;
    fork(): {
        success: boolean;
        sandboxId: string;
    };
    rollback(sandboxId: string): CompactActionResponse;
    create_point(x: number, y: number, options?: {
        on_circle?: boolean;
        id?: string;
        name?: string;
        z?: number;
    }): CompactActionResponse;
    connect(p1Id: string, p2Id: string, type: 'SEGMENT' | 'LINE'): CompactActionResponse;
    create_circle(centerId: string, radSpec: number | string): CompactActionResponse;
    construct(macroType: 'PERPENDICULAR' | 'PARALLEL' | 'ANGLE_BISECTOR' | 'PERPENDICULAR_BISECTOR', params: {
        reference?: string;
        through?: string;
        vertex?: string;
        arm1?: string;
        arm2?: string;
        p1Id?: string;
        p2Id?: string;
    }): CompactActionResponse;
    intersect(entity1Id: string, entity2Id: string): CompactActionResponse;
    move(pointId: string, x: number, y: number): CompactActionResponse;
    erase(entityId: string): CompactActionResponse;
    observe(mode: ObservationMode, targetId?: string): ObservationResult;
    measure(targetId: string, metricType?: string): MeasureResult;
    verify(subjectId: string, relationType: VerificationRelationType, referenceId?: string): HeadlessVerificationResult;
    recordCertifiedClaim(claimId: string, predicate: VerificationRelationType, subjectId: string, referenceId?: string): boolean;
    exportSolutionArtifact(options?: {
        goalDescription?: string;
        agentReasoningTraceSummary?: string;
    }): GSASolutionArtifact;
    importSolutionArtifact(artifact: GSASolutionArtifact): GSAImportReport;
    private resolveGeometryEntity;
    private buildGeneralPgsPassport;
    private reconstructGeneralPgsState;
    private buildPreconditionError;
    getRawState(): FullGeometryState;
}
//# sourceMappingURL=HeadlessGeometrySession.d.ts.map