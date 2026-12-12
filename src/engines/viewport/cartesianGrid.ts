// src/engines/viewport/cartesianGrid.ts
// Pure, deterministic Adaptive Cartesian Grid computation engine (STG-2).
// Invariants:
// 1. Visual/measurement layer ONLY: never mutates GeometryState, Kernel, History, or tolerances.
// 2. Uses ViewportTransform (viewportModelToScreen / viewportScreenToModel / clipInfiniteLineToViewport)
//    as the sole coordinate projection pipeline — never creates a separate coordinate system.
// 3. Computes only grid lines & axes intersecting the active visible viewport, with strict line density caps.

import {
  ViewportTransform,
  viewportModelToScreen,
  viewportScreenToModel,
  clipInfiniteLineToViewport,
} from './viewportTransform';

export type CartesianGridMode = 'auto' | 'manual' | 'off';

export interface CartesianGridState {
  mode: CartesianGridMode;
  /** Positive mathematical step in model units used when mode === 'manual' */
  manualStep: number;
}

export const DEFAULT_CARTESIAN_GRID_STATE: CartesianGridState = {
  mode: 'auto',
  manualStep: 20,
};

export const GRID_MIN_AUTO_SPACING_PX = 32;
export const GRID_MAX_AUTO_SPACING_PX = 80;
export const GRID_MIN_LABEL_GAP_PX = 48;
export const GRID_MAX_LINES_PER_AXIS = 120;
export const GRID_MIN_MANUAL_STEP = 1e-6;
export const GRID_MAX_MANUAL_STEP = 1e12;

export interface CartesianGridLine {
  axis: 'x' | 'y';
  /** Mathematical coordinate value (x = value for vertical line, y = value for horizontal line) */
  value: number;
  label: string;
  isMajor: boolean;
  isAxis: boolean;
  /** Clipped screen endpoints inside the visible canvas bounds */
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  /** Screen position for coordinate tick label, or null when omitted to prevent overlap */
  labelPos: { x: number; y: number } | null;
}

export interface CartesianGridPlan {
  mode: CartesianGridMode;
  visible: boolean;
  /** Configured mathematical step (selected step in AUTO, sanitized manualStep in MANUAL) */
  step: number;
  /** Actual rendered step after density-cap stride (equals step unless capped in extreme MANUAL zoom-out) */
  renderStep: number;
  /** Integer stride applied when line count exceeds GRID_MAX_LINES_PER_AXIS (1 when uncapped) */
  stride: number;
  densityCapped: boolean;
  spacingPx: number;
  lines: CartesianGridLine[];
  xAxis: { p1: { x: number; y: number }; p2: { x: number; y: number } } | null;
  yAxis: { p1: { x: number; y: number }; p2: { x: number; y: number } } | null;
  originScreen: { x: number; y: number; visible: boolean };
  visibleModelBounds: {
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
  };
}

/**
 * Sanitizes a user-supplied manual grid step into a safe finite positive value.
 */
export function sanitizeManualGridStep(step: number, fallback: number = DEFAULT_CARTESIAN_GRID_STATE.manualStep): number {
  if (!Number.isFinite(step) || step <= 0) {
    return fallback;
  }
  return Math.min(GRID_MAX_MANUAL_STEP, Math.max(GRID_MIN_MANUAL_STEP, step));
}

/**
 * Normalizes a CartesianGridState safely.
 */
export function sanitizeCartesianGridState(
  state?: Partial<CartesianGridState> | null
): CartesianGridState {
  const mode: CartesianGridMode =
    state?.mode === 'manual' || state?.mode === 'off' || state?.mode === 'auto'
      ? state.mode
      : DEFAULT_CARTESIAN_GRID_STATE.mode;
  const manualStep = sanitizeManualGridStep(
    state?.manualStep ?? DEFAULT_CARTESIAN_GRID_STATE.manualStep
  );
  return { mode, manualStep };
}

/**
 * Selects an adaptive step following the 1 / 2 / 5 × 10^k sequence
 * so screen spacing stays comfortably inside [32px, 80px] for any pixelsPerModelUnit.
 */
export function selectAutoCartesianStep(
  pixelsPerModelUnit: number,
  minSpacingPx: number = GRID_MIN_AUTO_SPACING_PX
): number {
  const safePpm = Number.isFinite(pixelsPerModelUnit) && pixelsPerModelUnit > 1e-12 ? pixelsPerModelUnit : 1;
  const safeMinPx = Number.isFinite(minSpacingPx) && minSpacingPx >= 8 ? minSpacingPx : GRID_MIN_AUTO_SPACING_PX;

  const rawMinStep = safeMinPx / safePpm;
  const exp = Math.floor(Math.log10(rawMinStep));
  const base = Math.pow(10, exp);
  const multipliers = [1, 2, 5, 10, 20, 50];

  for (const m of multipliers) {
    const candidate = m * base;
    if (Number.isFinite(candidate) && candidate > 0 && candidate * safePpm >= safeMinPx - 1e-9) {
      return candidate;
    }
  }
  return 10 * base;
}

/**
 * Computes the next step up in the 1 / 2 / 5 × 10^k sequence (used for huge viewports exceeding line cap).
 */
function next125Step(currentStep: number): number {
  if (!Number.isFinite(currentStep) || currentStep <= 0) return 1;
  const exp = Math.floor(Math.log10(currentStep));
  const base = Math.pow(10, exp);
  const ratio = currentStep / base;
  if (ratio < 1.5) return 2 * base;
  if (ratio < 3.5) return 5 * base;
  return 10 * base;
}

/**
 * Scale-independent numeric label formatter avoiding IEEE-754 noise (e.g. 0.30000000000000004 or -0).
 */
export function formatGridCoordinate(value: number, step: number): string {
  if (!Number.isFinite(value)) return '';
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  if (Math.abs(value) <= safeStep * 1e-6) {
    return '0';
  }
  const absVal = Math.abs(value);
  if (absVal >= 1e6 || (absVal > 0 && absVal < 1e-4)) {
    return value.toExponential(1).replace(/\.0e/, 'e').replace(/e\+/, 'e');
  }
  const stepExp = Math.floor(Math.log10(safeStep));
  const decimals = Math.max(0, Math.min(6, -stepExp + 1));
  const rounded = Number(value.toFixed(decimals));
  if (Object.is(rounded, -0) || rounded === 0) return '0';
  return rounded.toString();
}

/**
 * Computes visible model-space axis-aligned bounding box by inversely projecting the 4 viewport corners
 * through the authoritative ViewportTransform.
 */
function computeVisibleModelBounds(transform: ViewportTransform): {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
} {
  const corners = [
    viewportScreenToModel({ x: 0, y: 0 }, transform),
    viewportScreenToModel({ x: transform.width, y: 0 }, transform),
    viewportScreenToModel({ x: transform.width, y: transform.height }, transform),
    viewportScreenToModel({ x: 0, y: transform.height }, transform),
  ];

  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;

  for (const c of corners) {
    if (c.x < xMin) xMin = c.x;
    if (c.x > xMax) xMax = c.x;
    if (c.y < yMin) yMin = c.y;
    if (c.y > yMax) yMax = c.y;
  }

  return { xMin, xMax, yMin, yMax };
}

/**
 * Computes the complete visible Cartesian grid lines, clipped X/Y axes, and non-overlapping tick labels
 * directly from ViewportTransform.
 */
export function computeCartesianGridPlan(
  transform: ViewportTransform,
  gridState: CartesianGridState,
  options?: {
    maxLinesPerAxis?: number;
    minAutoSpacingPx?: number;
    minLabelGapPx?: number;
  }
): CartesianGridPlan {
  const safeState = sanitizeCartesianGridState(gridState);
  const bounds = computeVisibleModelBounds(transform);
  const originRaw = viewportModelToScreen({ x: 0, y: 0 }, transform);
  const originVisible =
    originRaw.x >= 0 &&
    originRaw.x <= transform.width &&
    originRaw.y >= 0 &&
    originRaw.y <= transform.height;

  if (safeState.mode === 'off') {
    return {
      mode: 'off',
      visible: false,
      step: safeState.manualStep,
      renderStep: safeState.manualStep,
      stride: 1,
      densityCapped: false,
      spacingPx: safeState.manualStep * transform.pixelsPerModelUnit,
      lines: [],
      xAxis: null,
      yAxis: null,
      originScreen: { x: originRaw.x, y: originRaw.y, visible: originVisible },
      visibleModelBounds: bounds,
    };
  }

  const maxLines = Math.max(8, options?.maxLinesPerAxis ?? GRID_MAX_LINES_PER_AXIS);
  const minLabelGapPx = Math.max(20, options?.minLabelGapPx ?? GRID_MIN_LABEL_GAP_PX);

  let configuredStep =
    safeState.mode === 'auto'
      ? selectAutoCartesianStep(transform.pixelsPerModelUnit, options?.minAutoSpacingPx)
      : safeState.manualStep;

  const spanX = Math.max(0, bounds.xMax - bounds.xMin);
  const spanY = Math.max(0, bounds.yMax - bounds.yMin);
  const maxSpan = Math.max(spanX, spanY);

  let stride = 1;
  let densityCapped = false;

  if (safeState.mode === 'auto') {
    // Bump along 1/2/5×10^k if ultra-wide container would exceed line budget
    let guard = 0;
    while (maxSpan / configuredStep > maxLines && guard < 20) {
      configuredStep = next125Step(configuredStep);
      densityCapped = true;
      guard++;
    }
  } else {
    // MANUAL keeps configuredStep intact, applying an exact integer stride when lines exceed density budget
    const estimatedLines = maxSpan / configuredStep;
    if (estimatedLines > maxLines) {
      stride = Math.ceil(estimatedLines / maxLines);
      densityCapped = true;
    }
  }

  const renderStep = configuredStep * stride;
  const spacingPx = renderStep * transform.pixelsPerModelUnit;

  // Clip X-axis (y = 0) and Y-axis (x = 0) strictly in model coordinates -> ViewportTransform
  const xSpanPad = Math.max(renderStep, spanX * 0.25);
  const ySpanPad = Math.max(renderStep, spanY * 0.25);

  const rawXAxis = clipInfiniteLineToViewport(
    viewportModelToScreen({ x: bounds.xMin - xSpanPad, y: 0 }, transform),
    viewportModelToScreen({ x: bounds.xMax + xSpanPad, y: 0 }, transform),
    transform.width,
    transform.height,
    0
  );
  const rawYAxis = clipInfiniteLineToViewport(
    viewportModelToScreen({ x: 0, y: bounds.yMin - ySpanPad }, transform),
    viewportModelToScreen({ x: 0, y: bounds.yMax + ySpanPad }, transform),
    transform.width,
    transform.height,
    0
  );

  const lines: CartesianGridLine[] = [];

  // Helper to anchor tick labels onto the true axis when inside viewport, or cleanly along viewport border
  const computeAxisTickAnchor = (
    axis: 'x' | 'y',
    coordVal: number,
    clipped: { p1: { x: number; y: number }; p2: { x: number; y: number } }
  ): { x: number; y: number } => {
    const pad = 16;
    if (axis === 'x') {
      // Vertical line x = coordVal: prefer point at y = 0 if visible inside comfortable margin
      const onXAxis = viewportModelToScreen({ x: coordVal, y: 0 }, transform);
      if (
        rawXAxis &&
        onXAxis.x >= pad &&
        onXAxis.x <= transform.width - pad &&
        onXAxis.y >= pad &&
        onXAxis.y <= transform.height - 22
      ) {
        return { x: onXAxis.x, y: onXAxis.y + 12 };
      }
      // Axis is off-screen: anchor cleanly on whichever viewport edge the line hits near bottom (or top)
      const bottomMost = clipped.p1.y >= clipped.p2.y ? clipped.p1 : clipped.p2;
      return {
        x: Math.min(transform.width - 18, Math.max(18, bottomMost.x)),
        y: Math.min(transform.height - 12, Math.max(14, bottomMost.y - 10)),
      };
    } else {
      // Horizontal line y = coordVal: prefer point at x = 0 if visible inside comfortable margin
      const onYAxis = viewportModelToScreen({ x: 0, y: coordVal }, transform);
      if (
        rawYAxis &&
        onYAxis.x >= 26 &&
        onYAxis.x <= transform.width - pad &&
        onYAxis.y >= pad &&
        onYAxis.y <= transform.height - pad
      ) {
        return { x: onYAxis.x - 8, y: onYAxis.y };
      }
      // Axis is off-screen: anchor cleanly along left viewport border
      const leftMost = clipped.p1.x <= clipped.p2.x ? clipped.p1 : clipped.p2;
      return {
        x: Math.min(transform.width - 28, Math.max(26, leftMost.x + 22)),
        y: Math.min(transform.height - 14, Math.max(14, leftMost.y)),
      };
    }
  };

  // Vertical lines (constant mathematical x = kx * renderStep)
  const kxStart = Math.floor(bounds.xMin / renderStep);
  const kxEnd = Math.ceil(bounds.xMax / renderStep);
  let lastXLabelPt: { x: number; y: number } | null = null;

  for (let k = kxStart; k <= kxEnd && lines.length < maxLines * 2 + 4; k++) {
    const val = k * renderStep;
    const isAxis = k === 0;
    const sp1 = viewportModelToScreen({ x: val, y: bounds.yMin - ySpanPad }, transform);
    const sp2 = viewportModelToScreen({ x: val, y: bounds.yMax + ySpanPad }, transform);
    const clipped = clipInfiniteLineToViewport(sp1, sp2, transform.width, transform.height, 0);
    if (!clipped) continue;

    const isMajor = isAxis || k % 5 === 0;
    let labelPos: { x: number; y: number } | null = null;

    if (!(isAxis && originVisible)) {
      const candidate = computeAxisTickAnchor('x', val, clipped);
      if (
        !lastXLabelPt ||
        Math.hypot(candidate.x - lastXLabelPt.x, candidate.y - lastXLabelPt.y) >= minLabelGapPx
      ) {
        labelPos = candidate;
        lastXLabelPt = candidate;
      }
    }

    lines.push({
      axis: 'x',
      value: isAxis ? 0 : val,
      label: formatGridCoordinate(isAxis ? 0 : val, renderStep),
      isMajor,
      isAxis,
      p1: clipped.p1,
      p2: clipped.p2,
      labelPos,
    });
  }

  // Horizontal lines (constant mathematical y = ky * renderStep)
  const kyStart = Math.floor(bounds.yMin / renderStep);
  const kyEnd = Math.ceil(bounds.yMax / renderStep);
  let lastYLabelPt: { x: number; y: number } | null = null;

  for (let k = kyStart; k <= kyEnd && lines.length < maxLines * 2 + 8; k++) {
    const val = k * renderStep;
    const isAxis = k === 0;
    const sp1 = viewportModelToScreen({ x: bounds.xMin - xSpanPad, y: val }, transform);
    const sp2 = viewportModelToScreen({ x: bounds.xMax + xSpanPad, y: val }, transform);
    const clipped = clipInfiniteLineToViewport(sp1, sp2, transform.width, transform.height, 0);
    if (!clipped) continue;

    const isMajor = isAxis || k % 5 === 0;
    let labelPos: { x: number; y: number } | null = null;

    if (!isAxis) {
      const candidate = computeAxisTickAnchor('y', val, clipped);
      const tooCloseToOrigin =
        originVisible && Math.hypot(candidate.x - originRaw.x, candidate.y - originRaw.y) < 22;
      if (
        !tooCloseToOrigin &&
        (!lastYLabelPt ||
          Math.hypot(candidate.x - lastYLabelPt.x, candidate.y - lastYLabelPt.y) >= minLabelGapPx)
      ) {
        labelPos = candidate;
        lastYLabelPt = candidate;
      }
    }

    lines.push({
      axis: 'y',
      value: isAxis ? 0 : val,
      label: formatGridCoordinate(isAxis ? 0 : val, renderStep),
      isMajor,
      isAxis,
      p1: clipped.p1,
      p2: clipped.p2,
      labelPos,
    });
  }

  return {
    mode: safeState.mode,
    visible: true,
    step: configuredStep,
    renderStep,
    stride,
    densityCapped,
    spacingPx,
    lines,
    xAxis: rawXAxis,
    yAxis: rawYAxis,
    originScreen: { x: originRaw.x, y: originRaw.y, visible: originVisible },
    visibleModelBounds: bounds,
  };
}
