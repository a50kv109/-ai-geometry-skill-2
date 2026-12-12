// src/engines/viewport/tests/cartesianGrid.test.ts
// STG-2 Adaptive Cartesian Grid Automated Verification Suite:
// 1. AUTO step selection along 1 / 2 / 5 * 10^k keeping screen spacing in [32, 80] px
// 2. MANUAL mode preserves user mathematical step across Pan, Zoom & Resize
// 3. OFF mode hides all grid lines and axes cleanly
// 4. Pan shifts mathematical grid lines and axes strictly through ViewportTransform
// 5. Zoom attaches grid lines directly to true model coordinates (e.g., x=R passes through (R,0))
// 6. Negative coordinates & off-screen origin (axes NEVER artificially moved to screen center)
// 7. Rectangular viewport proportions & rotated coordinate systems
// 8. Line count & density cap protection (never creates unbounded arrays / solid fills)
// 9. Zero mutation or intersection leakage into GeometryState, History, ClassicalEngine, MatrixEngine, StandSession

import assert from 'node:assert/strict';
import {
  DEFAULT_CARTESIAN_GRID_STATE,
  GRID_MAX_LINES_PER_AXIS,
  selectAutoCartesianStep,
  sanitizeManualGridStep,
  formatGridCoordinate,
  computeCartesianGridPlan,
} from '../cartesianGrid';
import {
  DEFAULT_VIEWPORT_STATE,
  createViewportTransform,
  viewportModelToScreen,
  panViewport,
  zoomViewportAtScreenPoint,
} from '../viewportTransform';
import {
  createDefaultGeometryState,
  snapToGeometry,
} from '../../constructionCore';
import {
  createInitialHistory,
  pushHistoryState,
} from '../../geometryHistory';
import { ClassicalEngine } from '../../classicalEngine';
import { MatrixEngine } from '../../matrixEngine';
import {
  createInitialStandSessionState,
  getStandActiveGeometryState,
} from '../../research';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

function isStep125(step: number): boolean {
  if (!Number.isFinite(step) || step <= 0) return false;
  const exp = Math.floor(Math.log10(step) + 1e-12);
  const mantissa = step / Math.pow(10, exp);
  return (
    Math.abs(mantissa - 1) < 1e-6 ||
    Math.abs(mantissa - 2) < 1e-6 ||
    Math.abs(mantissa - 5) < 1e-6 ||
    Math.abs(mantissa - 10) < 1e-6
  );
}

console.log('======================================================================');
console.log('RUNNING STG-2 ADAPTIVE CARTESIAN GRID TESTS');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. AUTO step selection (1 / 2 / 5 × 10^k) across zooms & model scales
// ----------------------------------------------------------------------------
{
  const zooms = [0.2, 0.35, 0.5, 0.75, 1, 1.5, 2.5, 5, 10, 20];
  const radii = [0.001, 1, 100, 10000];

  for (const R of radii) {
    for (const zoom of zooms) {
      const tf = createViewportTransform({ width: 800, height: 600 }, R, 0, {
        zoom,
        panX: 0,
        panY: 0,
      });
      const plan = computeCartesianGridPlan(tf, { mode: 'auto', manualStep: 20 });
      assert.equal(plan.visible, true, 'T1.1 AUTO plan visible');
      assert.ok(isStep125(plan.step), `T1.2 step ${plan.step} follows 1/2/5×10^k (R=${R}, zoom=${zoom})`);
      assert.ok(
        plan.spacingPx >= 32 - 1e-6 && plan.spacingPx <= 80 + 1e-6,
        `T1.3 spacingPx=${plan.spacingPx.toFixed(2)} stays inside [32, 80] px`
      );
    }
  }

  // Direct sequence progression check
  assertClose(selectAutoCartesianStep(32), 1, 1e-9, 'T1.4 ppm=32 -> step 1');
  assertClose(selectAutoCartesianStep(20), 2, 1e-9, 'T1.5 ppm=20 -> step 2');
  assertClose(selectAutoCartesianStep(8), 5, 1e-9, 'T1.6 ppm=8 -> step 5');
  assertClose(selectAutoCartesianStep(3.5), 10, 1e-9, 'T1.7 ppm=3.5 -> step 10');
  assertClose(selectAutoCartesianStep(1.7), 20, 1e-9, 'T1.8 ppm=1.7 -> step 20');
  assertClose(selectAutoCartesianStep(0.7), 50, 1e-9, 'T1.9 ppm=0.7 -> step 50');

  console.log('✓ Test 1 PASS: AUTO mode selects 1/2/5×10^k steps maintaining 32-80 px spacing');
}

// ----------------------------------------------------------------------------
// 2. MANUAL mode preserves user mathematical step across Zoom, Pan & Resize
// ----------------------------------------------------------------------------
{
  const manualGrid = { mode: 'manual' as const, manualStep: 25 };
  const tfZoomOut = createViewportTransform({ width: 800, height: 600 }, 100, 0, {
    zoom: 0.4,
    panX: 50,
    panY: -40,
  });
  const tfZoomIn = createViewportTransform({ width: 1100, height: 420 }, 100, 0, {
    zoom: 4.5,
    panX: -120,
    panY: 80,
  });

  const planOut = computeCartesianGridPlan(tfZoomOut, manualGrid);
  const planIn = computeCartesianGridPlan(tfZoomIn, manualGrid);

  assert.equal(planOut.step, 25, 'T2.1 MANUAL step preserved on zoom-out');
  assert.equal(planIn.step, 25, 'T2.2 MANUAL step preserved on zoom-in & resize');
  assert.ok(planIn.spacingPx > planOut.spacingPx * 5, 'T2.3 screen spacing changes with zoom while model step stays 25');
  assert.equal(sanitizeManualGridStep(-5, 20), 20, 'T2.4 invalid negative step sanitized');
  assert.equal(sanitizeManualGridStep(NaN, 20), 20, 'T2.5 NaN step sanitized');

  console.log('✓ Test 2 PASS: MANUAL mode preserves mathematical step while zoom scales screen spacing');
}

// ----------------------------------------------------------------------------
// 3. OFF mode disables all grid lines and axes cleanly
// ----------------------------------------------------------------------------
{
  const tf = createViewportTransform({ width: 800, height: 600 }, 100, 0, DEFAULT_VIEWPORT_STATE);
  const offPlan = computeCartesianGridPlan(tf, { mode: 'off', manualStep: 20 });

  assert.equal(offPlan.visible, false, 'T3.1 OFF visible=false');
  assert.equal(offPlan.lines.length, 0, 'T3.2 OFF produces 0 grid lines');
  assert.equal(offPlan.xAxis, null, 'T3.3 OFF xAxis=null');
  assert.equal(offPlan.yAxis, null, 'T3.4 OFF yAxis=null');

  console.log('✓ Test 3 PASS: OFF mode hides grid and axes cleanly');
}

// ----------------------------------------------------------------------------
// 4. Pan shifts grid lines and axes identically to ViewportTransform
// ----------------------------------------------------------------------------
{
  const size = { width: 800, height: 600 };
  const vp0 = DEFAULT_VIEWPORT_STATE;
  const vpPan = panViewport(vp0, 115, -85);

  const tf0 = createViewportTransform(size, 100, 0, vp0);
  const tfPan = createViewportTransform(size, 100, 0, vpPan);

  const plan0 = computeCartesianGridPlan(tf0, { mode: 'manual', manualStep: 50 });
  const planPan = computeCartesianGridPlan(tfPan, { mode: 'manual', manualStep: 50 });

  assert.ok(plan0.yAxis && planPan.yAxis, 'T4.1 Y-axis visible before and after pan');
  assertClose(
    planPan.yAxis!.p1.x - plan0.yAxis!.p1.x,
    115,
    1e-6,
    'T4.2 Y-axis X screen shift matches panX'
  );
  assertClose(
    planPan.xAxis!.p1.y - plan0.xAxis!.p1.y,
    -85,
    1e-6,
    'T4.3 X-axis Y screen shift matches panY'
  );

  // Specific grid line x = 50 matches viewportModelToScreen({ x: 50, y: 0 }, tfPan)
  const line50 = planPan.lines.find((l) => l.axis === 'x' && Math.abs(l.value - 50) < 1e-6);
  const expected50 = viewportModelToScreen({ x: 50, y: 0 }, tfPan);
  assert.ok(line50, 'T4.4 line x=50 present');
  assertClose(line50!.p1.x, expected50.x, 1e-6, 'T4.5 line x=50 aligns with ViewportTransform');

  console.log('✓ Test 4 PASS: Pan moves grid lines & axes 1:1 with ViewportTransform');
}

// ----------------------------------------------------------------------------
// 5. Zoom locks mathematical coordinates (grid line x=100 passes through point (100, 0))
// ----------------------------------------------------------------------------
{
  const size = { width: 900, height: 500 };
  let vp = DEFAULT_VIEWPORT_STATE;
  vp = zoomViewportAtScreenPoint(vp, size, 100, 0, { x: 600, y: 200 }, 2.25);
  const tf = createViewportTransform(size, 100, 0, vp);
  const plan = computeCartesianGridPlan(tf, { mode: 'manual', manualStep: 50 });

  const ptR = viewportModelToScreen({ x: 100, y: 0 }, tf);
  const line100 = plan.lines.find((l) => l.axis === 'x' && Math.abs(l.value - 100) < 1e-6);
  assert.ok(line100, 'T5.1 line x=100 present after zoom');
  assertClose(line100!.p1.x, ptR.x, 1e-6, 'T5.2 line x=100 passes directly through model point (100, 0)');

  console.log('✓ Test 5 PASS: Zoom keeps grid coordinates mathematically anchored to model objects');
}

// ----------------------------------------------------------------------------
// 6. Negative coordinates & off-screen origin (axes NEVER artificially centered)
// ----------------------------------------------------------------------------
{
  const size = { width: 600, height: 400 };
  // Pan viewport strongly right & down so screen displays deep negative model coords (origin O(0,0) far off-screen)
  const tf = createViewportTransform(size, 100, 0, {
    zoom: 1.5,
    panX: 1200,
    panY: 900,
  });
  const plan = computeCartesianGridPlan(tf, { mode: 'auto', manualStep: 20 });

  assert.equal(plan.originScreen.visible, false, 'T6.1 origin is off-screen');
  assert.equal(plan.xAxis, null, 'T6.2 X-axis NOT artificially centered when y=0 is off-screen');
  assert.equal(plan.yAxis, null, 'T6.3 Y-axis NOT artificially centered when x=0 is off-screen');

  const negX = plan.lines.filter((l) => l.axis === 'x' && l.value < 0);
  const negY = plan.lines.filter((l) => l.axis === 'y' && l.value < 0);
  assert.ok(negX.length >= 2 && negY.length >= 2, 'T6.4 negative grid lines generated in visible region');
  assert.ok(negX.some((l) => l.label.startsWith('-') && l.labelPos !== null), 'T6.5 negative X labels displayed cleanly');
  assert.equal(formatGridCoordinate(-1e-15, 10), '0', 'T6.6 -0 float noise normalized to 0');
  assert.equal(formatGridCoordinate(-0.30000000000000004, 0.1), '-0.3', 'T6.7 float noise trimmed cleanly');

  console.log('✓ Test 6 PASS: Negative coordinates & off-screen origin never fake-center axes');
}

// ----------------------------------------------------------------------------
// 7. Rectangular viewport proportions & non-zero rotation
// ----------------------------------------------------------------------------
{
  const wideTf = createViewportTransform({ width: 1280, height: 340 }, 100, (35 * Math.PI) / 180, {
    zoom: 1.4,
    panX: -60,
    panY: 30,
  });
  const widePlan = computeCartesianGridPlan(wideTf, { mode: 'auto', manualStep: 20 });
  assert.equal(widePlan.visible, true, 'T7.1 rotated rectangular viewport grid visible');
  for (const line of widePlan.lines) {
    assert.ok(
      line.p1.x >= -1e-6 &&
        line.p1.x <= wideTf.width + 1e-6 &&
        line.p1.y >= -1e-6 &&
        line.p1.y <= wideTf.height + 1e-6 &&
        line.p2.x >= -1e-6 &&
        line.p2.x <= wideTf.width + 1e-6 &&
        line.p2.y >= -1e-6 &&
        line.p2.y <= wideTf.height + 1e-6,
      'T7.2 all rotated grid segments clipped cleanly inside rectangular viewport'
    );
  }

  console.log('✓ Test 7 PASS: Rotated and rectangular viewports clip grid lines cleanly');
}

// ----------------------------------------------------------------------------
// 8. Line count density protection & non-overlapping labels
// ----------------------------------------------------------------------------
{
  const hugeTf = createViewportTransform({ width: 1600, height: 1000 }, 100, 0, {
    zoom: 0.2,
    panX: 0,
    panY: 0,
  });
  // Pathologically tiny manual step on zoomed-out large canvas
  const densePlan = computeCartesianGridPlan(hugeTf, { mode: 'manual', manualStep: 0.01 });

  assert.equal(densePlan.step, 0.01, 'T8.1 configured manualStep preserved');
  assert.equal(densePlan.densityCapped, true, 'T8.2 density guard activated');
  assert.ok(densePlan.stride > 1, 'T8.3 stride > 1 prevents solid canvas fill');
  assert.ok(
    densePlan.lines.length <= GRID_MAX_LINES_PER_AXIS * 2 + 8,
    `T8.4 total rendered lines (${densePlan.lines.length}) strictly bounded`
  );

  // Verify visible labels do not collide along an axis
  const xLabels = densePlan.lines
    .filter((l) => l.axis === 'x' && l.labelPos !== null)
    .map((l) => l.labelPos!);
  for (let i = 1; i < xLabels.length; i++) {
    const gap = Math.hypot(xLabels[i].x - xLabels[i - 1].x, xLabels[i].y - xLabels[i - 1].y);
    assert.ok(gap >= 40, `T8.5 label gap (${gap.toFixed(1)}px) prevents overlap`);
  }

  console.log('✓ Test 8 PASS: Line count capped & label collisions prevented');
}

// ----------------------------------------------------------------------------
// 9. Strict isolation from GeometryState, History, Engines & Snap/Intersections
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

  // Run AUTO, MANUAL, and OFF grid computations across Pan/Zoom
  const tf = createViewportTransform({ width: 900, height: 600 }, geom.R, 0, {
    zoom: 2.0,
    panX: 80,
    panY: -50,
  });
  computeCartesianGridPlan(tf, DEFAULT_CARTESIAN_GRID_STATE);
  computeCartesianGridPlan(tf, { mode: 'manual', manualStep: 10 });
  computeCartesianGridPlan(tf, { mode: 'off', manualStep: 10 });

  // Grid intersections with circle (e.g., (80, 60) or grid x=60 near circle) do NOT create points or alter snap targets
  const snapNearGrid = snapToGeometry({ x: 50, y: 0 }, geom, 8);
  assert.equal(snapNearGrid.snappedPointId, undefined, 'T9.1 grid lines do not create snap points');
  assert.equal(snapNearGrid.snappedToCircle, undefined, 'T9.2 point (50,0) on grid axis does not falsely snap to R=100');

  assert.equal(JSON.stringify(geom), geomSnapshot, 'T9.3 FullGeometryState unmutated');
  assert.equal(pushHistoryState(history0, geom).past.length, 0, 'T9.4 GeometryHistory unmutated');
  const active = getStandActiveGeometryState(standSession);
  assert.deepEqual(classical.compute(active.pointsU, active.R), cBefore, 'T9.5 ClassicalEngine unaffected');
  assert.deepEqual(matrix.compute(active.pointsU, active.R), mBefore, 'T9.6 MatrixEngine unaffected');

  console.log('✓ Test 9 PASS: Zero leakage into GeometryState, History, Snap targets, or Engines');
}

console.log('======================================================================');
console.log('ALL 9 STG-2 ADAPTIVE CARTESIAN GRID TESTS PASSED');
console.log('======================================================================');
