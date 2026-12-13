export interface ValidationIssue {
    code: string;
    message: string;
    path?: string;
}
export interface PGSValidationResult {
    valid: boolean;
    errors: ValidationIssue[];
    warnings: ValidationIssue[];
}
export declare function validatePgsPassport(passport: unknown): PGSValidationResult;
//# sourceMappingURL=pgsValidator.d.ts.map