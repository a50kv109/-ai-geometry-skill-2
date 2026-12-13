// src/engines/pgs/pgsJsonCodec.ts
// JSON Codec for PGS-2D Passports
import { validatePgsPassport } from './pgsValidator.js';
export function encodePgsPassportToJson(passport, indent = 2) {
    return JSON.stringify(passport, null, indent);
}
export function decodePgsPassportFromJson(jsonString) {
    try {
        const raw = JSON.parse(jsonString);
        const validationResult = validatePgsPassport(raw);
        if (!validationResult.valid) {
            return { validationResult };
        }
        return {
            passport: raw,
            validationResult,
        };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
            validationResult: {
                valid: false,
                errors: [{ code: 'INVALID_JSON_SYNTAX', message: `JSON syntax error: ${message}` }],
                warnings: [],
            },
            parseError: message,
        };
    }
}
//# sourceMappingURL=pgsJsonCodec.js.map