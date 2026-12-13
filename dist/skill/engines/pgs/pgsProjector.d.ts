import { FullGeometryState } from '../constructionCore.js';
import { PGS2DPassport } from './types.js';
export interface PGSProjectorOptions {
    standId?: string;
    comment?: string;
}
export declare function projectStateToPgsPassport(state: FullGeometryState, options?: PGSProjectorOptions): PGS2DPassport;
//# sourceMappingURL=pgsProjector.d.ts.map