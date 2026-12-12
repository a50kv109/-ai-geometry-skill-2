// src/engines/tests/testCp51Regression.ts
// CP-5.1 Regression Test Matrix (Scenarios 1..13)
// Validates circle membership, snapping, degenerate triangles, micro/macro numerical stability,
// scale-aware intersections, Plane 1/2 isolation, Undo/FIXED guard, active R propagation,
// and absence of Node 'fs' leakage in production client assets.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createDefaultGeometryState,
  dispatchGeometryCommand,
  snapToGeometry,
  findMatchingCircleForPoint,
} from '../constructionCore';
import {
  intersectLineLine,
  intersectLineCircle,
  intersectCircleCircle,
  intersectLineSegment,
  projectPointToLine,
  isPointOnCircle,
  getCircleMembershipTolerance,
} from '../geometryIntersections';
import { ClassicalEngine } from '../classicalEngine';
import { MatrixEngine } from '../matrixEngine';
import { createGeometrySnapshot } from '../temporalObserver';
import { checkGeometryInvariants } from '../invariants';
import { projectStateToPgsPassport } from '../pgs/pgsProjector';
import {
  createInitialStandSessionState,
  cloneStandPlane1ToPlane2,
  importStandPgsToPlane2,
  selectStandActivePlane,
  dispatchStandCommand,
  syncStandPointsU,
  commitStandDrag,
  undoStandActivePlane,
  canUndoStandActivePlane,
  toggleStandPlane2Lifecycle,
  getStandActiveGeometryState,
} from '../research';

function assertFinite(value: number, label: string) {
  assert.ok(Number.isFinite(value), `${label} must be finite, got ${value}`);
}

console.log('======================================================================');
console.log('RUNNING CP-5.1 REGRESSION SUITE (13 SCENARIOS)');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. Point near circle, NOT on it
// ----------------------------------------------------------------------------
{
  const state = createDefaultGeometryState({ A: 0, B: 0.33, C: 0.66 }, 100);
  // 0.05 away from circle R=100 (tolerance at R=100 is 1e-4)
  const nearPt = { x: 100.05, y: 0 };
  const s1 = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'P_near', name: 'P_near', ...nearPt },
  });
  assert.equal(s1.points['P_near'].onCircle, false, 'S1.1: Point 0.05 off circle must not get onCircle=true');
  assert.equal(s1.points['P_near'].u, undefined, 'S1.2: Off-circle point must have u=undefined');

  // Outside snapThreshold (e.g. threshold=5, delta=8)
  const snapFar = snapToGeometry({ x: 108, y: 0 }, state, 5);
  assert.equal(snapFar.snappedToCircle, undefined, 'S1.3: Must not snap when delta > snapThreshold');
  assert.equal(snapFar.x, 108, 'S1.4: Must preserve x when not snapped');
  console.log('✓ Scenario 1 PASS: Point near circle does not spuriously become onCircle');
}

// ----------------------------------------------------------------------------
// 2. Point on non-origin circle (center != (0,0))
// ----------------------------------------------------------------------------
{
  let state = createDefaultGeometryState({ A: 0, B: 0.25, C: 0.7 }, 100);
  state = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'C1', name: 'C1', x: 50, y: -30 },
  });
  state = dispatchGeometryCommand(state, {
    type: 'ADD_CIRCLE',
    circle: { id: 'circ_user', centerId: 'C1', radius: 40 },
  });
  // Point on C(50,-30), R=40 at angle 60 deg
  const angle = Math.PI / 3;
  const ptOnUserCircle = {
    x: 50 + 40 * Math.cos(angle),
    y: -30 + 40 * Math.sin(angle),
  };
  const match = findMatchingCircleForPoint(ptOnUserCircle, state);
  assert.ok(match && match.circle.id === 'circ_user', 'S2.1: Finds non-origin registered circle');

  const s2 = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'P_user_circ', name: 'Pu', ...ptOnUserCircle },
  });
  assert.equal(s2.points['P_user_circ'].onCircle, true, 'S2.2: Point on non-origin circle has onCircle=true');
  assertFinite(s2.points['P_user_circ'].u ?? NaN, 'S2.3: u around non-origin circle');

  const snapped = snapToGeometry(
    { x: 50 + 42 * Math.cos(angle), y: -30 + 42 * Math.sin(angle) },
    state,
    5
  );
  assert.equal(snapped.snappedToCircle, true, 'S2.4: snapToGeometry snaps to non-origin circle');
  assert.equal(snapped.snappedCircleId, 'circ_user', 'S2.5: snapToGeometry reports matched circleId');
  assert.ok(
    Math.abs(Math.hypot(snapped.x - 50, snapped.y + 30) - 40) < 1e-6,
    'S2.6: Snapped coords lie on non-origin circle radius 40'
  );
  console.log('✓ Scenario 2 PASS: Point on non-origin circle & snapping');
}

// ----------------------------------------------------------------------------
// 3. Multiple circles with different centers & radii (closest match selection)
// ----------------------------------------------------------------------------
{
  let state = createDefaultGeometryState({ A: 0, B: 0.3, C: 0.7 }, 100);
  state = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'C1', name: 'C1', x: 20, y: 0 },
  });
  state = dispatchGeometryCommand(state, {
    type: 'ADD_CIRCLE',
    circle: { id: 'circ_1', centerId: 'C1', radius: 30 },
  });
  state = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'C2', name: 'C2', x: 80, y: 0 },
  });
  state = dispatchGeometryCommand(state, {
    type: 'ADD_CIRCLE',
    circle: { id: 'circ_2', centerId: 'C2', radius: 25 },
  });

  // Near circ_2 (55, 0) is dist 25 from C2=(80,0) (delta=0), and dist 35 from C1=(20,0) (delta=5)
  const snapNearC2 = snapToGeometry({ x: 55.4, y: 0 }, state, 6);
  assert.equal(snapNearC2.snappedCircleId, 'circ_2', 'S3.1: Picks closest circle among multiple circles');
  assert.ok(Math.abs(snapNearC2.x - 55) < 1e-9, 'S3.2: Snaps exactly onto circ_2 boundary');

  const addOnC2 = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'P_c2', name: 'Pc2', x: 55, y: 0 },
  });
  assert.equal(addOnC2.points['P_c2'].onCircle, true, 'S3.3: ADD_POINT recognizes circ_2 membership');
  console.log('✓ Scenario 3 PASS: Multiple circles with different centers & radii');
}

// ----------------------------------------------------------------------------
// 4. Empty state.circles = {} (no fallback to (0,0) / state.R)
// ----------------------------------------------------------------------------
{
  const baseState = createDefaultGeometryState({ A: 0, B: 0.33, C: 0.66 }, 100);
  const emptyCirclesState = {
    ...baseState,
    circles: {},
  };
  const snapEmpty = snapToGeometry({ x: 0, y: 100 }, emptyCirclesState, 10);
  assert.equal(snapEmpty.snappedToCircle, undefined, 'S4.1: Empty circles must not snap to phantom (0,0)/R circle');
  assert.equal(snapEmpty.x, 0, 'S4.2a: Empty circles keeps original x when no point nearby');
  assert.equal(snapEmpty.y, 100, 'S4.2b: Empty circles keeps original y when no point nearby');

  const addEmpty = dispatchGeometryCommand(emptyCirclesState, {
    type: 'ADD_POINT',
    point: { id: 'P_no_circ', name: 'Pn', x: 0, y: 100, onCircle: true },
  });
  assert.equal(addEmpty.points['P_no_circ'].onCircle, false, 'S4.3: Empty circles must force onCircle=false');
  assert.equal(addEmpty.points['P_no_circ'].u, undefined, 'S4.4: Empty circles must not compute u');
  console.log('✓ Scenario 4 PASS: Empty state.circles never falls back to (0,0)/state.R');
}

// ----------------------------------------------------------------------------
// 5. Explicit onCircle: true for off-circle point -> forced false
// ----------------------------------------------------------------------------
{
  const state = createDefaultGeometryState({ A: 0, B: 0.33, C: 0.66 }, 100);
  const res = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'P_lie', name: 'Plie', x: 12, y: 15, onCircle: true, u: 0.25 },
  });
  assert.equal(res.points['P_lie'].onCircle, false, 'S5.1: Rejects false explicit onCircle=true');
  assert.equal(res.points['P_lie'].u, undefined, 'S5.2: Clears u when explicit onCircle=true is invalid');
  console.log('✓ Scenario 5 PASS: Explicit onCircle=true rejected for off-circle point');
}

// ----------------------------------------------------------------------------
// 6. Explicit onCircle: false preserved on geometrically on-circle point
// ----------------------------------------------------------------------------
{
  const state = createDefaultGeometryState({ A: 0, B: 0.33, C: 0.66 }, 100);
  const res = dispatchGeometryCommand(state, {
    type: 'ADD_POINT',
    point: { id: 'P_free', name: 'Pfree', x: 100, y: 0, onCircle: false },
  });
  assert.equal(res.points['P_free'].onCircle, false, 'S6.1: Explicit onCircle=false is preserved');
  assert.equal(res.points['P_free'].u, undefined, 'S6.2: u stays undefined when onCircle=false');
  console.log('✓ Scenario 6 PASS: Explicit onCircle=false preserved');
}

// ----------------------------------------------------------------------------
// 7. Coincident triangle vertices & invalid inputs -> degenerate, zero NaN/Infinity
// ----------------------------------------------------------------------------
{
  const classical = new ClassicalEngine();
  const matrix = new MatrixEngine();

  const cases = [
    { name: 'A=B', pts: { A: 0.2, B: 0.2, C: 0.7 }, R: 100 },
    { name: 'A=B=C', pts: { A: 0.5, B: 0.5, C: 0.5 }, R: 100 },
    { name: 'wraparound A=0,B=1', pts: { A: 0, B: 1, C: 0.4 }, R: 100 },
    { name: 'invalid R=0', pts: { A: 0.1, B: 0.4, C: 0.7 }, R: 0 },
    { name: 'NaN coords', pts: { A: NaN, B: 0.4, C: 0.7 }, R: 100 },
  ];

  for (const tc of cases) {
    const cr = classical.compute(tc.pts, tc.R);
    const mr = matrix.compute(tc.pts, tc.R);
    const snap = createGeometrySnapshot({ pointsU: tc.pts, R: tc.R, scale: 1 });
    const inv = checkGeometryInvariants(snap, cr);

    assert.equal(cr.classification, 'degenerate', `S7 (${tc.name}): Classical must classify as degenerate`);
    assert.equal(mr.classification, 'degenerate', `S7 (${tc.name}): Matrix must classify as degenerate`);
    assert.equal(snap.classification, 'degenerate', `S7 (${tc.name}): Snapshot must classify as degenerate`);
    assert.equal(cr.isDegenerate, true, `S7 (${tc.name}): Classical isDegenerate`);
    assert.equal(mr.isDegenerate, true, `S7 (${tc.name}): Matrix isDegenerate`);
    assert.equal(cr.anglesValid, false, `S7 (${tc.name}): Classical anglesValid=false`);
    assert.equal(mr.anglesValid, false, `S7 (${tc.name}): Matrix anglesValid=false`);
    assertFinite(cr.area, `S7 (${tc.name}) classical area`);
    assertFinite(mr.area, `S7 (${tc.name}) matrix area`);
    assertFinite(cr.perimeter, `S7 (${tc.name}) classical perimeter`);
    assertFinite(mr.perimeter, `S7 (${tc.name}) matrix perimeter`);
    assertFinite(cr.angles.A, `S7 (${tc.name}) classical angle A`);
    assertFinite(mr.angles.B, `S7 (${tc.name}) matrix angle B`);

    const angleInv = inv.find((i) => i.name.includes('180'));
    assert.equal(angleInv?.passed, false, `S7 (${tc.name}): Invariant must not pass 180° check when degenerate`);
    const engineMatchInv = inv.find((i) => i.name.includes('Согласованность'));
    assert.equal(engineMatchInv?.passed, true, `S7 (${tc.name}): Snapshot and engine agree on degeneracy`);
  }
  console.log('✓ Scenario 7 PASS: Coincident vertices & invalid inputs handled without NaN or false right triangles');
}

// ----------------------------------------------------------------------------
// 8. Zero and very small segment lengths
// ----------------------------------------------------------------------------
{
  const zeroProj = projectPointToLine({ x: 5, y: 7 }, { x: 1, y: 2 }, { x: 1, y: 2 });
  assertFinite(zeroProj.x, 'S8.1 zeroProj.x');
  assertFinite(zeroProj.y, 'S8.2 zeroProj.y');

  assert.equal(
    intersectLineLine({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 0 }, { x: 10, y: 10 }),
    null,
    'S8.3: Zero-length line returns null cleanly'
  );
  assert.deepEqual(
    intersectLineCircle({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 0, y: 0 }, 10),
    [],
    'S8.4: Zero-length line-circle intersection returns []'
  );
  assert.equal(
    intersectLineSegment({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 5 }),
    null,
    'S8.5: Zero-length segment returns null'
  );

  // Very small segment length (1e-8) should still intersect cleanly
  const tinyLineHit = intersectLineLine(
    { x: 0, y: 0 },
    { x: 1e-8, y: 0 },
    { x: 5e-9, y: -1e-8 },
    { x: 5e-9, y: 1e-8 }
  );
  assert.ok(tinyLineHit !== null, 'S8.6: Micro segment (1e-8) intersects cleanly');
  assert.ok(Math.abs(tinyLineHit!.x - 5e-9) < 1e-12 && Math.abs(tinyLineHit!.y) < 1e-12, 'S8.7: Micro intersection exact');

  const ccSame = intersectCircleCircle({ x: 0, y: 0 }, 10, { x: 0, y: 0 }, 10);
  assert.deepEqual(ccSame, [], 'S8.8: Concentric equal circles return [] (not NaN)');
  console.log('✓ Scenario 8 PASS: Zero and micro segment lengths');
}

// ----------------------------------------------------------------------------
// 9. Very large (1e8 / 1e10) and very small (1e-6 / 1e-8) model sizes
// ----------------------------------------------------------------------------
{
  const classical = new ClassicalEngine();
  const matrix = new MatrixEngine();
  const pts = { A: 0.0, B: 0.25, C: 0.5 }; // Right triangle (90 deg at B or C? arcs 0.25,0.25,0.5 => right at B)

  for (const R of [1e-8, 1e-6, 1e8, 1e10]) {
    const cr = classical.compute(pts, R);
    const mr = matrix.compute(pts, R);
    assert.equal(cr.classification, 'right', `S9 (R=${R}): Classical classifies 90° right triangle`);
    assert.equal(mr.classification, 'right', `S9 (R=${R}): Matrix classifies 90° right triangle`);
    assertFinite(cr.area, `S9 (R=${R}) classical area`);
    assertFinite(mr.area, `S9 (R=${R}) matrix area`);
    assert.ok(cr.area > 0 && mr.area > 0, `S9 (R=${R}): Positive finite area (no underflow/overflow)`);

    const relAreaDiff = Math.abs(cr.area - mr.area) / cr.area;
    assert.ok(relAreaDiff < 1e-6, `S9 (R=${R}): Classical and Matrix areas agree (${relAreaDiff})`);

    const onPt = { x: R * Math.cos(0.4), y: R * Math.sin(0.4) };
    const offPt = { x: (R + Math.max(1e-3 * R, getCircleMembershipTolerance(R) * 100)) * Math.cos(0.4), y: 0 };
    assert.equal(isPointOnCircle(onPt, { x: 0, y: 0 }, R), true, `S9 (R=${R}): Point on circle detected`);
    assert.equal(isPointOnCircle(offPt, { x: 0, y: 0 }, R), false, `S9 (R=${R}): Off-circle point rejected`);

    const lineHits = intersectLineCircle(
      { x: -2 * R, y: 0.5 * R },
      { x: 2 * R, y: 0.5 * R },
      { x: 0, y: 0 },
      R
    );
    assert.equal(lineHits.length, 2, `S9 (R=${R}): Line-circle intersection finds 2 points`);
    assertFinite(lineHits[0].x, `S9 (R=${R}) hit0.x`);
  }
  console.log('✓ Scenario 9 PASS: Micro (1e-8..1e-6) and macro (1e8..1e10) numerical stability');
}

// ----------------------------------------------------------------------------
// 10. Plane 1 / Plane 2 switching & state/radius isolation
// ----------------------------------------------------------------------------
{
  let stand = createInitialStandSessionState({ A: 0.1, B: 0.4, C: 0.7 }, 100, 1);
  // Create a PGS passport with R=240 and import to Plane 2
  const source240 = createDefaultGeometryState({ A: 0.0, B: 0.25, C: 0.5 }, 240);
  const passport240 = projectStateToPgsPassport(source240);
  stand = importStandPgsToPlane2(stand, JSON.stringify(passport240), 1);

  assert.equal(stand.researchSession.activePlane, 'PLANE_2', 'S10.1: Active plane switched to PLANE_2');
  assert.equal(getStandActiveGeometryState(stand).R, 240, 'S10.2: Plane 2 retains R=240');

  // Switch back to Plane 1 -> R must still be 100
  stand = selectStandActivePlane(stand, 'PLANE_1');
  assert.equal(getStandActiveGeometryState(stand).R, 100, 'S10.3: Plane 1 retains isolated R=100');

  // Mutate Plane 1
  stand = syncStandPointsU(stand, { A: 0.15, B: 0.45, C: 0.8 }, 1, { recordHistory: true });
  stand = selectStandActivePlane(stand, 'PLANE_2');
  assert.equal(getStandActiveGeometryState(stand).pointsU.A, 0, 'S10.4: Plane 2 pointsU isolated from Plane 1 mutation');
  assert.equal(getStandActiveGeometryState(stand).R, 240, 'S10.5: Plane 2 R=240 untouched');
  console.log('✓ Scenario 10 PASS: Plane 1 / Plane 2 isolation including differing R');
}

// ----------------------------------------------------------------------------
// 11. Undo / Redo & FIXED lifecycle guard (no bypasses)
// ----------------------------------------------------------------------------
{
  let stand = createInitialStandSessionState({ A: 0.1, B: 0.4, C: 0.7 }, 100, 1);
  stand = cloneStandPlane1ToPlane2(stand, 1); // activePlane = PLANE_2, BUILDING
  stand = dispatchStandCommand(
    stand,
    { type: 'ADD_POINT', point: { id: 'P2_pt', name: 'Q', x: 20, y: 20 } },
    1
  );
  assert.ok(stand.researchSession.plane2!.geometryState.points['P2_pt'], 'S11.1: Point added to Plane 2 in BUILDING');
  assert.equal(canUndoStandActivePlane(stand), true, 'S11.2: Undo available on Plane 2 in BUILDING');

  // Lock Plane 2 to FIXED
  stand = toggleStandPlane2Lifecycle(stand);
  assert.equal(stand.researchSession.plane2Lifecycle, 'FIXED', 'S11.3: Plane 2 locked to FIXED');
  assert.equal(canUndoStandActivePlane(stand), false, 'S11.4: Undo disabled in FIXED mode');

  // Attempt mutation & Undo while FIXED -> must be blocked and emit notice
  const blockedAdd = dispatchStandCommand(
    stand,
    { type: 'ADD_POINT', point: { id: 'P2_blocked', name: 'B', x: 30, y: 30 } },
    1
  );
  assert.equal(
    blockedAdd.researchSession.plane2!.geometryState.points['P2_blocked'],
    undefined,
    'S11.5: ADD_POINT blocked in FIXED mode'
  );
  assert.ok(blockedAdd.notice?.type === 'warning', 'S11.6: Warning notice raised on FIXED write');

  const blockedUndo = undoStandActivePlane(blockedAdd, 1);
  assert.equal(blockedUndo.restoredState, null, 'S11.7: Undo blocked in FIXED mode');

  // Unlock back to BUILDING and Undo -> point removed cleanly, Plane 1 unaffected
  stand = toggleStandPlane2Lifecycle(blockedAdd);
  const undone = undoStandActivePlane(stand, 1);
  assert.ok(undone.restoredState !== null, 'S11.8: Undo succeeds once unlocked');
  assert.equal(
    undone.nextState.researchSession.plane2!.geometryState.points['P2_pt'],
    undefined,
    'S11.9: Undo removed P2_pt from Plane 2'
  );
  assert.equal(
    undone.nextState.researchSession.plane1.points['P2_pt'],
    undefined,
    'S11.10: Plane 1 remains untouched'
  );

  // Verify drag commit + Undo on Plane 1
  stand = selectStandActivePlane(undone.nextState, 'PLANE_1');
  const preDragP1 = getStandActiveGeometryState(stand);
  stand = syncStandPointsU(stand, { A: 0.22, B: 0.55, C: 0.85 }, 1);
  stand = commitStandDrag(stand, preDragP1, false);
  assert.equal(canUndoStandActivePlane(stand), true, 'S11.11: Drag commit enables Undo on Plane 1');
  const undoneDrag = undoStandActivePlane(stand, 1);
  assert.ok(Math.abs(getStandActiveGeometryState(undoneDrag.nextState).pointsU.A - 0.1) < 1e-9, 'S11.12: Drag undo restores pre-drag pointsU.A');
  console.log('✓ Scenario 11 PASS: Per-plane Undo, drag commit & FIXED lifecycle guard');
}

// ----------------------------------------------------------------------------
// 12. Actual model radius R propagation (state.R != 100)
// ----------------------------------------------------------------------------
{
  const state250 = createDefaultGeometryState({ A: 0.0, B: 0.25, C: 0.5 }, 250);
  const synced = dispatchGeometryCommand(state250, {
    type: 'SYNC_BASE_POINTS',
    pointsU: { A: 0.0, B: 0.25, C: 0.5 },
    R: 320,
  });
  assert.equal(synced.R, 320, 'S12.1: SYNC_BASE_POINTS updates R to 320');
  assert.equal(synced.circles['base_circle'].radius, 320, 'S12.2: base_circle radius updated to 320');

  const cEngine = new ClassicalEngine();
  const mEngine = new MatrixEngine();
  const cr = cEngine.compute(synced.pointsU, synced.R);
  const mr = mEngine.compute(synced.pointsU, synced.R);
  // Hypotenuse is diameter = 2*320 = 640; legs = 320*sqrt(2); area = 320^2 = 102400
  assert.ok(Math.abs(cr.area - 320 * 320) < 1e-4, 'S12.3: ClassicalEngine computes area using active R=320');
  assert.ok(Math.abs(mr.area - 320 * 320) < 1e-4, 'S12.4: MatrixEngine computes area using active R=320');
  console.log('✓ Scenario 12 PASS: Actual model radius R != 100 propagation');
}

// ----------------------------------------------------------------------------
// 13. Absence of Node 'fs' in browser persistence stub & client production bundle
// ----------------------------------------------------------------------------
{
  const browserStubPath = path.resolve(
    process.cwd(),
    'src/kernel/research/researchFindingPersistence.browser.ts'
  );
  const stubContent = fs.readFileSync(browserStubPath, 'utf-8');
  assert.ok(
    !/from\s+['"](node:)?fs(\/promises)?['"]|import\s*\(\s*['"](node:)?fs(\/promises)?['"]\s*\)|require\s*\(\s*['"](node:)?fs(\/promises)?['"]\s*\)/.test(
      stubContent
    ),
    'S13.1: Browser stub contains zero fs imports'
  );

  const distAssetsDir = path.resolve(process.cwd(), 'dist/assets');
  if (fs.existsSync(distAssetsDir)) {
    const assetFiles = fs.readdirSync(distAssetsDir);
    const fsChunks = assetFiles.filter((f) => /browser-external|__vite-browser-external|_fs/i.test(f));
    assert.equal(fsChunks.length, 0, `S13.2: Zero fs external chunks in dist/assets (found: ${fsChunks.join(', ')})`);

    for (const file of assetFiles) {
      if (file.endsWith('.js')) {
        const js = fs.readFileSync(path.join(distAssetsDir, file), 'utf-8');
        assert.ok(
          !js.includes('__vite-browser-external:fs') &&
            !js.includes('Module "fs" has been externalized'),
          `S13.3: Client asset ${file} must not reference externalized fs`
        );
      }
    }
    console.log('✓ Scenario 13 PASS: Browser persistence stub and built dist/assets contain zero fs');
  } else {
    console.log('✓ Scenario 13 PASS (source stub verified; run npm run build to verify dist/assets)');
  }
}

console.log('\n🎉 ALL 13 CP-5.1 REGRESSION SCENARIOS PASSED!');
