// src/engines/viewport/viewportTransform.ts
// Pure, deterministic ViewportTransform infrastructure for Geometry Stand (STG-1).
// Invariants:
// 1. GeometryState ≠ ViewportState: pan, zoom, AutoFit, and resize NEVER mutate mathematical state.
// 2. Isotropic scaling (scaleX === scaleY) preserves true circular geometry under any container aspect ratio.
// 3. Single coordinate truth: delegates directly to canonical modelToScreen / screenToModel in constructionCore.ts.

import {
  FullGeometryState,
  modelToScreen,
  screenToModel,
} from '../constructionCore';
import { GEOMETRY_MIN_ABSOLUTE_TOLERANCE } from '../geometryIntersections';

export const MIN_VIEWPORT_ZOOM = 0.2;
export const MAX_VIEWPORT_ZOOM = 20.0;

export interface ViewportState {
  /** Isotropic zoom multiplier relative to default container fit (1.0 = default fit) */
  zoom: number;
  /** Screen-space horizontal pan offset of model origin O(0,0) from viewport center (px) */
  panX: number;
  /** Screen-space vertical pan offset of model origin O(0,0) from viewport center (px) */
  panY: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface ViewportTransform {
  width: number;
  height: number;
  /** Screen X of model origin O(0, 0) */
  centerX: number;
  /** Screen Y of model origin O(0, 0) */
  centerY: number;
  /** Effective screen radius of base circle R in px */
  renderRadius: number;
  /** Uniform isotropic scale in screen px per 1 model unit (renderRadius / R) */
  pixelsPerModelUnit: number;
  /** Positive model reference radius R */
  R: number;
  /** System rotation around O in radians */
  rotationRad: number;
  /** Normalized viewport parameters */
  viewport: ViewportState;
}

export const DEFAULT_VIEWPORT_STATE: ViewportState = {
  zoom: 1,
  panX: 0,
  panY: 0,
};

/**
 * Clamps zoom strictly to positive finite bounds [minZoom, maxZoom].
 */
export function clampViewportZoom(
  zoom: number,
  minZoom: number = MIN_VIEWPORT_ZOOM,
  maxZoom: number = MAX_VIEWPORT_ZOOM
): number {
  const safeMin = Number.isFinite(minZoom) && minZoom > 0 ? minZoom : MIN_VIEWPORT_ZOOM;
  const safeMax = Number.isFinite(maxZoom) && maxZoom >= safeMin ? maxZoom : MAX_VIEWPORT_ZOOM;
  if (!Number.isFinite(zoom) || zoom <= 0) {
    return 1;
  }
  return Math.min(safeMax, Math.max(safeMin, zoom));
}

/**
 * Normalizes any partial/untrusted ViewportState into valid finite parameters.
 */
export function sanitizeViewportState(state?: Partial<ViewportState> | null): ViewportState {
  const zoom = clampViewportZoom(state?.zoom ?? 1);
  const panX = state?.panX !== undefined && Number.isFinite(state.panX) ? state.panX : 0;
  const panY = state?.panY !== undefined && Number.isFinite(state.panY) ? state.panY : 0;
  return { zoom, panX, panY };
}

/**
 * Computes baseline screen radius for zoom = 1.0 given container dimensions.
 * Guarantees comfortable room for protractor & rotation handle while adapting cleanly to small containers.
 */
export function computeBaseFitRadius(width: number, height: number): number {
  const safeW = Number.isFinite(width) && width > 0 ? width : 480;
  const safeH = Number.isFinite(height) && height > 0 ? height : 480;
  return Math.max(40, Math.min(safeW, safeH) * 0.35);
}

/**
 * Builds the single authoritative ViewportTransform for both rendering and pointer hit-testing.
 */
export function createViewportTransform(
  size: ViewportSize,
  R: number,
  rotationRad: number,
  viewport: Partial<ViewportState> = DEFAULT_VIEWPORT_STATE
): ViewportTransform {
  const width = Number.isFinite(size.width) && size.width > 0 ? size.width : 480;
  const height = Number.isFinite(size.height) && size.height > 0 ? size.height : 480;
  const safeR = Number.isFinite(R) && R > GEOMETRY_MIN_ABSOLUTE_TOLERANCE ? R : 100;
  const safeRot = Number.isFinite(rotationRad) ? rotationRad : 0;
  const safeViewport = sanitizeViewportState(viewport);

  const baseRadius = computeBaseFitRadius(width, height);
  const renderRadius = baseRadius * safeViewport.zoom;
  const pixelsPerModelUnit = renderRadius / safeR;

  return {
    width,
    height,
    centerX: width / 2 + safeViewport.panX,
    centerY: height / 2 + safeViewport.panY,
    renderRadius,
    pixelsPerModelUnit,
    R: safeR,
    rotationRad: safeRot,
    viewport: safeViewport,
  };
}

/**
 * Unified model -> screen coordinate projection using ViewportTransform.
 * Delegates directly to canonical modelToScreen in constructionCore.ts.
 */
export function viewportModelToScreen(
  modelPt: { x: number; y: number },
  transform: ViewportTransform
): { x: number; y: number } {
  return modelToScreen(
    modelPt,
    transform.centerX,
    transform.centerY,
    transform.renderRadius,
    transform.R,
    transform.rotationRad
  );
}

/**
 * Unified screen -> model inverse projection using ViewportTransform.
 * Delegates directly to canonical screenToModel in constructionCore.ts.
 */
export function viewportScreenToModel(
  screenPt: { x: number; y: number },
  transform: ViewportTransform
): { x: number; y: number } {
  return screenToModel(
    screenPt,
    transform.centerX,
    transform.centerY,
    transform.renderRadius,
    transform.R,
    transform.rotationRad
  );
}

/**
 * Projects an angle parameter u in [0, 1) on circle C(O, radius) through the unified modelToScreen transform.
 * Ensures base vertices A, B, C and overlay vertices use the exact same transform as School constructions.
 */
export function viewportCircleParamToScreen(
  u: number,
  circleRadiusModel: number,
  transform: ViewportTransform
): { x: number; y: number; angle: number } {
  const safeU = Number.isFinite(u) ? u : 0;
  const r = Number.isFinite(circleRadiusModel) && circleRadiusModel > 0 ? circleRadiusModel : transform.R;
  const theta = safeU * 2 * Math.PI;
  const modelPt = {
    x: r * Math.cos(theta),
    y: r * Math.sin(theta),
  };
  const screenPt = viewportModelToScreen(modelPt, transform);
  return {
    x: screenPt.x,
    y: screenPt.y,
    angle: theta + transform.rotationRad,
  };
}

/**
 * Isotropic distance conversion: model units -> screen pixels.
 */
export function viewportDistanceModelToScreen(
  modelDistance: number,
  transform: ViewportTransform
): number {
  if (!Number.isFinite(modelDistance)) return 0;
  return modelDistance * transform.pixelsPerModelUnit;
}

/**
 * Isotropic distance conversion: screen pixels -> model units.
 * Used to keep pointer snap / hit thresholds ergonomic regardless of zoom or model scale R.
 */
export function viewportDistanceScreenToModel(
  screenDistance: number,
  transform: ViewportTransform
): number {
  if (!Number.isFinite(screenDistance) || transform.pixelsPerModelUnit <= GEOMETRY_MIN_ABSOLUTE_TOLERANCE) {
    return 0;
  }
  return screenDistance / transform.pixelsPerModelUnit;
}

/**
 * Pure pan update in screen pixels. Never mutates GeometryState.
 */
export function panViewport(
  viewport: ViewportState,
  deltaScreenX: number,
  deltaScreenY: number
): ViewportState {
  const safe = sanitizeViewportState(viewport);
  const dx = Number.isFinite(deltaScreenX) ? deltaScreenX : 0;
  const dy = Number.isFinite(deltaScreenY) ? deltaScreenY : 0;
  return {
    zoom: safe.zoom,
    panX: safe.panX + dx,
    panY: safe.panY + dy,
  };
}

/**
 * Zooms viewport around screenAnchor so the mathematical model point under screenAnchor
 * remains at the exact same screen coordinates after zooming.
 */
export function zoomViewportAtScreenPoint(
  viewport: ViewportState,
  size: ViewportSize,
  R: number,
  rotationRad: number,
  screenAnchor: { x: number; y: number },
  zoomFactor: number,
  limits?: { minZoom?: number; maxZoom?: number }
): ViewportState {
  const before = createViewportTransform(size, R, rotationRad, viewport);
  if (!Number.isFinite(zoomFactor) || zoomFactor <= 0) {
    return before.viewport;
  }

  const safeAnchorX = Number.isFinite(screenAnchor.x) ? screenAnchor.x : before.width / 2;
  const safeAnchorY = Number.isFinite(screenAnchor.y) ? screenAnchor.y : before.height / 2;

  // 1. Model coordinates under the cursor BEFORE zoom
  const anchorModel = viewportScreenToModel(
    { x: safeAnchorX, y: safeAnchorY },
    before
  );

  // 2. Clamp new zoom strictly within bounds
  const nextZoom = clampViewportZoom(
    before.viewport.zoom * zoomFactor,
    limits?.minZoom,
    limits?.maxZoom
  );

  // 3. Recompute pan so anchorModel projects back onto screenAnchor
  const baseRadius = computeBaseFitRadius(before.width, before.height);
  const nextPixelsPerUnit = (baseRadius * nextZoom) / before.R;
  const cos = Math.cos(before.rotationRad);
  const sin = Math.sin(before.rotationRad);
  const rotX = (anchorModel.x * cos - anchorModel.y * sin) * nextPixelsPerUnit;
  const rotY = (anchorModel.x * sin + anchorModel.y * cos) * nextPixelsPerUnit;

  return sanitizeViewportState({
    zoom: nextZoom,
    panX: safeAnchorX - before.width / 2 - rotX,
    panY: safeAnchorY - before.height / 2 - rotY,
  });
}

/**
 * Computes an isotropic AutoFit ViewportState framing all finite points and circles
 * in the active GeometryState (and optional overlay states) inside the actual container bounds.
 * Infinite lines contribute their defining endpoints without exploding the bounding box.
 */
export function computeAutoFitViewport(
  geometryState: FullGeometryState | null | undefined,
  size: ViewportSize,
  rotationRad: number,
  options?: {
    paddingPx?: number;
    extraStates?: Array<FullGeometryState | null | undefined>;
    limits?: { minZoom?: number; maxZoom?: number };
  }
): ViewportState {
  const width = Number.isFinite(size.width) && size.width > 0 ? size.width : 480;
  const height = Number.isFinite(size.height) && size.height > 0 ? size.height : 480;
  const safeRot = Number.isFinite(rotationRad) ? rotationRad : 0;

  const states: FullGeometryState[] = [];
  if (geometryState) states.push(geometryState);
  if (options?.extraStates) {
    for (const s of options.extraStates) {
      if (s) states.push(s);
    }
  }

  const refR =
    geometryState && Number.isFinite(geometryState.R) && geometryState.R > GEOMETRY_MIN_ABSOLUTE_TOLERANCE
      ? geometryState.R
      : 100;

  const cos = Math.cos(safeRot);
  const sin = Math.sin(safeRot);

  let minRX = Infinity;
  let maxRX = -Infinity;
  let minRY = Infinity;
  let maxRY = -Infinity;

  const expandBounds = (rx: number, ry: number) => {
    if (!Number.isFinite(rx) || !Number.isFinite(ry)) return;
    if (rx < minRX) minRX = rx;
    if (rx > maxRX) maxRX = rx;
    if (ry < minRY) minRY = ry;
    if (ry > maxRY) maxRY = ry;
  };

  for (const st of states) {
    for (const pt of Object.values(st.points || {})) {
      if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
      const rx = pt.x * cos - pt.y * sin;
      const ry = pt.x * sin + pt.y * cos;
      expandBounds(rx, ry);
    }
    for (const circ of Object.values(st.circles || {})) {
      if (!circ || !Number.isFinite(circ.radius) || circ.radius <= 0) continue;
      const center = st.points?.[circ.centerId];
      if (!center || !Number.isFinite(center.x) || !Number.isFinite(center.y)) continue;
      const cx = center.x * cos - center.y * sin;
      const cy = center.x * sin + center.y * cos;
      expandBounds(cx - circ.radius, cy - circ.radius);
      expandBounds(cx + circ.radius, cy + circ.radius);
    }
  }

  // Fallback to base circle [-refR, refR]^2 if state has no valid bounds
  if (!Number.isFinite(minRX) || !Number.isFinite(maxRX) || !Number.isFinite(minRY) || !Number.isFinite(maxRY)) {
    minRX = -refR;
    maxRX = refR;
    minRY = -refR;
    maxRY = refR;
  }

  const requestedPad = options?.paddingPx ?? 56;
  const maxAllowedPad = Math.max(8, Math.min(width, height) * 0.25);
  const paddingPx = Math.min(requestedPad, maxAllowedPad);

  const availW = Math.max(40, width - 2 * paddingPx);
  const availH = Math.max(40, height - 2 * paddingPx);

  const boxW = Math.max(maxRX - minRX, refR * 1e-4);
  const boxH = Math.max(maxRY - minRY, refR * 1e-4);

  const targetPixelsPerUnit = Math.min(availW / boxW, availH / boxH);
  const baseRadius = computeBaseFitRadius(width, height);
  const rawZoom = (targetPixelsPerUnit * refR) / baseRadius;
  const zoom = clampViewportZoom(rawZoom, options?.limits?.minZoom, options?.limits?.maxZoom);
  const actualPixelsPerUnit = (baseRadius * zoom) / refR;

  const midRX = (minRX + maxRX) / 2;
  const midRY = (minRY + maxRY) / 2;

  return sanitizeViewportState({
    zoom,
    panX: -midRX * actualPixelsPerUnit,
    panY: -midRY * actualPixelsPerUnit,
  });
}

/**
 * Analytically clips an infinite straight line passing through screen points sp1 and sp2
 * to the visible viewport rectangle [-marginPx, width + marginPx] × [-marginPx, height + marginPx].
 * Uses Liang-Barsky parametric clipping so lines never stop short under extreme pan/zoom.
 */
export function clipInfiniteLineToViewport(
  sp1: { x: number; y: number },
  sp2: { x: number; y: number },
  width: number,
  height: number,
  marginPx: number = 8
): { p1: { x: number; y: number }; p2: { x: number; y: number } } | null {
  if (
    !Number.isFinite(sp1.x) ||
    !Number.isFinite(sp1.y) ||
    !Number.isFinite(sp2.x) ||
    !Number.isFinite(sp2.y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height)
  ) {
    return null;
  }

  const dx = sp2.x - sp1.x;
  const dy = sp2.y - sp1.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) {
    return null;
  }

  const xMin = -marginPx;
  const xMax = width + marginPx;
  const yMin = -marginPx;
  const yMax = height + marginPx;

  let t0 = -Infinity;
  let t1 = Infinity;

  const clipTest = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-12) {
      return q >= 0;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (
    clipTest(-dx, sp1.x - xMin) &&
    clipTest(dx, xMax - sp1.x) &&
    clipTest(-dy, sp1.y - yMin) &&
    clipTest(dy, yMax - sp1.y)
  ) {
    if (t0 > t1 || !Number.isFinite(t0) || !Number.isFinite(t1)) {
      return null;
    }
    return {
      p1: { x: sp1.x + t0 * dx, y: sp1.y + t0 * dy },
      p2: { x: sp1.x + t1 * dx, y: sp1.y + t1 * dy },
    };
  }

  return null;
}
