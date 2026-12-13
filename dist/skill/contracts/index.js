// src/contracts/index.ts
// Public Shared Geometry Contracts (`ai-geometry-skill/contracts`)
// Exposes strictly platform-independent Shared types, SSOT geometry core,
// analytical solvers, PGS-2D interchange, GCM-01 configuration projector,
// research-core models, SharedResearchFindingPort, and contract SemVer metadata.
//
// Architectural invariants:
// - 0 imports from src/kernel/* or src/engines/giem/*
// - 0 React / DOM / Vite / Node fs dependencies
// - 0 circular dependencies with Skill or Stand entrypoints
// Contract versioning & compatibility metadata
export * from './version.js';
// Platform-agnostic Research Port & ACP UI status contracts
export * from './researchPort.js';
// Group C1: Core geometric types (0 kernel re-exports)
export * from '../types.js';
// Group C2: SSOT Geometry Core & Analytical Solvers
export * from '../engines/constructionCore.js';
export * from '../engines/geometryState.js';
export * from '../engines/geometryIntersections.js';
export * from '../engines/dependencyRecomputer.js';
export * from '../engines/perpendicularLine.js';
export * from '../engines/parallelLine.js';
export * from '../engines/angleBisector.js';
export * from '../engines/perpendicularBisector.js';
export * from '../engines/parametricAngleSolver.js';
export * from '../engines/invariants.js';
export * from '../engines/temporalObserver.js';
// Group C3: PGS-2D Zero-Trust Interchange Protocol
export * from '../engines/pgs/types.js';
export * from '../engines/pgs/pgsValidator.js';
export * from '../engines/pgs/pgsJsonCodec.js';
export * from '../engines/pgs/pgsProjector.js';
export * from '../engines/pgs/pgsReceiverVerifier.js';
export * from '../engines/pgs/pgsImporter.js';
// Group C4: Semantic Configuration Projector (GCM-01) & Research Core Models
export * from '../engines/configuration/types.js';
export * from '../engines/configuration/semanticQuantity.js';
export * from '../engines/configuration/semanticRelation.js';
export * from '../engines/configuration/configurationProjector.js';
export * from '../engines/research/types.js';
export * from '../engines/research/planeClone.js';
export * from '../engines/research/researchTypes.js';
export * from '../engines/research/experimentTypes.js';
export * from '../engines/research/researchGraphTypes.js';
export * from '../engines/research/canonicalRules.js';
export * from '../engines/research/constructionTrace.js';
export * from '../engines/research/derivedRelations.js';
export * from '../engines/research/observationModel.js';
export * from '../engines/research/researchGraph.js';
export * from '../engines/research/crossExperimentAnalyzer.js';
//# sourceMappingURL=index.js.map