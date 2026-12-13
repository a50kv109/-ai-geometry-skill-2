import { FullGeometryState } from '../constructionCore.js';
import { TriangleResearchSession, PortableIdentityMapping } from './types.js';
/**
  Deeply clones a FullGeometryState without shared mutable references.
 */
export declare function deepCloneGeometryState(source: FullGeometryState): FullGeometryState;
/**
 * Builds initial identity registry for a cloned state from Plane 1
 */
export declare function buildIdentityRegistryForState(state: FullGeometryState, source: 'cloned_from_plane1' | 'imported' | 'agent_created'): Record<string, PortableIdentityMapping>;
/**
 * Clones Plane 1 into Plane 2 within a Research Session.
 */
export declare function clonePlane1ToPlane2(session: TriangleResearchSession): TriangleResearchSession;
//# sourceMappingURL=planeClone.d.ts.map