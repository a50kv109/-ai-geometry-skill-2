// src/engines/viewport/circularGrid.ts
// Pure, deterministic Circular Research Grid computation engine (STG-4).
// Invariants:
// 1. Visual/measurement layer ONLY: never mutates GeometryState, Kernel, History, or tolerances.
// 2. Uses ViewportTransform (viewportModelToScreen / viewportScreenToModel) as the sole coordinate truth.
// 3. Independent of Cartesian grid and fully synchronized with semantic layers (ANGULAR_ANALYTICS).

import {
  ViewportTransform,
  viewportModelToScreen,
} from './viewportTransform';

export type CircularGridMode = 'on' | 'off';
export type CircularGridAngleUnit = 'degrees' | 'radians';

export interface CircularGridState {
  mode: CircularGridMode;
  showConcentric: boolean;
  showRays: boolean;
  /** Radial step as a fraction of R (e.g., 0.25 = R/4 steps) or absolute model units */
  concentricStepFraction: number;
  /** Angular interval between radial rays in degrees (e.g., 15, 30, 45) */
  radialAngleStepDeg: number;
  angleUnit: CircularGridAngleUnit;
}

export const DEFAULT_CIRCULAR_GRID_STATE: CircularGridState = {
  mode: 'off',
  showConcentric: true,
  showRays: true,
  concentricStepFraction: 0.25,
  radialAngleStepDeg: 30,
  angleUnit: 'degrees',
};

export interface ConcentricRingItem {
  radiusModel: number;
  radiusScreen: number;
  isMain: boolean;
  label: string;
}

export interface RadialRayItem {
  angleDeg: number;
  angleRad: number;
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  label: string;
  labelPos: { x: number; y: number };
}

export interface CircularGridPlan {
  mode: CircularGridMode;
  visible: boolean;
  concentricRings: ConcentricRingItem[];
  radialRays: RadialRayItem[];
  centerScreen: { x: number; y: number };
}

/**
 * Sanitizes and normalizes untrusted CircularGridState.
 */
export function sanitizeCircularGridState(
  state?: Partial<CircularGridState> | null
): CircularGridState {
  const mode: CircularGridMode = state?.mode === 'on' ? 'on' : 'off';
  const showConcentric = state?.showConcentric ?? true;
  const showRays = state?.showRays ?? true;
  const concentricStepFraction =
    Number.isFinite(state?.concentricStepFraction) && (state?.concentricStepFraction ?? 0) > 0
      ? Math.max(0.05, Math.min(2.0, state!.concentricStepFraction!))
      : 0.25;
  const radialAngleStepDeg =
    Number.isFinite(state?.radialAngleStepDeg) && (state?.radialAngleStepDeg ?? 0) >= 5
      ? Math.min(180, state!.radialAngleStepDeg!)
      : 30;
  const angleUnit: CircularGridAngleUnit =
    state?.angleUnit === 'radians' ? 'radians' : 'degrees';

  return {
    mode,
    showConcentric,
    showRays,
    concentricStepFraction,
    radialAngleStepDeg,
    angleUnit,
  };
}

/**
 * Formats angle labels in degrees or radians.
 */
export function formatCircularAngleLabel(deg: number, unit: CircularGridAngleUnit): string {
  const normDeg = ((deg % 360) + 360) % 360;
  if (unit === 'radians') {
    if (Math.abs(normDeg) < 1e-6) return '0';
    if (Math.abs(normDeg - 30) < 1e-6) return 'π/6';
    if (Math.abs(normDeg - 45) < 1e-6) return 'π/4';
    if (Math.abs(normDeg - 60) < 1e-6) return 'π/3';
    if (Math.abs(normDeg - 90) < 1e-6) return 'π/2';
    if (Math.abs(normDeg - 120) < 1e-6) return '2π/3';
    if (Math.abs(normDeg - 135) < 1e-6) return '3π/4';
    if (Math.abs(normDeg - 150) < 1e-6) return '5π/6';
    if (Math.abs(normDeg - 180) < 1e-6) return 'π';
    if (Math.abs(normDeg - 210) < 1e-6) return '7π/6';
    if (Math.abs(normDeg - 225) < 1e-6) return '5π/4';
    if (Math.abs(normDeg - 240) < 1e-6) return '4π/3';
    if (Math.abs(normDeg - 270) < 1e-6) return '3π/2';
    if (Math.abs(normDeg - 300) < 1e-6) return '5π/3';
    if (Math.abs(normDeg - 315) < 1e-6) return '7π/4';
    if (Math.abs(normDeg - 330) < 1e-6) return '11π/6';
    const rad = (normDeg * Math.PI) / 180;
    return `${rad.toFixed(2)}r`;
  }
  return `${Math.round(normDeg)}°`;
}

/**
 * Computes the complete visual plan for the Circular Research Grid using ViewportTransform.
 */
export function computeCircularGridPlan(
  transform: ViewportTransform,
  state?: Partial<CircularGridState> | null
): CircularGridPlan {
  const safeState = sanitizeCircularGridState(state);
  const centerScreen = viewportModelToScreen({ x: 0, y: 0 }, transform);

  if (safeState.mode === 'off') {
    return {
      mode: 'off',
      visible: false,
      concentricRings: [],
      radialRays: [],
      centerScreen,
    };
  }

  const R = transform.R;
  const stepModel = R * safeState.concentricStepFraction;
  const concentricRings: ConcentricRingItem[] = [];

  if (safeState.showConcentric) {
    // Generate rings from 0.25R up to 2.5R (or max viewport extent)
    const maxR = R * 2.5;
    for (let r = stepModel; r <= maxR + 1e-6; r += stepModel) {
      const isMain = Math.abs(r - R) < 1e-6;
      const radiusScreen = r * transform.pixelsPerModelUnit;
      concentricRings.push({
        radiusModel: r,
        radiusScreen,
        isMain,
        label: `${(r).toFixed(r < 1 ? 2 : 0)}`,
      });
    }
  }

  const radialRays: RadialRayItem[] = [];
  if (safeState.showRays) {
    const angleStep = safeState.radialAngleStepDeg;
    for (let deg = 0; deg < 360; deg += angleStep) {
      const baseAngleRad = (deg * Math.PI) / 180;
      const modelInner = { x: 0, y: 0 };
      // Ray extends to outer radius R in unrotated model space;
      // viewportModelToScreen applies transform.rotationRad exactly once.
      const modelOuter = {
        x: R * Math.cos(baseAngleRad),
        y: R * Math.sin(baseAngleRad),
      };
      const p1 = viewportModelToScreen(modelInner, transform);
      const p2 = viewportModelToScreen(modelOuter, transform);

      // Label placed just beyond circumcircle radius R (+14px)
      const labelDist = transform.renderRadius + 14;
      const rawAngleRad = baseAngleRad + transform.rotationRad;
      const labelPos = {
        x: transform.centerX + labelDist * Math.cos(rawAngleRad),
        y: transform.centerY + labelDist * Math.sin(rawAngleRad),
      };

      radialRays.push({
        angleDeg: deg,
        angleRad: rawAngleRad,
        p1,
        p2,
        label: formatCircularAngleLabel(deg, safeState.angleUnit),
        labelPos,
      });
    }
  }

  return {
    mode: 'on',
    visible: true,
    concentricRings,
    radialRays,
    centerScreen,
  };
}
