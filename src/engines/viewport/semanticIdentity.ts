// src/engines/viewport/semanticIdentity.ts
// STG-5: Unified Semantic Identity, Interaction Model (Hover / Selection / Focus),
// Cartesian & Polar Projections, Layer Visibility Resolution, and Plane 1/2 Isolation.
//
// Invariants:
// 1. Zero GeometryState mutation, zero Kernel/Headless changes, zero History side effects.
// 2. SemanticId is plane-scoped (PLANE_1 vs PLANE_2) and strictly invariant under ViewportTransform.
// 3. Polar coordinates, central angles, inscribed angles, triangle interior angles, and arc measures
//    are projected with strict mathematical separation and NEVER conflated.
// 4. HoverState, SelectionState, and FocusState are independent states with explicit transitions.

import { ActiveHighlight, ScaleMode, VertexId } from '../../types';
import { FullGeometryState } from '../constructionCore';
import { computeGeometryBase, normalizeU } from '../geometryState';
import { ClassicalEngine } from '../classicalEngine';
import { PlaneId, Plane2WorkspaceState } from '../research/types';
import {
  SemanticLayerGroupKey,
  SemanticLayerVisibilityState,
  sanitizeLayerVisibilityState,
} from './semanticLayers';

export type SemanticPlaneScope = PlaneId | 'SHARED';

export type SemanticEntityKind =
  | 'vertex'
  | 'center'
  | 'side'
  | 'arc'
  | 'circle'
  | 'radius'
  | 'angle'
  | 'point'
  | 'segment'
  | 'line'
  | 'relation'
  | 'ratio';

export type SemanticId = string;

export interface ParsedSemanticId {
  readonly planeScope: SemanticPlaneScope;
  readonly kind: SemanticEntityKind;
  readonly localKey: string;
}

export type ViewSource =
  | 'canvas'
  | 'triangle_table'
  | 'arc_chord_table'
  | 'relation_map'
  | 'config_panel'
  | 'school_inventory'
  | 'textbook'
  | 'inspector';

export interface HoverState {
  readonly hoveredId: SemanticId | null;
  readonly sourceView: ViewSource | null;
}

export interface SelectionState {
  readonly selectedId: SemanticId | null;
  readonly sourceView: ViewSource | null;
}

export type FocusContext = 'inspector' | 'relation' | 'table' | 'canvas' | 'school';

export interface FocusState {
  readonly focusedId: SemanticId | null;
  readonly context: FocusContext | null;
}

export interface SemanticInteractionState {
  readonly hover: HoverState;
  readonly selection: SelectionState;
  readonly focus: FocusState;
}

export const DEFAULT_SEMANTIC_INTERACTION_STATE: SemanticInteractionState = {
  hover: { hoveredId: null, sourceView: null },
  selection: { selectedId: null, sourceView: null },
  focus: { focusedId: null, context: null },
};

const VALID_PLANE_SCOPES = new Set<SemanticPlaneScope>(['PLANE_1', 'PLANE_2', 'SHARED']);
const VALID_KINDS = new Set<SemanticEntityKind>([
  'vertex',
  'center',
  'side',
  'arc',
  'circle',
  'radius',
  'angle',
  'point',
  'segment',
  'line',
  'relation',
  'ratio',
]);

/**
 * Creates a deterministic, viewport-invariant, plane-scoped SemanticId.
 */
export function createSemanticId(
  planeScope: SemanticPlaneScope,
  kind: SemanticEntityKind,
  localKey: string
): SemanticId {
  const safeKey = String(localKey || '').trim();
  return `${planeScope}:${kind}:${safeKey}`;
}

/**
 * Parses a SemanticId into its plane scope, entity kind, and local key.
 */
export function parseSemanticId(id: SemanticId | null | undefined): ParsedSemanticId | null {
  if (!id || typeof id !== 'string') return null;
  const firstColon = id.indexOf(':');
  if (firstColon <= 0) return null;
  const secondColon = id.indexOf(':', firstColon + 1);
  if (secondColon <= firstColon + 1) return null;

  const planeScope = id.slice(0, firstColon) as SemanticPlaneScope;
  const kind = id.slice(firstColon + 1, secondColon) as SemanticEntityKind;
  const localKey = id.slice(secondColon + 1);

  if (!VALID_PLANE_SCOPES.has(planeScope) || !VALID_KINDS.has(kind) || !localKey) {
    return null;
  }

  return { planeScope, kind, localKey };
}

// ============================================================================
// Pure Interaction Transitions (Hover / Selection / Focus strictly separated)
// ============================================================================

export function setHoverEntity(
  state: SemanticInteractionState,
  hoveredId: SemanticId | null,
  sourceView: ViewSource | null = null
): SemanticInteractionState {
  if (
    state.hover.hoveredId === hoveredId &&
    state.hover.sourceView === (hoveredId ? sourceView : null)
  ) {
    return state;
  }
  return {
    ...state,
    hover: {
      hoveredId,
      sourceView: hoveredId ? sourceView : null,
    },
  };
}

export function selectSemanticEntity(
  state: SemanticInteractionState,
  selectedId: SemanticId | null,
  sourceView: ViewSource | null = null,
  options: { toggle?: boolean; syncFocus?: boolean; focusContext?: FocusContext } = {}
): SemanticInteractionState {
  const { toggle = false, syncFocus = true, focusContext } = options;
  const nextSelectedId =
    toggle && selectedId !== null && state.selection.selectedId === selectedId
      ? null
      : selectedId;

  const resolvedContext: FocusContext | null = nextSelectedId
    ? focusContext ??
      (sourceView === 'relation_map'
        ? 'relation'
        : sourceView === 'triangle_table' || sourceView === 'arc_chord_table'
        ? 'table'
        : sourceView === 'school_inventory'
        ? 'school'
        : sourceView === 'canvas'
        ? 'canvas'
        : 'inspector')
    : null;

  return {
    ...state,
    selection: {
      selectedId: nextSelectedId,
      sourceView: nextSelectedId ? sourceView : null,
    },
    focus: syncFocus
      ? {
          focusedId: nextSelectedId,
          context: resolvedContext,
        }
      : state.focus,
  };
}

export function focusSemanticEntity(
  state: SemanticInteractionState,
  focusedId: SemanticId | null,
  context: FocusContext | null = 'inspector'
): SemanticInteractionState {
  return {
    ...state,
    focus: {
      focusedId,
      context: focusedId ? context : null,
    },
  };
}

export function clearSelectionAndFocus(
  state: SemanticInteractionState
): SemanticInteractionState {
  return {
    ...state,
    selection: { selectedId: null, sourceView: null },
    focus: { focusedId: null, context: null },
  };
}

export function getEffectiveInspectionId(
  state: SemanticInteractionState
): SemanticId | null {
  return state.selection.selectedId ?? state.focus.focusedId ?? state.hover.hoveredId;
}

// ============================================================================
// Bidirectional Bridge: ActiveHighlight / GeometryState IDs / Config / School
// ============================================================================

export function resolveSemanticIdFromHighlight(
  highlight: ActiveHighlight,
  planeId: PlaneId
): SemanticId | null {
  if (!highlight) return null;
  switch (highlight.type) {
    case 'vertex':
      return createSemanticId(planeId, 'vertex', highlight.id);
    case 'side':
      return createSemanticId(planeId, 'side', highlight.id);
    case 'arc':
      return createSemanticId(planeId, 'arc', highlight.id);
    case 'center':
      return createSemanticId(planeId, 'center', 'O');
    case 'ratio':
      return createSemanticId('SHARED', 'ratio', highlight.kind);
  }
}

export function resolveSemanticIdFromGeometryId(
  entityId: string,
  state: FullGeometryState,
  planeId: PlaneId
): SemanticId | null {
  if (!entityId) return null;

  if (entityId === 'A' || entityId === 'B' || entityId === 'C') {
    return createSemanticId(planeId, 'vertex', entityId);
  }
  if (entityId === 'O') {
    return createSemanticId(planeId, 'center', 'O');
  }
  if (entityId === 'chord_AB' || entityId === 'AB') {
    return createSemanticId(planeId, 'side', 'AB');
  }
  if (entityId === 'chord_BC' || entityId === 'BC') {
    return createSemanticId(planeId, 'side', 'BC');
  }
  if (entityId === 'chord_CA' || entityId === 'CA') {
    return createSemanticId(planeId, 'side', 'CA');
  }
  if (entityId === 'arc_AB') {
    return createSemanticId(planeId, 'arc', 'AB');
  }
  if (entityId === 'arc_BC') {
    return createSemanticId(planeId, 'arc', 'BC');
  }
  if (entityId === 'arc_CA') {
    return createSemanticId(planeId, 'arc', 'CA');
  }
  if (entityId === 'base_circle') {
    return createSemanticId(planeId, 'circle', 'base_circle');
  }
  if (entityId === 'OA' || entityId === 'OB' || entityId === 'OC') {
    return createSemanticId(planeId, 'radius', entityId);
  }
  if (entityId.startsWith('rel_chord_arc_')) {
    const chordId = entityId.replace('rel_chord_arc_', '');
    if (chordId === 'chord_AB') return createSemanticId(planeId, 'side', 'AB');
    if (chordId === 'chord_BC') return createSemanticId(planeId, 'side', 'BC');
    if (chordId === 'chord_CA') return createSemanticId(planeId, 'side', 'CA');
    return createSemanticId(planeId, 'relation', entityId);
  }
  if (entityId.startsWith('rel_angle_')) {
    const arcKey = entityId.replace('rel_angle_arc_', '').replace('rel_angle_', '');
    if (arcKey === 'AB') return createSemanticId(planeId, 'angle', 'C');
    if (arcKey === 'BC') return createSemanticId(planeId, 'angle', 'A');
    if (arcKey === 'CA') return createSemanticId(planeId, 'angle', 'B');
    return createSemanticId(planeId, 'relation', entityId);
  }
  if (entityId === 'angle_A' || entityId === 'angle_B' || entityId === 'angle_C') {
    return createSemanticId(planeId, 'angle', entityId.replace('angle_', ''));
  }

  if (state.points[entityId]) {
    return createSemanticId(planeId, 'point', entityId);
  }
  if (state.segments[entityId]) {
    return createSemanticId(planeId, 'segment', entityId);
  }
  if (state.lines[entityId]) {
    return createSemanticId(planeId, 'line', entityId);
  }
  if (state.circles[entityId]) {
    return createSemanticId(planeId, 'circle', entityId);
  }

  return null;
}

/**
 * Converts a SemanticId back to an ActiveHighlight for Canvas/Table/RelationMap rendering
 * strictly within the target plane (never conflates Plane 1 and Plane 2).
 */
export function toActiveHighlight(
  semanticId: SemanticId | null,
  targetPlaneId: PlaneId
): ActiveHighlight {
  const parsed = parseSemanticId(semanticId);
  if (!parsed) return null;

  if (parsed.planeScope !== 'SHARED' && parsed.planeScope !== targetPlaneId) {
    return null;
  }

  switch (parsed.kind) {
    case 'vertex':
      if (parsed.localKey === 'A' || parsed.localKey === 'B' || parsed.localKey === 'C') {
        return { type: 'vertex', id: parsed.localKey };
      }
      return null;
    case 'angle':
      if (parsed.localKey === 'A' || parsed.localKey === 'B' || parsed.localKey === 'C') {
        return { type: 'vertex', id: parsed.localKey };
      }
      return null;
    case 'side':
      if (parsed.localKey === 'AB' || parsed.localKey === 'BC' || parsed.localKey === 'CA') {
        return { type: 'side', id: parsed.localKey };
      }
      return null;
    case 'arc':
      if (parsed.localKey === 'AB' || parsed.localKey === 'BC' || parsed.localKey === 'CA') {
        return { type: 'arc', id: parsed.localKey };
      }
      return null;
    case 'center':
      return { type: 'center' };
    case 'ratio':
      if (parsed.localKey === 'pi' || parsed.localKey === 'radian') {
        return { type: 'ratio', kind: parsed.localKey };
      }
      return null;
    default:
      return null;
  }
}

/**
 * Resolves the underlying FullGeometryState entity ID (used by SchoolContextPanel and SchoolObjectInventory).
 */
export function toGeometryEntityId(
  semanticId: SemanticId | null,
  targetPlaneId: PlaneId
): string | null {
  const parsed = parseSemanticId(semanticId);
  if (!parsed) return null;
  if (parsed.planeScope !== 'SHARED' && parsed.planeScope !== targetPlaneId) {
    return null;
  }

  switch (parsed.kind) {
    case 'vertex':
    case 'angle':
      return parsed.localKey;
    case 'center':
      return 'O';
    case 'side':
      return `chord_${parsed.localKey}`;
    case 'arc':
      return `chord_${parsed.localKey}`;
    case 'circle':
    case 'point':
    case 'segment':
    case 'line':
      return parsed.localKey;
    default:
      return null;
  }
}

/**
 * Resolves the matching ConfigurationRecord ID in GeometryConfigurationPanel (GCM-01).
 */
export function toConfigRecordId(
  semanticId: SemanticId | null,
  targetPlaneId: PlaneId
): string | null {
  const parsed = parseSemanticId(semanticId);
  if (!parsed) return null;
  if (parsed.planeScope !== 'SHARED' && parsed.planeScope !== targetPlaneId) {
    return null;
  }

  switch (parsed.kind) {
    case 'vertex':
      return parsed.localKey;
    case 'center':
      return 'O';
    case 'side':
      return `chord_${parsed.localKey}`;
    case 'arc':
      return `rel_chord_arc_chord_${parsed.localKey}`;
    case 'angle': {
      const oppArc =
        parsed.localKey === 'A' ? 'BC' : parsed.localKey === 'B' ? 'CA' : 'AB';
      return `rel_angle_arc_${oppArc}`;
    }
    case 'circle':
    case 'point':
    case 'segment':
    case 'line':
    case 'relation':
      return parsed.localKey;
    default:
      return null;
  }
}

/**
 * Checks whether a SemanticId directly selects a specific entity key within a view.
 */
export function isSemanticSelectedExact(
  selectedId: SemanticId | null,
  planeId: PlaneId,
  kind: SemanticEntityKind,
  localKey: string
): boolean {
  if (!selectedId) return false;
  return selectedId === createSemanticId(planeId, kind, localKey);
}

// ============================================================================
// Semantic Layer Visibility Check (STG-3 + STG-5 Section 6)
// ============================================================================

export interface SemanticVisibilityStatus {
  readonly visibleOnCanvas: boolean;
  readonly layerGroup: SemanticLayerGroupKey;
  readonly hiddenByLayer: boolean;
  readonly wrongPlane: boolean;
}

export function getSemanticEntityLayerGroup(
  parsed: ParsedSemanticId,
  state: FullGeometryState
): SemanticLayerGroupKey {
  switch (parsed.kind) {
    case 'vertex':
    case 'center':
    case 'side':
      return 'BASIC_GEOMETRY';
    case 'circle':
      if (parsed.localKey === 'base_circle' || state.circles[parsed.localKey]?.isBaseCircumcircle) {
        return 'BASIC_GEOMETRY';
      }
      return 'CONSTRUCTION_GEOMETRY';
    case 'arc':
    case 'radius':
    case 'angle':
    case 'ratio':
    case 'relation':
      return 'ANGULAR_ANALYTICS';
    case 'point':
    case 'segment':
    case 'line':
      if (
        parsed.localKey === 'A' ||
        parsed.localKey === 'B' ||
        parsed.localKey === 'C' ||
        parsed.localKey === 'O' ||
        parsed.localKey.startsWith('chord_')
      ) {
        return 'BASIC_GEOMETRY';
      }
      return 'CONSTRUCTION_GEOMETRY';
  }
}

export function isSemanticEntityVisibleOnCanvas(
  semanticId: SemanticId | null,
  state: FullGeometryState,
  layerState: Partial<SemanticLayerVisibilityState> | null | undefined,
  activePlane: PlaneId,
  overlayEnabled: boolean = false
): SemanticVisibilityStatus {
  const safeLayers = sanitizeLayerVisibilityState(layerState);
  const parsed = parseSemanticId(semanticId);
  if (!parsed) {
    return {
      visibleOnCanvas: false,
      layerGroup: 'BASIC_GEOMETRY',
      hiddenByLayer: false,
      wrongPlane: false,
    };
  }

  const wrongPlane =
    parsed.planeScope !== 'SHARED' &&
    parsed.planeScope !== activePlane &&
    !overlayEnabled;

  const layerGroup = getSemanticEntityLayerGroup(parsed, state);
  let layerVisible = true;
  switch (layerGroup) {
    case 'BASIC_GEOMETRY':
      layerVisible = safeLayers.basicGeometry;
      break;
    case 'CONSTRUCTION_GEOMETRY':
      layerVisible = safeLayers.constructionGeometry;
      break;
    case 'COORDINATE_SYSTEM':
      layerVisible = safeLayers.coordinateSystem;
      break;
    case 'ANGULAR_ANALYTICS':
      layerVisible = safeLayers.angularAnalytics;
      break;
    case 'ANNOTATIONS':
      layerVisible = safeLayers.annotations;
      break;
  }

  return {
    visibleOnCanvas: layerVisible && !wrongPlane,
    layerGroup,
    hiddenByLayer: !layerVisible,
    wrongPlane,
  };
}

// ============================================================================
// Cartesian & Polar Projection (STG-5 Section 5 — Zero State Duplication)
// ============================================================================

export interface SemanticCartesianProjection {
  readonly xModel: number;
  readonly yModel: number;
  readonly xMm: number;
  readonly yMm: number;
}

export interface SemanticPolarProjection {
  readonly distanceFromCenterModel: number;
  readonly distanceFromCenterMm: number;
  readonly polarDirectionDeg: number; // Extrinsic direction from +X CCW [0, 360)
  readonly polarDirectionRad: number; // [0, 2π)
  readonly u?: number; // Cyclic parameter on base circle [0, 1)
}

export interface SemanticAngleMeasures {
  readonly polarDirectionDeg?: number; // Extrinsic coordinate direction [0, 360)
  readonly triangleInteriorAngleDeg?: number; // Inscribed internal angle ∠V of △ABC
  readonly oppositeArcDeg?: number; // Opposite arc angular measure
  readonly centralAngleDeg?: number; // Central angle subtending arc
  readonly arcFraction?: number; // Proportion of full circle [0, 1)
}

export interface SemanticEntityProjection {
  readonly semanticId: SemanticId;
  readonly planeScope: SemanticPlaneScope;
  readonly kind: SemanticEntityKind;
  readonly localKey: string;
  readonly title: string;
  readonly subtitle: string;
  readonly portableId?: string;
  readonly existsInState: boolean;
  readonly cartesian?: SemanticCartesianProjection;
  readonly polar?: SemanticPolarProjection;
  readonly angles?: SemanticAngleMeasures;
  readonly metric?: {
    readonly lengthModel?: number;
    readonly lengthMm?: number;
    readonly radiusModel?: number;
    readonly radiusMm?: number;
    readonly circumferenceMm?: number;
    readonly areaMm2?: number;
    readonly isDiameter?: boolean;
  };
  readonly relations: readonly string[];
  readonly visibility: SemanticVisibilityStatus;
}

const sharedClassicalEngine = new ClassicalEngine();

function oppositeSideOfVertex(v: VertexId): 'BC' | 'CA' | 'AB' {
  return v === 'A' ? 'BC' : v === 'B' ? 'CA' : 'AB';
}

function oppositeVertexOfSide(side: 'AB' | 'BC' | 'CA'): VertexId {
  return side === 'AB' ? 'C' : side === 'BC' ? 'A' : 'B';
}

/**
 * Pure, read-only projection of a SemanticId onto a FullGeometryState.
 * Computes Cartesian (X/Y), Polar (r, θ), and distinct angular measures on-the-fly
 * without duplicating or mutating GeometryState.
 */
export function projectSemanticEntity(
  semanticId: SemanticId | null,
  plane1State: FullGeometryState,
  plane2Workspace: Plane2WorkspaceState | null,
  activePlane: PlaneId,
  scale: number,
  layerState: Partial<SemanticLayerVisibilityState> | null | undefined,
  options: { scaleMode?: ScaleMode; overlayEnabled?: boolean } = {}
): SemanticEntityProjection | null {
  const parsed = parseSemanticId(semanticId);
  if (!parsed) return null;

  const targetState =
    parsed.planeScope === 'PLANE_2' && plane2Workspace
      ? plane2Workspace.geometryState
      : plane1State;

  const targetExistsForPlane =
    parsed.planeScope === 'SHARED' ||
    parsed.planeScope === 'PLANE_1' ||
    (parsed.planeScope === 'PLANE_2' && plane2Workspace !== null);

  const visibility = isSemanticEntityVisibleOnCanvas(
    semanticId,
    targetState,
    layerState,
    activePlane,
    Boolean(options.overlayEnabled)
  );

  if (!targetExistsForPlane) {
    return {
      semanticId: semanticId!,
      planeScope: parsed.planeScope,
      kind: parsed.kind,
      localKey: parsed.localKey,
      title: `${parsed.kind} ${parsed.localKey}`,
      subtitle: 'Объект недоступен в текущей плоскости',
      existsInState: false,
      relations: [],
      visibility,
    };
  }

  const R = Number.isFinite(targetState.R) && targetState.R > 0 ? targetState.R : 100;
  const geoBase = computeGeometryBase(targetState.pointsU, R);
  const engineRes = sharedClassicalEngine.compute(targetState.pointsU, R);
  const registry = parsed.planeScope === 'PLANE_2' ? plane2Workspace?.identityRegistry : undefined;

  // Helper to build Cartesian & Polar projections for any 2D point around center O(0,0)
  const buildPointProjections = (xModel: number, yModel: number, uVal?: number) => {
    const dist = Math.hypot(xModel, yModel);
    const angleRadRaw = Math.atan2(yModel, xModel);
    const angleRad = angleRadRaw < 0 ? angleRadRaw + 2 * Math.PI : angleRadRaw;
    const angleDeg = (angleRad * 180) / Math.PI;
    const uNorm = uVal !== undefined ? normalizeU(uVal) : normalizeU(angleRad / (2 * Math.PI));

    return {
      cartesian: {
        xModel,
        yModel,
        xMm: xModel * scale,
        yMm: yModel * scale,
      },
      polar: {
        distanceFromCenterModel: dist,
        distanceFromCenterMm: dist * scale,
        polarDirectionDeg: angleDeg,
        polarDirectionRad: angleRad,
        u: uNorm,
      },
    };
  };

  switch (parsed.kind) {
    case 'vertex': {
      const vId = parsed.localKey as VertexId;
      const pt = targetState.points[vId];
      const baseV = geoBase.vertices.find((v) => v.id === vId);
      if (!pt && !baseV) {
        return {
          semanticId: semanticId!,
          planeScope: parsed.planeScope,
          kind: parsed.kind,
          localKey: parsed.localKey,
          title: `Вершина ${vId}`,
          subtitle: 'Не найдена',
          existsInState: false,
          relations: [],
          visibility,
        };
      }
      const x = pt ? pt.x : baseV!.x;
      const y = pt ? pt.y : baseV!.y;
      const u = pt?.u ?? baseV?.u ?? 0;
      const proj = buildPointProjections(x, y, u);
      const oppSide = oppositeSideOfVertex(vId);
      const oppArcFrac = engineRes.arcs[oppSide];
      const oppArcDeg = oppArcFrac * 360;
      const interiorAngle =
        engineRes.anglesValid === false || engineRes.classification === 'degenerate'
          ? undefined
          : engineRes.angles[vId];

      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'vertex',
        localKey: vId,
        title: `Вершина ${vId}`,
        subtitle: `Базовая вершина треугольника ABC (${parsed.planeScope === 'PLANE_2' ? 'Plane 2' : 'Plane 1'})`,
        portableId: registry?.[vId]?.portableId ?? `pt_${vId}`,
        existsInState: true,
        cartesian: proj.cartesian,
        polar: proj.polar,
        angles: {
          polarDirectionDeg: proj.polar.polarDirectionDeg,
          triangleInteriorAngleDeg: interiorAngle,
          oppositeArcDeg: oppArcDeg,
          centralAngleDeg: oppArcDeg,
          arcFraction: oppArcFrac,
        },
        metric: {
          radiusModel: R,
          radiusMm: R * scale,
        },
        relations: [
          `∠${vId} (внутр.) = ½ · Дуга ${oppSide} (${oppArcDeg.toFixed(1)}°)`,
          `Противоположная хорда: ${oppSide} (${(engineRes.chords[oppSide] * scale).toFixed(1)} мм)`,
          `Радиус O${vId} = ${(R * scale).toFixed(1)} мм`,
        ],
        visibility,
      };
    }

    case 'angle': {
      const vId = parsed.localKey as VertexId;
      const oppSide = oppositeSideOfVertex(vId);
      const oppArcFrac = engineRes.arcs[oppSide];
      const oppArcDeg = oppArcFrac * 360;
      const interiorAngle =
        engineRes.anglesValid === false || engineRes.classification === 'degenerate'
          ? undefined
          : engineRes.angles[vId];
      const baseV = geoBase.vertices.find((v) => v.id === vId);
      const proj = baseV ? buildPointProjections(baseV.x, baseV.y, baseV.u) : undefined;

      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'angle',
        localKey: vId,
        title: `Вписанный угол ∠${vId}`,
        subtitle: `Опирается на дугу ${oppSide}`,
        portableId: `angle_${vId}`,
        existsInState: true,
        cartesian: proj?.cartesian,
        polar: proj?.polar,
        angles: {
          polarDirectionDeg: proj?.polar.polarDirectionDeg,
          triangleInteriorAngleDeg: interiorAngle,
          oppositeArcDeg: oppArcDeg,
          centralAngleDeg: oppArcDeg,
          arcFraction: oppArcFrac,
        },
        relations: [
          interiorAngle !== undefined
            ? `∠${vId} = ${interiorAngle.toFixed(1)}° = ½ · ${oppArcDeg.toFixed(1)}°`
            : `Угол ∠${vId} вырожден`,
          `Противоположная сторона: ${oppSide}`,
        ],
        visibility,
      };
    }

    case 'center': {
      const ptO = targetState.points['O'];
      const x = ptO?.x ?? 0;
      const y = ptO?.y ?? 0;
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'center',
        localKey: 'O',
        title: 'Центр окружности O',
        subtitle: engineRes.centerPositionDesc,
        portableId: registry?.['O']?.portableId ?? 'pt_O',
        existsInState: true,
        cartesian: { xModel: x, yModel: y, xMm: x * scale, yMm: y * scale },
        polar: {
          distanceFromCenterModel: 0,
          distanceFromCenterMm: 0,
          polarDirectionDeg: 0,
          polarDirectionRad: 0,
        },
        metric: {
          radiusModel: R,
          radiusMm: R * scale,
        },
        relations: [
          `OA = OB = OC = R = ${(R * scale).toFixed(1)} мм`,
          `Класс треугольника: ${engineRes.classificationName}`,
        ],
        visibility,
      };
    }

    case 'side': {
      const sideKey = parsed.localKey as 'AB' | 'BC' | 'CA';
      const segId = `chord_${sideKey}`;
      const seg = targetState.segments[segId];
      const oppVertex = oppositeVertexOfSide(sideKey);
      const p1Id = sideKey[0] as VertexId;
      const p2Id = sideKey[1] as VertexId;
      const pt1 = targetState.points[p1Id];
      const pt2 = targetState.points[p2Id];
      const lengthModel = seg?.length ?? engineRes.chords[sideKey];
      const arcFrac = engineRes.arcs[sideKey];
      const arcDeg = arcFrac * 360;
      const isDiameter = Math.abs(arcFrac - 0.5) < 0.008;

      let midpointProj;
      if (pt1 && pt2) {
        midpointProj = buildPointProjections((pt1.x + pt2.x) / 2, (pt1.y + pt2.y) / 2);
      }

      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'side',
        localKey: sideKey,
        title: `Сторона (хорда) ${sideKey}`,
        subtitle: isDiameter ? 'Диаметр окружности (D = 2R)' : 'Хорда описанной окружности',
        portableId: registry?.[segId]?.portableId ?? `edge_${sideKey}`,
        existsInState: true,
        cartesian: midpointProj?.cartesian,
        polar: midpointProj?.polar,
        angles: {
          oppositeArcDeg: arcDeg,
          centralAngleDeg: arcDeg,
          triangleInteriorAngleDeg:
            engineRes.anglesValid !== false ? engineRes.angles[oppVertex] : undefined,
          arcFraction: arcFrac,
        },
        metric: {
          lengthModel,
          lengthMm: lengthModel * scale,
          isDiameter,
        },
        relations: [
          `Стягивает дугу ${sideKey}: ${arcDeg.toFixed(1)}°`,
          `Напротив вершины ${oppVertex} (∠${oppVertex})`,
          `Формула хорды: 2R · sin(${(arcDeg / 2).toFixed(1)}°) = ${(lengthModel * scale).toFixed(1)} мм`,
        ],
        visibility,
      };
    }

    case 'arc': {
      const arcKey = parsed.localKey as 'AB' | 'BC' | 'CA';
      const arcInfo = geoBase.arcs[arcKey];
      const arcFrac = arcInfo.fraction;
      const arcDeg = arcInfo.deg;
      const arcRad = arcFrac * 2 * Math.PI;
      const arcLengthModel = R * arcRad;
      const oppVertex = arcInfo.oppositeVertexId;

      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'arc',
        localKey: arcKey,
        title: `Дуга ${arcKey}`,
        subtitle: arcInfo.isDiameter ? 'Полуокружность (180°)' : `Дуга окружности (${arcInfo.fractionFormatted})`,
        portableId: `arc_${arcKey}`,
        existsInState: true,
        angles: {
          oppositeArcDeg: arcDeg,
          centralAngleDeg: arcDeg,
          triangleInteriorAngleDeg:
            engineRes.anglesValid !== false ? engineRes.angles[oppVertex] : undefined,
          arcFraction: arcFrac,
        },
        metric: {
          lengthModel: arcLengthModel,
          lengthMm: arcLengthModel * scale,
          radiusModel: R,
          radiusMm: R * scale,
          isDiameter: arcInfo.isDiameter,
        },
        relations: [
          `Центральный угол: ${arcDeg.toFixed(1)}° (${arcRad.toFixed(2)} рад)`,
          `Стягивается хордой ${arcKey} (${(engineRes.chords[arcKey] * scale).toFixed(1)} мм)`,
          `Вписанный угол ∠${oppVertex} = ½ · ${arcDeg.toFixed(1)}°`,
        ],
        visibility,
      };
    }

    case 'radius': {
      const vId = parsed.localKey.replace('O', '') as VertexId;
      const pt = targetState.points[vId];
      const proj = pt ? buildPointProjections(pt.x, pt.y, pt.u) : undefined;
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'radius',
        localKey: parsed.localKey,
        title: `Радиус O${vId}`,
        subtitle: `Отрезок от центра O к вершине ${vId}`,
        portableId: `radius_O${vId}`,
        existsInState: Boolean(pt),
        cartesian: proj?.cartesian,
        polar: proj?.polar,
        angles: proj ? { polarDirectionDeg: proj.polar.polarDirectionDeg } : undefined,
        metric: {
          lengthModel: R,
          lengthMm: R * scale,
          radiusModel: R,
          radiusMm: R * scale,
        },
        relations: [`|O${vId}| = R = ${(R * scale).toFixed(1)} мм`],
        visibility,
      };
    }

    case 'circle': {
      const circ = targetState.circles[parsed.localKey];
      if (!circ) {
        return {
          semanticId: semanticId!,
          planeScope: parsed.planeScope,
          kind: 'circle',
          localKey: parsed.localKey,
          title: `Окружность ${parsed.localKey}`,
          subtitle: 'Не найдена в модели',
          existsInState: false,
          relations: [],
          visibility,
        };
      }
      const center = targetState.points[circ.centerId];
      const rMm = circ.radius * scale;
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'circle',
        localKey: circ.id,
        title: circ.isBaseCircumcircle
          ? 'Описанная окружность ω'
          : `Окружность (${circ.centerId})`,
        subtitle: circ.isBaseCircumcircle
          ? 'Базовая окружность, проходящая через A, B, C'
          : 'Построенная окружность',
        portableId: registry?.[circ.id]?.portableId ?? (circ.isBaseCircumcircle ? 'circle_circumcircle' : circ.id),
        existsInState: true,
        cartesian: center
          ? {
              xModel: center.x,
              yModel: center.y,
              xMm: center.x * scale,
              yMm: center.y * scale,
            }
          : undefined,
        metric: {
          radiusModel: circ.radius,
          radiusMm: rMm,
          circumferenceMm: 2 * Math.PI * rMm,
          areaMm2: Math.PI * rMm * rMm,
        },
        relations: [
          `Центр: ${circ.centerId}, R = ${rMm.toFixed(1)} мм`,
          `Длина окружности: L = ${(2 * Math.PI * rMm).toFixed(1)} мм`,
        ],
        visibility,
      };
    }

    case 'point': {
      const pt = targetState.points[parsed.localKey];
      if (!pt) {
        return {
          semanticId: semanticId!,
          planeScope: parsed.planeScope,
          kind: 'point',
          localKey: parsed.localKey,
          title: `Точка ${parsed.localKey}`,
          subtitle: 'Не найдена в модели',
          existsInState: false,
          relations: [],
          visibility,
        };
      }
      const proj = buildPointProjections(pt.x, pt.y, pt.u);
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'point',
        localKey: pt.id,
        title: `Точка ${pt.name}`,
        subtitle: pt.onCircle ? 'Точка на окружности' : 'Построенная точка',
        portableId: registry?.[pt.id]?.portableId ?? pt.id,
        existsInState: true,
        cartesian: proj.cartesian,
        polar: proj.polar,
        angles: {
          polarDirectionDeg: proj.polar.polarDirectionDeg,
        },
        relations: [
          `Расстояние до центра O: ${proj.polar.distanceFromCenterMm.toFixed(1)} мм`,
          `Полярное направление: ${proj.polar.polarDirectionDeg.toFixed(1)}°`,
        ],
        visibility,
      };
    }

    case 'segment': {
      const seg = targetState.segments[parsed.localKey];
      if (!seg) {
        return {
          semanticId: semanticId!,
          planeScope: parsed.planeScope,
          kind: 'segment',
          localKey: parsed.localKey,
          title: `Отрезок ${parsed.localKey}`,
          subtitle: 'Не найден в модели',
          existsInState: false,
          relations: [],
          visibility,
        };
      }
      const p1 = targetState.points[seg.p1Id];
      const p2 = targetState.points[seg.p2Id];
      const p1Name = p1?.name || seg.p1Id;
      const p2Name = p2?.name || seg.p2Id;
      const midpoint = p1 && p2 ? buildPointProjections((p1.x + p2.x) / 2, (p1.y + p2.y) / 2) : undefined;
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'segment',
        localKey: seg.id,
        title: `Отрезок ${p1Name}${p2Name}`,
        subtitle: seg.provenance ? `Построен (${seg.provenance.macroType})` : 'Построенный отрезок',
        portableId: registry?.[seg.id]?.portableId ?? seg.id,
        existsInState: true,
        cartesian: midpoint?.cartesian,
        polar: midpoint?.polar,
        metric: {
          lengthModel: seg.length,
          lengthMm: seg.length * scale,
        },
        relations: [
          `Концы: ${p1Name} и ${p2Name}`,
          `Длина: ${(seg.length * scale).toFixed(1)} мм`,
        ],
        visibility,
      };
    }

    case 'line': {
      const line = targetState.lines[parsed.localKey];
      if (!line) {
        return {
          semanticId: semanticId!,
          planeScope: parsed.planeScope,
          kind: 'line',
          localKey: parsed.localKey,
          title: `Прямая ${parsed.localKey}`,
          subtitle: 'Не найдена в модели',
          existsInState: false,
          relations: [],
          visibility,
        };
      }
      const p1 = targetState.points[line.p1Id];
      const p2 = targetState.points[line.p2Id];
      const p1Name = p1?.name || line.p1Id;
      const p2Name = p2?.name || line.p2Id;
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: 'line',
        localKey: line.id,
        title: `Прямая (${p1Name}${p2Name})`,
        subtitle: line.provenance ? `Макрос: ${line.provenance.macroType}` : 'Бесконечная прямая',
        portableId: registry?.[line.id]?.portableId ?? line.id,
        existsInState: true,
        relations: [`Проходит через ${p1Name} и ${p2Name}`],
        visibility,
      };
    }

    case 'ratio': {
      const isPi = parsed.localKey === 'pi';
      return {
        semanticId: semanticId!,
        planeScope: 'SHARED',
        kind: 'ratio',
        localKey: parsed.localKey,
        title: isPi ? 'Отношение π = C / D' : 'Радиан: s = R',
        subtitle: 'Математическая константа окружности (общая для обеих плоскостей)',
        existsInState: true,
        relations: isPi
          ? [`C = 2πR = ${(2 * Math.PI * R * scale).toFixed(1)} мм`, `D = ${(2 * R * scale).toFixed(1)} мм`]
          : [`1 рад ≈ 57.2958°`, `Длина дуги = R = ${(R * scale).toFixed(1)} мм`],
        visibility,
      };
    }

    default:
      return {
        semanticId: semanticId!,
        planeScope: parsed.planeScope,
        kind: parsed.kind,
        localKey: parsed.localKey,
        title: `${parsed.kind}: ${parsed.localKey}`,
        subtitle: 'Семантическая сущность',
        existsInState: true,
        relations: [],
        visibility,
      };
  }
}

/**
 * Computes the normalized cyclic midpoint u in [0, 1) for each arc key ('AB', 'BC', 'CA')
 * strictly following the cyclically sorted vertex order (`geo.sorted`) used when drawing
 * colored arc segments on the circle. Prevents inverted pill placement when vertices
 * are permuted cyclically (e.g. A=0.6, B=0.1, C=0.8).
 */
export function computeSortedArcMidpointsU(
  sortedVertices: readonly { id: VertexId; u: number }[]
): Record<'AB' | 'BC' | 'CA', number> {
  const result: Record<'AB' | 'BC' | 'CA', number> = {
    AB: 0,
    BC: 0,
    CA: 0,
  };
  if (sortedVertices.length < 3) return result;

  for (let i = 0; i < 3; i++) {
    const v1 = sortedVertices[i];
    const v2 = sortedVertices[(i + 1) % 3];
    const pair = [v1.id, v2.id].sort().join('') as 'AB' | 'BC' | 'AC';
    const key = pair === 'AC' ? 'CA' : pair;
    let uEnd = v2.u;
    if (uEnd < v1.u) uEnd += 1;
    result[key] = normalizeU((v1.u + uEnd) / 2);
  }

  return result;
}

