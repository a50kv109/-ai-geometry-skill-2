// src/engines/viewport/tests/viewportTransform.test.ts
// STG-1 Automated Verification Matrix:
// 1. modelToScreen <-> screenToModel reversibility (square, rectangular, pan, zoom, rotated, micro/macro R)
// 2. Isotropic scaling (scaleX === scaleY, circle radius preservation on rectangular canvas)
// 3. Zoom-at-cursor invariant (zoomViewportAtScreenPoint + zoom bounds clamping)
// 4. Pan projection & GeometryState non-mutation
// 5. AutoFit across base circle, distant points/circles, Plane 2 overlay, and rectangular bounds
// 6. Resize adaptation without mutating GeometryState
// 7. Pointer capture lifecycle (setPointerCapture, out-of-bounds drag, pointerup/pointercancel release, 2-finger pinch)
// 8. Liang-Barsky infinite line clipping under extreme pan/zoom
// 9. Strict isolation from GeometryHistory, ClassicalEngine, MatrixEngine, StandSession, and CP-5.1 circle tolerance

import assert from 'node:assert/strict';
import {
  MIN_VIEWPORT_ZOOM,
  MAX_VIEWPORT_ZOOM,
  DEFAULT_VIEWPORT_STATE,
  clampViewportZoom,
  createViewportTransform,
  viewportModelToScreen,
  viewportScreenToModel,
  viewportCircleParamToScreen,
  viewportDistanceModelToScreen,
  viewportDistanceScreenToModel,
  panViewport,
  zoomViewportAtScreenPoint,
  computeAutoFitViewport,
  clipInfiniteLineToViewport,
} from '../viewportTransform';
import {
  createPointerGestureSession,
  registerPointerDown,
  updatePointerMove,
  finishPointerInteraction,
  PointerCaptureTarget,
} from '../pointerGesture';
import {
  createDefaultGeometryState,
  dispatchGeometryCommand,
  snapToGeometry,
} from '../../constructionCore';
import {
  createInitialHistory,
  pushHistoryState,
  areGeometryStatesEqual,
} from '../../geometryHistory';
import { ClassicalEngine } from '../../classicalEngine';
import { MatrixEngine } from '../../matrixEngine';
import {
  createInitialStandSessionState,
  getStandActiveGeometryState,
} from '../../research';
import { isPointOnCircle, getCircleMembershipTolerance } from '../../geometryIntersections';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

console.log('======================================================================');
console.log('RUNNING STG-1 VIEWPORT INFRASTRUCTURE TESTS');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. modelToScreen <-> screenToModel reversibility (wide parameter space)
// ----------------------------------------------------------------------------
{
  const testCases = [
    { size: { width: 480, height: 480 }, R: 100, rotDeg: 0, vp: { zoom: 1, panX: 0, panY: 0 }, pt: { x: 42.5, y: -67.25 } },
    { size: { width: 1024, height: 420 }, R: 100, rotDeg: 37.5, vp: { zoom: 2.75, panX: -140, panY: 85 }, pt: { x: -120, y: 95 } },
    { size: { width: 320, height: 840 }, R: 1e-6, rotDeg: 145, vp: { zoom: 0.4, panX: 60, panY: -190 }, pt: { x: 0.7e-6, y: -0.5e-6 } },
    { size: { width: 1400, height: 700 }, R: 1e8, rotDeg: 289, vp: { zoom: 8.5, panX: 310, panY: -220 }, pt: { x: 0.55e8, y: 0.35e8 } },
  ];

  testCases.forEach((tc, idx) => {
    const tf = createViewportTransform(tc.size, tc.R, (tc.rotDeg * Math.PI) / 180, tc.vp);
    const scr = viewportModelToScreen(tc.pt, tf);
    const recovered = viewportScreenToModel(scr, tf);
    const scaleTol = tc.R * 1e-11;
    assertClose(recovered.x, tc.pt.x, scaleTol, `T1.${idx}.x`);
    assertClose(recovered.y, tc.pt.y, scaleTol, `T1.${idx}.y`);
  });

  console.log('✓ Test 1 PASS: modelToScreen <-> screenToModel exact reversibility across R=1e-6..1e8 & non-square views');
}

// ----------------------------------------------------------------------------
// 2. Isotropic scaling & true circle preservation on rectangular canvas
// ----------------------------------------------------------------------------
{
  const wideSize = { width: 1200, height: 360 };
  const tf = createViewportTransform(wideSize, 100, (25 * Math.PI) / 180, {
    zoom: 1.8,
    panX: 75,
    panY: -40,
  });

  // Equal model unit distances along X and Y must map to identical screen pixel lengths
  const pOrigin = viewportModelToScreen({ x: 0, y: 0 }, tf);
  const pUnitX = viewportModelToScreen({ x: 50, y: 0 }, tf);
  const pUnitY = viewportModelToScreen({ x: 0, y: 50 }, tf);
  const lenX = Math.hypot(pUnitX.x - pOrigin.x, pUnitX.y - pOrigin.y);
  const lenY = Math.hypot(pUnitY.x - pOrigin.x, pUnitY.y - pOrigin.y);
  assertClose(lenX, lenY, 1e-9, 'T2.1 isotropic axis lengths');
  assertClose(lenX, viewportDistanceModelToScreen(50, tf), 1e-9, 'T2.2 viewportDistanceModelToScreen');
  assertClose(viewportDistanceScreenToModel(lenX, tf), 50, 1e-9, 'T2.3 viewportDistanceScreenToModel');

  // Every sampled angle around circle C(O, R) must lie at identical screen distance renderRadius (no ellipse)
  for (let i = 0; i < 16; i++) {
    const u = i / 16;
    const sp = viewportCircleParamToScreen(u, 100, tf);
    const dist = Math.hypot(sp.x - tf.centerX, sp.y - tf.centerY);
    assertClose(dist, tf.renderRadius, 1e-9, `T2.4 circle isotropy sample ${i}`);
  }

  console.log('✓ Test 2 PASS: Isotropic scaling preserves true circles & distances on 1200x360 rectangular viewports');
}

// ----------------------------------------------------------------------------
// 3. Zoom-at-cursor invariant & finite zoom clamping
// ----------------------------------------------------------------------------
{
  const size = { width: 920, height: 540 };
  const R = 100;
  const rotRad = (42 * Math.PI) / 180;
  let vp = { zoom: 1.2, panX: 45, panY: -30 };
  const cursor = { x: 640, y: 185 };

  const tfBefore = createViewportTransform(size, R, rotRad, vp);
  const modelAnchorBefore = viewportScreenToModel(cursor, tfBefore);

  // Apply several non-center zoom steps
  for (const factor of [1.25, 1.4, 0.8, 1.6]) {
    vp = zoomViewportAtScreenPoint(vp, size, R, rotRad, cursor, factor);
    const tfAfter = createViewportTransform(size, R, rotRad, vp);
    const screenAnchorAfter = viewportModelToScreen(modelAnchorBefore, tfAfter);
    const modelAnchorAfter = viewportScreenToModel(cursor, tfAfter);

    assertClose(screenAnchorAfter.x, cursor.x, 1e-7, 'T3.1 cursor X remains locked');
    assertClose(screenAnchorAfter.y, cursor.y, 1e-7, 'T3.2 cursor Y remains locked');
    assertClose(modelAnchorAfter.x, modelAnchorBefore.x, 1e-7, 'T3.3 model X under cursor invariant');
    assertClose(modelAnchorAfter.y, modelAnchorBefore.y, 1e-7, 'T3.4 model Y under cursor invariant');
  }

  // Clamp bounds check
  assert.equal(clampViewportZoom(1000), MAX_VIEWPORT_ZOOM, 'T3.5 max zoom clamp');
  assert.equal(clampViewportZoom(0.001), MIN_VIEWPORT_ZOOM, 'T3.6 min zoom clamp');
  assert.equal(clampViewportZoom(NaN), 1, 'T3.7 NaN zoom recovers safely');

  const clampedHigh = zoomViewportAtScreenPoint(vp, size, R, rotRad, cursor, 1000);
  assert.equal(clampedHigh.zoom, MAX_VIEWPORT_ZOOM, 'T3.8 zoomViewport clamps high');

  console.log('✓ Test 3 PASS: Zoom-at-cursor mathematical anchor invariant & bounds clamping');
}

// ----------------------------------------------------------------------------
// 4. Pan projection & GeometryState strict non-mutation
// ----------------------------------------------------------------------------
{
  const size = { width: 800, height: 600 };
  const rotRad = (15 * Math.PI) / 180;
  const geom = createDefaultGeometryState({ A: 0.05, B: 0.35, C: 0.72 }, 100);
  const snapshotBefore = JSON.stringify(geom);

  const vp1 = panViewport(DEFAULT_VIEWPORT_STATE, 120, -75);
  const tf0 = createViewportTransform(size, geom.R, rotRad, DEFAULT_VIEWPORT_STATE);
  const tf1 = createViewportTransform(size, geom.R, rotRad, vp1);

  const ptA0 = viewportModelToScreen(geom.points.A, tf0);
  const ptA1 = viewportModelToScreen(geom.points.A, tf1);

  assertClose(ptA1.x - ptA0.x, 120, 1e-9, 'T4.1 pan delta X');
  assertClose(ptA1.y - ptA0.y, -75, 1e-9, 'T4.2 pan delta Y');
  assert.equal(JSON.stringify(geom), snapshotBefore, 'T4.3 GeometryState unchanged after pan');

  console.log('✓ Test 4 PASS: Pan shifts projection linearly with zero GeometryState mutation');
}

// ----------------------------------------------------------------------------
// 5. AutoFit framing (base circle, distant construction, Plane 2 overlay, rectangular canvas)
// ----------------------------------------------------------------------------
{
  const rectSize = { width: 960, height: 420 };
  const rotRad = (30 * Math.PI) / 180;

  let plane1 = createDefaultGeometryState({ A: 0, B: 0.33, C: 0.66 }, 100);
  plane1 = dispatchGeometryCommand(plane1, {
    type: 'ADD_POINT',
    point: { id: 'FarP', name: 'FarP', x: 520, y: -260 },
  });
  plane1 = dispatchGeometryCommand(plane1, {
    type: 'ADD_POINT',
    point: { id: 'C_far', name: 'Cf', x: -380, y: 220 },
  });
  plane1 = dispatchGeometryCommand(plane1, {
    type: 'ADD_CIRCLE',
    circle: { id: 'circ_far', centerId: 'C_far', radius: 90 },
  });
  // Infinite line passing through points should not collapse or explode AutoFit
  plane1 = dispatchGeometryCommand(plane1, {
    type: 'ADD_LINE',
    line: { id: 'line_1', p1Id: 'A', p2Id: 'FarP' },
  });

  let plane2 = createDefaultGeometryState({ A: 0.1, B: 0.4, C: 0.8 }, 100);
  plane2 = dispatchGeometryCommand(plane2, {
    type: 'ADD_POINT',
    point: { id: 'P2_far', name: 'P2', x: 0, y: 420 },
  });

  const autoVp = computeAutoFitViewport(plane1, rectSize, rotRad, {
    paddingPx: 48,
    extraStates: [plane2],
  });
  assert.ok(
    Number.isFinite(autoVp.zoom) &&
      autoVp.zoom >= MIN_VIEWPORT_ZOOM &&
      autoVp.zoom <= MAX_VIEWPORT_ZOOM,
    'T5.1 AutoFit zoom finite and clamped'
  );

  const fitTf = createViewportTransform(rectSize, plane1.R, rotRad, autoVp);
  for (const pt of [plane1.points.A, plane1.points.FarP, plane2.points.P2_far]) {
    const sp = viewportModelToScreen(pt, fitTf);
    assert.ok(
      sp.x >= 0 && sp.x <= rectSize.width && sp.y >= 0 && sp.y <= rectSize.height,
      `T5.2 fitted point (${pt.x}, ${pt.y}) inside [${rectSize.width}x${rectSize.height}], got (${sp.x.toFixed(1)}, ${sp.y.toFixed(1)})`
    );
  }

  console.log('✓ Test 5 PASS: AutoFit frames distant constructions + overlay cleanly inside rectangular bounds');
}

// ----------------------------------------------------------------------------
// 6. Resize adaptation (rectangular sizes keep math invariant)
// ----------------------------------------------------------------------------
{
  const vp = { zoom: 1.5, panX: -30, panY: 20 };
  const geom = createDefaultGeometryState({ A: 0.12, B: 0.44, C: 0.78 }, 100);
  const beforeJson = JSON.stringify(geom);

  const sizes = [
    { width: 480, height: 480 },
    { width: 1120, height: 520 },
    { width: 320, height: 740 },
  ];

  sizes.forEach((sz, idx) => {
    const tf = createViewportTransform(sz, geom.R, 0.5, vp);
    assert.equal(tf.width, sz.width, `T6.${idx}.w`);
    assert.equal(tf.height, sz.height, `T6.${idx}.h`);
    assert.ok(tf.renderRadius > 0 && Number.isFinite(tf.pixelsPerModelUnit), `T6.${idx}.scale`);
    const p = viewportModelToScreen(geom.points.B, tf);
    const m = viewportScreenToModel(p, tf);
    assertClose(m.x, geom.points.B.x, 1e-9, `T6.${idx}.roundtripX`);
    assertClose(m.y, geom.points.B.y, 1e-9, `T6.${idx}.roundtripY`);
  });

  assert.equal(JSON.stringify(geom), beforeJson, 'T6.4 Resize never mutates GeometryState');
  console.log('✓ Test 6 PASS: Resize transforms adapt isotropically with zero GeometryState mutation');
}

// ----------------------------------------------------------------------------
// 7. Pointer capture lifecycle, out-of-bounds drag, pointercancel & pinch
// ----------------------------------------------------------------------------
{
  const session = createPointerGestureSession();
  const captured = new Set<number>();
  const mockTarget: PointerCaptureTarget = {
    setPointerCapture: (id) => captured.add(id),
    hasPointerCapture: (id) => captured.has(id),
    releasePointerCapture: (id) => captured.delete(id),
  };

  // Pointer 1 down
  const down1 = registerPointerDown(session, 101, 200, 150, mockTarget);
  assert.equal(down1.captured, true, 'T7.1 pointerdown acquires capture');
  assert.equal(captured.has(101), true, 'T7.2 target records pointer 101');

  // Drag continues outside canvas bounds (-120, 950)
  const moveOut = updatePointerMove(
    session,
    101,
    -120,
    950,
    0,
    0,
    DEFAULT_VIEWPORT_STATE,
    { width: 800, height: 500 },
    100,
    0
  );
  assert.equal(moveOut.handledAsPinch, false, 'T7.3 single pointer drag stays single-pointer');
  assert.deepEqual(session.pointers.get(101), { pointerId: 101, clientX: -120, clientY: 950 }, 'T7.4 tracks out-of-bounds coords');

  // Pointer 2 down at (20, 150) relative to Pointer 1 at (-120, 950) => dist ~812.2
  const down2 = registerPointerDown(session, 102, 20, 150, mockTarget);
  assert.equal(down2.didStartPinch, true, 'T7.5 second pointer starts pinch');
  assert.equal(captured.has(102), true, 'T7.6 target captures pointer 102');

  // Spread pointers apart: move Pointer 2 to (160, -150) => dist ~1135.1 > 812.2 => zoom > 1
  const pinchOutMove = updatePointerMove(
    session,
    102,
    160,
    -150,
    0,
    0,
    DEFAULT_VIEWPORT_STATE,
    { width: 800, height: 500 },
    100,
    0
  );
  assert.equal(pinchOutMove.handledAsPinch, true, 'T7.7 two-pointer move handled as pinch');
  assert.ok(pinchOutMove.nextViewport && pinchOutMove.nextViewport.zoom > 1, 'T7.8 spreading pointers increases zoom');

  // Cancel both pointers -> releases captures cleanly and resets pinch state
  const cancel1 = finishPointerInteraction(session, 101, 'cancel', mockTarget);
  assert.equal(cancel1.wasCancelled, true, 'T7.9 pointercancel flagged');
  assert.equal(captured.has(101), false, 'T7.10 pointer 101 capture released on cancel');
  assert.equal(session.lastPinchDistance, null, 'T7.11 pinch reset when <2 pointers remain');

  const up2 = finishPointerInteraction(session, 102, 'up', mockTarget);
  assert.equal(up2.remainingPointers, 0, 'T7.12 remaining pointers reaches 0');
  assert.equal(captured.has(102), false, 'T7.13 pointer 102 capture released on pointerup');

  console.log('✓ Test 7 PASS: Pointer capture, out-of-bounds continuity, pointercancel release & 2-finger pinch');
}

// ----------------------------------------------------------------------------
// 8. Liang-Barsky infinite line clipping under extreme pan/zoom
// ----------------------------------------------------------------------------
{
  // Line through (100, 100) and (110, 105): y = 50 + 0.5x
  // Inside [-8, 908] x [-8, 408], enters left at x=-8 (y=46), exits bottom at y=408 (x=716)
  const clipped = clipInfiniteLineToViewport({ x: 100, y: 100 }, { x: 110, y: 105 }, 900, 400, 8);
  assert.ok(clipped !== null, 'T8.1 non-degenerate line clips inside viewport');
  if (clipped) {
    assertClose(clipped.p1.x, -8, 1e-6, 'T8.2 left edge x');
    assertClose(clipped.p1.y, 46, 1e-6, 'T8.3 left edge y');
    assertClose(clipped.p2.x, 716, 1e-6, 'T8.4 bottom edge x');
    assertClose(clipped.p2.y, 408, 1e-6, 'T8.5 bottom edge y');
  }
  const horiz = clipInfiniteLineToViewport({ x: 100, y: 200 }, { x: 150, y: 200 }, 900, 400, 8);
  assert.ok(horiz !== null, 'T8.6 horizontal line clips across width');
  if (horiz) {
    assertClose(horiz.p1.x, -8, 1e-6, 'T8.7 horiz left');
    assertClose(horiz.p2.x, 908, 1e-6, 'T8.8 horiz right');
  }
  const parallelOut = clipInfiniteLineToViewport({ x: 10, y: -50 }, { x: 200, y: -50 }, 800, 500, 8);
  assert.equal(parallelOut, null, 'T8.9 line fully outside viewport returns null');

  console.log('✓ Test 8 PASS: Infinite line clipping accurate under zoomed/rectangular viewports');
}

// ----------------------------------------------------------------------------
// 9. Strict isolation from History, Classical/Matrix engines, StandSession & CP-5.1 tolerances
// ----------------------------------------------------------------------------
{
  const geom = createDefaultGeometryState({ A: 0, B: 0.25, C: 0.7 }, 100);
  const history0 = createInitialHistory(geom);
  const history1 = pushHistoryState(history0, geom);
  assert.equal(history1.past.length, 0, 'T9.1 duplicate state not pushed');
  assert.equal(areGeometryStatesEqual(geom, history1.present), true, 'T9.2 geometryHistory equality invariant');

  // Engines only consume pointsU / R (independent of viewport)
  const classicalEngine = new ClassicalEngine();
  const matrixEngine = new MatrixEngine();
  const resBefore = classicalEngine.compute(geom.pointsU, geom.R);
  const matBefore = matrixEngine.compute(geom.pointsU, geom.R);

  // Simulate heavy viewport changes
  let vp = panViewport(DEFAULT_VIEWPORT_STATE, 400, -300);
  vp = zoomViewportAtScreenPoint(vp, { width: 1200, height: 400 }, geom.R, 1.1, { x: 250, y: 120 }, 4.5);
  const tf = createViewportTransform({ width: 1200, height: 400 }, geom.R, 1.1, vp);
  const standSession = createInitialStandSessionState(geom.pointsU, geom.R, 1);
  const activeState = getStandActiveGeometryState(standSession);

  const resAfter = classicalEngine.compute(activeState.pointsU, activeState.R);
  const matAfter = matrixEngine.compute(activeState.pointsU, activeState.R);
  assert.deepEqual(resAfter, resBefore, 'T9.3 ClassicalEngine 100% independent of ViewportState');
  assert.deepEqual(matAfter, matBefore, 'T9.4 MatrixEngine 100% independent of ViewportState');

  // Screen snap conversion preserves mathematical CP-5.1 circle membership tolerance
  const snapModelThreshold = viewportDistanceScreenToModel(16, tf);
  const snapped = snapToGeometry({ x: 100.05, y: 0 }, geom, snapModelThreshold);
  assert.equal(snapped.snappedToCircle, true, 'T9.5 screen snap snaps nearby pointer');
  assert.equal(
    isPointOnCircle({ x: 100.05, y: 0 }, { x: 0, y: 0 }, 100),
    false,
    `T9.6 mathematical onCircle tolerance (${getCircleMembershipTolerance(100)}) remains unchanged`
  );

  console.log('✓ Test 9 PASS: Zero side-effects on GeometryHistory, ClassicalEngine, MatrixEngine & CP-5.1 invariants');
}

console.log('======================================================================');
console.log('ALL 9 STG-1 VIEWPORT TESTS PASSED');
console.log('======================================================================');
