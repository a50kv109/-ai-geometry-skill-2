import { PGS2DPassport } from './types.js';
import { PGSValidationResult } from './pgsValidator.js';
export declare function encodePgsPassportToJson(passport: PGS2DPassport, indent?: number): string;
export declare function decodePgsPassportFromJson(jsonString: string): {
    passport?: PGS2DPassport;
    validationResult: PGSValidationResult;
    parseError?: string;
};
//# sourceMappingURL=pgsJsonCodec.d.ts.map