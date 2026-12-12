// src/engines/viewport/semanticLayers.ts
// Pure, deterministic Semantic Geometry Layers & Presets Engine (STG-3).
// Invariants:
// 1. LayerVisibilityState is strictly separated from GeometryState, ViewportState, and SelectionState.
// 2. Toggling layer visibility or applying presets NEVER mutates mathematical models, kernel, history, or core invariants.
// 3. Hiding a layer only suppresses visual presentation on the canvas, preserving 100% of underlying data.

export type SemanticLayerGroupKey =
  | 'BASIC_GEOMETRY'
  | 'CONSTRUCTION_GEOMETRY'
  | 'COORDINATE_SYSTEM'
  | 'ANGULAR_ANALYTICS'
  | 'ANNOTATIONS';

export type LayerPreset = 'BASIC' | 'CONSTRUCTION' | 'ANALYSIS' | 'FULL';

export interface SemanticLayerVisibilityState {
  basicGeometry: boolean;
  constructionGeometry: boolean;
  coordinateSystem: boolean;
  angularAnalytics: boolean;
  annotations: boolean;
  activePreset: LayerPreset;
}

export const DEFAULT_SEMANTIC_LAYER_STATE: SemanticLayerVisibilityState = {
  basicGeometry: true,
  constructionGeometry: true,
  coordinateSystem: true,
  angularAnalytics: true,
  annotations: true,
  activePreset: 'FULL',
};

export interface SemanticGroupMeta {
  key: SemanticLayerGroupKey;
  id: string;
  titleKey: string;
  descKey: string;
}

export const SEMANTIC_LAYER_GROUPS: SemanticGroupMeta[] = [
  {
    key: 'BASIC_GEOMETRY',
    id: 'basicGeometry',
    titleKey: 'layers.basicGeometry',
    descKey: 'layers.basicGeometryDesc',
  },
  {
    key: 'CONSTRUCTION_GEOMETRY',
    id: 'constructionGeometry',
    titleKey: 'layers.constructionGeometry',
    descKey: 'layers.constructionGeometryDesc',
  },
  {
    key: 'COORDINATE_SYSTEM',
    id: 'coordinateSystem',
    titleKey: 'layers.coordinateSystem',
    descKey: 'layers.coordinateSystemDesc',
  },
  {
    key: 'ANGULAR_ANALYTICS',
    id: 'angularAnalytics',
    titleKey: 'layers.angularAnalytics',
    descKey: 'layers.angularAnalyticsDesc',
  },
  {
    key: 'ANNOTATIONS',
    id: 'annotations',
    titleKey: 'layers.annotations',
    descKey: 'layers.annotationsDesc',
  },
];

/**
 * Applies a layer preset to the visibility state.
 */
export function applyLayerPreset(
  state: SemanticLayerVisibilityState,
  preset: LayerPreset
): SemanticLayerVisibilityState {
  switch (preset) {
    case 'BASIC':
      return {
        basicGeometry: true,
        constructionGeometry: false,
        coordinateSystem: false,
        angularAnalytics: false,
        annotations: false,
        activePreset: 'BASIC',
      };
    case 'CONSTRUCTION':
      return {
        basicGeometry: true,
        constructionGeometry: true,
        coordinateSystem: false,
        angularAnalytics: false,
        annotations: false,
        activePreset: 'CONSTRUCTION',
      };
    case 'ANALYSIS':
      return {
        basicGeometry: true,
        constructionGeometry: true,
        coordinateSystem: true,
        angularAnalytics: true,
        annotations: false,
        activePreset: 'ANALYSIS',
      };
    case 'FULL':
    default:
      return {
        basicGeometry: true,
        constructionGeometry: true,
        coordinateSystem: true,
        angularAnalytics: true,
        annotations: true,
        activePreset: 'FULL',
      };
  }
}

/**
 * Toggles an individual semantic layer group visibility.
 * If manual toggles deviate from all preset definitions, activePreset is set to 'CUSTOM'.
 */
export function toggleSemanticLayer(
  state: SemanticLayerVisibilityState,
  key: SemanticLayerGroupKey
): SemanticLayerVisibilityState {
  const next = { ...state };
  switch (key) {
    case 'BASIC_GEOMETRY':
      next.basicGeometry = !next.basicGeometry;
      break;
    case 'CONSTRUCTION_GEOMETRY':
      next.constructionGeometry = !next.constructionGeometry;
      break;
    case 'COORDINATE_SYSTEM':
      next.coordinateSystem = !next.coordinateSystem;
      break;
    case 'ANGULAR_ANALYTICS':
      next.angularAnalytics = !next.angularAnalytics;
      break;
    case 'ANNOTATIONS':
      next.annotations = !next.annotations;
      break;
  }

  // Check if matches any standard preset
  const presets: LayerPreset[] = ['BASIC', 'CONSTRUCTION', 'ANALYSIS', 'FULL'];
  let matchedPreset: LayerPreset | 'CUSTOM' = 'CUSTOM';
  for (const p of presets) {
    const pState = applyLayerPreset(state, p);
    if (
      pState.basicGeometry === next.basicGeometry &&
      pState.constructionGeometry === next.constructionGeometry &&
      pState.coordinateSystem === next.coordinateSystem &&
      pState.angularAnalytics === next.angularAnalytics &&
      pState.annotations === next.annotations
    ) {
      matchedPreset = p;
      break;
    }
  }

  next.activePreset = matchedPreset as any;
  return next;
}

/**
 * Sanitizes and normalizes untrusted layer visibility state.
 */
export function sanitizeLayerVisibilityState(
  state?: Partial<SemanticLayerVisibilityState> | null
): SemanticLayerVisibilityState {
  if (!state) return DEFAULT_SEMANTIC_LAYER_STATE;
  const basicGeometry = state.basicGeometry ?? true;
  const constructionGeometry = state.constructionGeometry ?? true;
  const coordinateSystem = state.coordinateSystem ?? true;
  const angularAnalytics = state.angularAnalytics ?? true;
  const annotations = state.annotations ?? true;
  const activePreset =
    state.activePreset === 'BASIC' ||
    state.activePreset === 'CONSTRUCTION' ||
    state.activePreset === 'ANALYSIS' ||
    state.activePreset === 'FULL' ||
    (state.activePreset as any) === 'CUSTOM'
      ? state.activePreset
      : 'FULL';

  return {
    basicGeometry,
    constructionGeometry,
    coordinateSystem,
    angularAnalytics,
    annotations,
    activePreset,
  };
}
