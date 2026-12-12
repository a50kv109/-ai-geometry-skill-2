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
export * from './version';

// Platform-agnostic Research Port & ACP UI status contracts
export * from './researchPort';

// Group C1: Core geometric types (0 kernel re-exports)
export * from '../types';

// Group C2: SSOT Geometry Core & Analytical Solvers
export * from '../engines/constructionCore';
export * from '../engines/geometryState';
export * from '../engines/geometryIntersections';
export * from '../engines/dependencyRecomputer';
export * from '../engines/perpendicularLine';
export * from '../engines/parallelLine';
export * from '../engines/angleBisector';
export * from '../engines/perpendicularBisector';
export * from '../engines/parametricAngleSolver';
export * from '../engines/invariants';
export * from '../engines/temporalObserver';

// Group C3: PGS-2D Zero-Trust Interchange Protocol
export * from '../engines/pgs/types';
export * from '../engines/pgs/pgsValidator';
export * from '../engines/pgs/pgsJsonCodec';
export * from '../engines/pgs/pgsProjector';
export * from '../engines/pgs/pgsReceiverVerifier';
export * from '../engines/pgs/pgsImporter';

// Group C4: Semantic Configuration Projector (GCM-01) & Research Core Models
export * from '../engines/configuration/types';
export * from '../engines/configuration/semanticQuantity';
export * from '../engines/configuration/semanticRelation';
export * from '../engines/configuration/configurationProjector';
export * from '../engines/research/types';
export * from '../engines/research/planeClone';
export * from '../engines/research/researchTypes';
export * from '../engines/research/experimentTypes';
export * from '../engines/research/researchGraphTypes';
export * from '../engines/research/canonicalRules';
export * from '../engines/research/constructionTrace';
export * from '../engines/research/derivedRelations';
export * from '../engines/research/observationModel';
export * from '../engines/research/researchGraph';
export * from '../engines/research/crossExperimentAnalyzer';
