import { FullGeometryState } from '../constructionCore.js';
import { PGS2DPassport, PGSReceiverVerification } from './types.js';
export interface PGSImportResult {
    success: boolean;
    geometryState?: FullGeometryState;
    passport?: PGS2DPassport;
    receiverVerification?: PGSReceiverVerification;
    error?: string;
    details?: string[];
}
export declare function importPgsPassport(passportInput: PGS2DPassport | string): PGSImportResult;
//# sourceMappingURL=pgsImporter.d.ts.map