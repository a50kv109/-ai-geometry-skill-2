import { FullGeometryState } from '../constructionCore.js';
import { ConfigurationViewOptions, GeometryConfigurationView } from './types.js';
/**
 * Pure function: Builds an immutable, unified GeometryConfigurationView DTO from existing geometry state.
 * Never mutates state or creates background storage.
 */
export declare function buildConfigurationView(state: FullGeometryState, options?: ConfigurationViewOptions): GeometryConfigurationView;
//# sourceMappingURL=configurationProjector.d.ts.map