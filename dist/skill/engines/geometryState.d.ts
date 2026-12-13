import { VertexId, VertexPoint, ArcInfo } from '../types.js';
export type { VertexId, VertexPoint, ArcInfo };
export declare function normalizeU(u: number): number;
export declare function gcd(a: number, b: number): number;
export declare function formatArcFraction(fraction: number): {
    fractionStr: string;
    degreesStr: string;
    circleFractionStr: string;
    simplified: string;
};
export declare function formatCircleFraction(fraction: number): string;
export declare function computeGeometryBase(pointsU: {
    A: number;
    B: number;
    C: number;
}, R: number): {
    vertices: VertexPoint[];
    sorted: VertexPoint[];
    arcs: Record<"AB" | "BC" | "CA", ArcInfo>;
    R: number;
};
export * from './constructionCore.js';
export * from './geometryIntersections.js';
export * from './perpendicularBisector.js';
export * from './angleBisector.js';
export * from './perpendicularLine.js';
export * from './parallelLine.js';
export * from './dependencyRecomputer.js';
export * from './parametricAngleSolver.js';
//# sourceMappingURL=geometryState.d.ts.map