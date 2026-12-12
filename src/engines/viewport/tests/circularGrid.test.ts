// src/engines/viewport/tests/circularGrid.test.ts
// STG-4 Circular Research Grid Automated Verification Suite:
// 1. Sanitization of circular grid state and edge cases.
// 2. Angle label formatting in degrees and radians (exact fraction matching like pi/2, pi, etc.).
// 3. Concentric ring generation at fractional steps of radius R with correct model/screen radii.
// 4. Radial ray generation at configured angular intervals with screen line segments and angle labels.
// 5. ViewportTransform integration (pan, zoom, rotation adherence).
// 6. Strict epistemic isolation: Zero mutation of GeometryState, History, Engines, or StandSession.

import assert from 'node:assert/strict';
import {
  DEFAULT_CIRCULAR_GRID_STATE,
  sanitizeCircularGridState,
  formatCircularAngleLabel,
  computeCircularGridPlan,
} from '../circularGrid';
import {
  createViewportTransform,
  DEFAULT_VIEWPORT_STATE,
  viewportModelToScreen,
} from '../viewportTransform';
import { createDefaultGeometryState } from '../../constructionCore';
import { createInitialHistory, pushHistoryState } from '../../geometryHistory';
import { ClassicalEngine } from '../../classicalEngine';
import { MatrixEngine } from '../../matrixEngine';
import { createInitialStandSessionState, getStandActiveGeometryState } from '../../research';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

console.log('======================================================================');
console.log('RUNNING STG-4 CIRCULAR RESEARCH GRID TESTS');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. Sanitization & Defaults
// ----------------------------------------------------------------------------
{
  const def = sanitizeCircularGridState(undefined);
  assert.equal(def.mode, 'off', 'T1.1 default mode is off');
  assert.equal(def.concentricStepFraction, 0.25, 'T1.2 default step fraction is 0.25');
  assert.equal(def.radialAngleStepDeg, 30, 'T1.3 default angle step is 30 deg');
  assert.equal(def.angleUnit, 'degrees', 'T1.4 default angle unit is degrees');

  const sanitized = sanitizeCircularGridState({
    mode: 'on',
    concentricStepFraction: 0.01, // too small -> clamped to min 0.05
    radialAngleStepDeg: 2, // invalid -> clamped/defaulted to 30
    angleUnit: 'radians',
  });
  assert.equal(sanitized.mode, 'on', 'T1.5 mode on preserved');
  assert.equal(sanitized.concentricStepFraction, 0.05, 'T1.6 small fraction clamped to min 0.05');
  assert.equal(sanitized.radialAngleStepDeg, 30, 'T1.7 small angle step normalized');
  assert.equal(sanitized.angleUnit, 'radians', 'T1.8 radians unit preserved');

  const sanitizedNegative = sanitizeCircularGridState({
    concentricStepFraction: -10,
  });
  assert.equal(sanitizedNegative.concentricStepFraction, 0.25, 'T1.9 negative fraction falls back to default 0.25');

  console.log('✓ Test 1 PASS: Circular grid state sanitization robust');
}

// ----------------------------------------------------------------------------
// 2. Angle Label Formatting (Degrees & Radians)
// ----------------------------------------------------------------------------
{
  assert.equal(formatCircularAngleLabel(0, 'degrees'), '0°', 'T2.1 0 deg');
  assert.equal(formatCircularAngleLabel(90, 'degrees'), '90°', 'T2.2 90 deg');
  assert.equal(formatCircularAngleLabel(360, 'degrees'), '0°', 'T2.3 360 normalizes to 0');
  assert.equal(formatCircularAngleLabel(-30, 'degrees'), '330°', 'T2.4 negative angle normalizes to [0, 360)');

  assert.equal(formatCircularAngleLabel(0, 'radians'), '0', 'T2.5 0 rad');
  assert.equal(formatCircularAngleLabel(30, 'radians'), 'π/6', 'T2.6 30 deg -> π/6');
  assert.equal(formatCircularAngleLabel(45, 'radians'), 'π/4', 'T2.7 45 deg -> π/4');
  assert.equal(formatCircularAngleLabel(60, 'radians'), 'π/3', 'T2.8 60 deg -> π/3');
  assert.equal(formatCircularAngleLabel(90, 'radians'), 'π/2', 'T2.9 90 deg -> π/2');
  assert.equal(formatCircularAngleLabel(180, 'radians'), 'π', 'T2.10 180 deg -> π');
  assert.equal(formatCircularAngleLabel(270, 'radians'), '3π/2', 'T2.11 270 deg -> 3π/2');

  console.log('✓ Test 2 PASS: Angle label formatting handles degrees and precise radian constants');
}

// ----------------------------------------------------------------------------
// 3. Concentric Rings Generation
// ----------------------------------------------------------------------------
{
  const tf = createViewportTransform({ width: 800, height: 600 }, 100, 0, DEFAULT_VIEWPORT_STATE);
  const planOff = computeCircularGridPlan(tf, { mode: 'off' });
  assert.equal(planOff.visible, false, 'T3.1 OFF mode visible=false');
  assert.equal(planOff.concentricRings.length, 0, 'T3.2 OFF mode produces 0 rings');

  const planOn = computeCircularGridPlan(tf, {
    mode: 'on',
    showConcentric: true,
    showRays: false,
    concentricStepFraction: 0.25,
  });
  assert.equal(planOn.visible, true, 'T3.3 ON mode visible=true');
  assert.ok(planOn.concentricRings.length > 0, 'T3.4 concentric rings generated');

  const ringR = planOn.concentricRings.find((r) => Math.abs(r.radiusModel - 100) < 1e-6);
  assert.ok(ringR, 'T3.5 ring at R=100 present');
  assert.equal(ringR!.isMain, true, 'T3.6 ring at R=100 flagged as main base circle');
  assertClose(ringR!.radiusScreen, 100 * tf.pixelsPerModelUnit, 1e-6, 'T3.7 screen radius matches zoom/scale');

  console.log('✓ Test 3 PASS: Concentric rings generated at correct model fractions and screen scales');
}

// ----------------------------------------------------------------------------
// 4. Radial Rays Generation & Angle Unit Toggle
// ----------------------------------------------------------------------------
{
  const tf = createViewportTransform({ width: 900, height: 700 }, 100, 0, DEFAULT_VIEWPORT_STATE);
  const planRays = computeCircularGridPlan(tf, {
    mode: 'on',
    showConcentric: false,
    showRays: true,
    radialAngleStepDeg: 45,
    angleUnit: 'radians',
  });

  assert.equal(planRays.radialRays.length, 8, 'T4.1 360 / 45 = 8 radial rays');
  const ray90 = planRays.radialRays.find((r) => Math.abs(r.angleDeg - 90) < 1e-6);
  assert.ok(ray90, 'T4.2 ray at 90 deg present');
  assert.equal(ray90!.label, 'π/2', 'T4.3 ray 90 deg formatted as π/2 in radians mode');
  assertClose(ray90!.p1.x, tf.centerX, 1e-6, 'T4.4 inner point starts at viewport center X');
  assertClose(ray90!.p1.y, tf.centerY, 1e-6, 'T4.5 inner point starts at viewport center Y');

  console.log('✓ Test 4 PASS: Radial rays generated correctly with unit formatting');
}

// ----------------------------------------------------------------------------
// 5. ViewportTransform Integration (Pan, Zoom, Rotation)
// ----------------------------------------------------------------------------
{
  const size = { width: 800, height: 600 };
  const tfPanZoom = createViewportTransform(size, 100, Math.PI / 4, {
    zoom: 2.5,
    panX: 120,
    panY: -80,
  });
  const plan = computeCircularGridPlan(tfPanZoom, {
    mode: 'on',
    radialAngleStepDeg: 90,
  });

  assert.equal(plan.centerScreen.x, tfPanZoom.centerX, 'T5.1 centerScreen X matches transform center');
  assert.equal(plan.centerScreen.y, tfPanZoom.centerY, 'T5.2 centerScreen Y matches transform center');
  assert.ok(plan.concentricRings.length > 0, 'T5.3 rings computed under rotated/panned viewport');

  // Regression guard for DEF-01: ray p2 angle must match labelPos angle (no double rotation)
  const tfRot30 = createViewportTransform(size, 100, Math.PI / 6, {
    zoom: 1.5,
    panX: 40,
    panY: -25,
  });
  const planRot30 = computeCircularGridPlan(tfRot30, {
    mode: 'on',
    radialAngleStepDeg: 30,
  });
  for (const ray of planRot30.radialRays) {
    const p2Angle = Math.atan2(ray.p2.y - ray.p1.y, ray.p2.x - ray.p1.x);
    const lblAngle = Math.atan2(ray.labelPos.y - ray.p1.y, ray.labelPos.x - ray.p1.x);
    const angleDiff = Math.atan2(Math.sin(p2Angle - lblAngle), Math.cos(p2Angle - lblAngle));
    assertClose(angleDiff, 0, 1e-9, `T5.4 ray ${ray.angleDeg}° p2 aligned with labelPos at rot=30°`);
    const rayLen = Math.hypot(ray.p2.x - ray.p1.x, ray.p2.y - ray.p1.y);
    assertClose(rayLen, tfRot30.renderRadius, 1e-6, `T5.5 ray ${ray.angleDeg}° length equals renderRadius`);
  }

  console.log('✓ Test 5 PASS: Circular grid integrates seamlessly with ViewportTransform');
}

// ----------------------------------------------------------------------------
// 6. Strict Epistemic Isolation (Zero Core Mutation)
// ----------------------------------------------------------------------------
{
  const geom = createDefaultGeometryState({ A: 0, B: 0.3, C: 0.7 }, 100);
  const geomSnapshot = JSON.stringify(geom);
  const history0 = createInitialHistory(geom);
  const standSession = createInitialStandSessionState(geom.pointsU, geom.R, 1);

  const classical = new ClassicalEngine();
  const matrix = new MatrixEngine();
  const cBefore = classical.compute(geom.pointsU, geom.R);
  const mBefore = matrix.compute(geom.pointsU, geom.R);

  const tf = createViewportTransform({ width: 800, height: 600 }, geom.R, 0, DEFAULT_VIEWPORT_STATE);
  computeCircularGridPlan(tf, { mode: 'on', concentricStepFraction: 0.2, radialAngleStepDeg: 15, angleUnit: 'radians' });
  computeCircularGridPlan(tf, { mode: 'off' });

  assert.equal(JSON.stringify(geom), geomSnapshot, 'T6.1 FullGeometryState unmutated');
  assert.equal(pushHistoryState(history0, geom).past.length, 0, 'T6.2 GeometryHistory unmutated');
  const active = getStandActiveGeometryState(standSession);
  assert.deepEqual(classical.compute(active.pointsU, active.R), cBefore, 'T6.3 ClassicalEngine unaffected');
  assert.deepEqual(matrix.compute(active.pointsU, active.R), mBefore, 'T6.4 MatrixEngine unaffected');

  console.log('✓ Test 6 PASS: Zero leakage into GeometryState, History, or Engines');
}

console.log('======================================================================');
console.log('ALL STG-4 CIRCULAR RESEARCH GRID TESTS PASSED');
console.log('======================================================================');
