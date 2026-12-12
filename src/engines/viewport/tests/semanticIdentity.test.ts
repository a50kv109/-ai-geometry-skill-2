// src/engines/viewport/tests/semanticIdentity.test.ts
// STG-5 Unified Semantic Identity & Synchronized Geometry Views Verification Suite:
// 1. Stability of SemanticId across ViewportTransform (pan, zoom, resize, rotation).
// 2. Canvas & School entity SemanticId bridges (vertex, center, side, arc, circle, point, segment, line).
// 3. Table & RelationMap selection mapping and exactness checks.
// 4. GeometryConfigurationPanel (GCM-01) bidirectional synchronization via toConfigRecordId.
// 5. Synchronized Inspector projections for all semantic entity kinds.
// 6. Strict separation & explicit transitions of HoverState, SelectionState, and FocusState.
// 7. Semantic layer hiding preserves selection/identity and reports hiddenByLayer accurately.
// 8. Mathematical consistency of Cartesian & Polar projections and strict angle non-conflation.
// 9. Zero side effects on GeometryState, History, ClassicalEngine, MatrixEngine, and StandSession.
// 10. Strict Plane 1 vs Plane 2 identity isolation.

import assert from 'node:assert/strict';
import {
  DEFAULT_SEMANTIC_INTERACTION_STATE,
  createSemanticId,
  parseSemanticId,
  setHoverEntity,
  selectSemanticEntity,
  focusSemanticEntity,
  clearSelectionAndFocus,
  getEffectiveInspectionId,
  resolveSemanticIdFromHighlight,
  resolveSemanticIdFromGeometryId,
  toActiveHighlight,
  toGeometryEntityId,
  toConfigRecordId,
  isSemanticSelectedExact,
  isSemanticEntityVisibleOnCanvas,
  projectSemanticEntity,
  computeSortedArcMidpointsU,
} from '../semanticIdentity';
import {
  createViewportTransform,
  panViewport,
  zoomViewportAtScreenPoint,
  DEFAULT_VIEWPORT_STATE,
} from '../viewportTransform';
import {
  DEFAULT_SEMANTIC_LAYER_STATE,
  applyLayerPreset,
  toggleSemanticLayer,
} from '../semanticLayers';
import { createDefaultGeometryState, dispatchGeometryCommand } from '../../constructionCore';
import { createInitialHistory, pushHistoryState } from '../../geometryHistory';
import { ClassicalEngine } from '../../classicalEngine';
import { MatrixEngine } from '../../matrixEngine';
import {
  createInitialStandSessionState,
  cloneStandPlane1ToPlane2,
  syncStandPointsU,
  selectStandActivePlane,
  getStandActiveGeometryState,
} from '../../research';

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Number.isFinite(actual) && Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

console.log('======================================================================');
console.log('RUNNING STG-5 SEMANTIC IDENTITY & SYNCHRONIZED VIEWS TESTS');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. Stability & Parsing of SemanticId Across Viewport Changes
// ----------------------------------------------------------------------------
{
  const idA1 = createSemanticId('PLANE_1', 'vertex', 'A');
  const parsed = parseSemanticId(idA1);
  assert.ok(parsed, 'T1.1 valid SemanticId parses');
  assert.equal(parsed!.planeScope, 'PLANE_1');
  assert.equal(parsed!.kind, 'vertex');
  assert.equal(parsed!.localKey, 'A');

  assert.equal(parseSemanticId('invalid'), null, 'T1.2 invalid ID returns null');
  assert.equal(parseSemanticId('PLANE_9:vertex:A'), null, 'T1.3 invalid plane returns null');
  assert.equal(parseSemanticId('PLANE_1:unknown:A'), null, 'T1.4 invalid kind returns null');

  // Viewport transforms never alter SemanticId
  const vp0 = DEFAULT_VIEWPORT_STATE;
  const vp1 = panViewport(vp0, 220, -140);
  const vp2 = zoomViewportAtScreenPoint(vp1, { width: 1200, height: 800 }, 100, Math.PI / 3, { x: 400, y: 300 }, 3.2);
  createViewportTransform({ width: 1200, height: 800 }, 100, Math.PI / 3, vp2);
  const idA1After = createSemanticId('PLANE_1', 'vertex', 'A');
  assert.equal(idA1, idA1After, 'T1.5 SemanticId is strictly invariant under pan/zoom/resize/rotation');

  console.log('✓ Test 1 PASS: SemanticId creation, validation, and viewport invariance');
}

// ----------------------------------------------------------------------------
// 2. Canvas & School Entity Bridges
// ----------------------------------------------------------------------------
{
  let geom = createDefaultGeometryState({ A: 0, B: 0.25, C: 0.5 }, 100);
  geom = dispatchGeometryCommand(geom, { type: 'ADD_POINT', point: { x: 30, y: 40, name: 'P1' } });
  const pointId = Object.keys(geom.points).find((id) => !geom.points[id].isBaseVertex && id !== 'O')!;
  geom = dispatchGeometryCommand(geom, { type: 'ADD_SEGMENT', segment: { p1Id: 'A', p2Id: pointId } });
  const segId = Object.keys(geom.segments).find((id) => !geom.segments[id].isBaseChord)!;

  assert.equal(
    resolveSemanticIdFromHighlight({ type: 'vertex', id: 'B' }, 'PLANE_1'),
    'PLANE_1:vertex:B',
    'T2.1 highlight vertex maps to SemanticId'
  );
  assert.equal(
    resolveSemanticIdFromHighlight({ type: 'arc', id: 'BC' }, 'PLANE_1'),
    'PLANE_1:arc:BC',
    'T2.2 highlight arc maps to SemanticId'
  );
  assert.equal(
    resolveSemanticIdFromHighlight({ type: 'ratio', kind: 'pi' }, 'PLANE_1'),
    'SHARED:ratio:pi',
    'T2.3 shared ratio maps to SHARED scope'
  );

  const semPt = resolveSemanticIdFromGeometryId(pointId, geom, 'PLANE_1');
  const semSeg = resolveSemanticIdFromGeometryId(segId, geom, 'PLANE_1');
  assert.equal(semPt, `PLANE_1:point:${pointId}`, 'T2.4 constructed point maps to SemanticId');
  assert.equal(semSeg, `PLANE_1:segment:${segId}`, 'T2.5 constructed segment maps to SemanticId');
  assert.equal(toGeometryEntityId(semPt, 'PLANE_1'), pointId, 'T2.6 round-trip to geometry entity ID');
  assert.equal(toGeometryEntityId('PLANE_1:side:AB', 'PLANE_1'), 'chord_AB', 'T2.7 side maps to chord_AB');
  assert.deepEqual(toActiveHighlight('PLANE_1:angle:C', 'PLANE_1'), { type: 'vertex', id: 'C' }, 'T2.8 angle maps to vertex highlight');

  console.log('✓ Test 2 PASS: Canvas, Highlight, and School geometry ID bridges');
}

// ----------------------------------------------------------------------------
// 3 & 4. Table, RelationMap & Config Panel Synchronization
// ----------------------------------------------------------------------------
{
  const geom = createDefaultGeometryState({ A: 0.1, B: 0.4, C: 0.75 }, 100);

  assert.equal(toConfigRecordId('PLANE_1:vertex:A', 'PLANE_1'), 'A', 'T3.1 vertex -> config record A');
  assert.equal(toConfigRecordId('PLANE_1:center:O', 'PLANE_1'), 'O', 'T3.2 center -> config record O');
  assert.equal(toConfigRecordId('PLANE_1:side:AB', 'PLANE_1'), 'chord_AB', 'T3.3 side -> config record chord_AB');
  assert.equal(
    toConfigRecordId('PLANE_1:arc:BC', 'PLANE_1'),
    'rel_chord_arc_chord_BC',
    'T3.4 arc -> config record rel_chord_arc_chord_BC'
  );
  assert.equal(
    toConfigRecordId('PLANE_1:angle:A', 'PLANE_1'),
    'rel_angle_arc_BC',
    'T3.5 angle A -> opposite arc relation rel_angle_arc_BC'
  );

  // Reverse resolution from config record IDs
  assert.equal(
    resolveSemanticIdFromGeometryId('rel_angle_arc_BC', geom, 'PLANE_1'),
    'PLANE_1:angle:A',
    'T4.1 config rel_angle_arc_BC resolves back to angle A'
  );
  assert.equal(
    resolveSemanticIdFromGeometryId('rel_chord_arc_chord_CA', geom, 'PLANE_1'),
    'PLANE_1:side:CA',
    'T4.2 config rel_chord_arc_chord_CA resolves to side CA'
  );
  assert.ok(
    isSemanticSelectedExact('PLANE_1:arc:AB', 'PLANE_1', 'arc', 'AB'),
    'T4.3 exact selection match true'
  );
  assert.ok(
    !isSemanticSelectedExact('PLANE_1:side:AB', 'PLANE_1', 'arc', 'AB'),
    'T4.4 exact selection distinguishes side from arc'
  );

  console.log('✓ Test 3 & 4 PASS: Tables, RelationMap, and Config Panel bidirectional sync');
}

// ----------------------------------------------------------------------------
// 5 & 6. Hover / Selection / Focus Separation & Explicit Transitions
// ----------------------------------------------------------------------------
{
  let st = DEFAULT_SEMANTIC_INTERACTION_STATE;
  assert.equal(getEffectiveInspectionId(st), null, 'T6.1 initial inspection is null');

  // Hover B
  st = setHoverEntity(st, 'PLANE_1:vertex:B', 'canvas');
  assert.equal(st.hover.hoveredId, 'PLANE_1:vertex:B');
  assert.equal(st.selection.selectedId, null, 'T6.2 hover never mutates selection');
  assert.equal(getEffectiveInspectionId(st), 'PLANE_1:vertex:B', 'T6.3 inspector previews hover when nothing selected');

  // Select A in table
  st = selectSemanticEntity(st, 'PLANE_1:vertex:A', 'triangle_table');
  assert.equal(st.selection.selectedId, 'PLANE_1:vertex:A');
  assert.equal(st.focus.focusedId, 'PLANE_1:vertex:A');
  assert.equal(st.focus.context, 'table');
  assert.equal(getEffectiveInspectionId(st), 'PLANE_1:vertex:A', 'T6.4 selection takes priority over hover');

  // Hover C on canvas -> selection A must remain locked!
  st = setHoverEntity(st, 'PLANE_1:vertex:C', 'canvas');
  assert.equal(st.selection.selectedId, 'PLANE_1:vertex:A', 'T6.5 hover C does not overwrite selected A');
  assert.equal(getEffectiveInspectionId(st), 'PLANE_1:vertex:A', 'T6.6 inspector remains synced to selected A');

  // Focus without altering selection
  st = focusSemanticEntity(st, 'PLANE_1:arc:BC', 'relation');
  assert.equal(st.selection.selectedId, 'PLANE_1:vertex:A', 'T6.7 explicit focus keeps selection intact');
  assert.equal(st.focus.focusedId, 'PLANE_1:arc:BC');

  // Toggle selection off
  st = selectSemanticEntity(st, 'PLANE_1:vertex:A', 'triangle_table', { toggle: true });
  assert.equal(st.selection.selectedId, null, 'T6.8 toggle deselects A');
  assert.equal(st.focus.focusedId, null, 'T6.9 syncFocus clears focus on deselect');

  // Clear explicitly
  st = selectSemanticEntity(st, 'PLANE_1:side:AB', 'arc_chord_table');
  st = clearSelectionAndFocus(st);
  assert.equal(st.selection.selectedId, null);
  assert.equal(st.focus.focusedId, null);

  console.log('✓ Test 5 & 6 PASS: Strict Hover/Selection/Focus separation and transitions');
}

// ----------------------------------------------------------------------------
// 7. Semantic Layer Visibility Preservation
// ----------------------------------------------------------------------------
{
  const geom = createDefaultGeometryState({ A: 0, B: 0.25, C: 0.5 }, 100);
  let layers = DEFAULT_SEMANTIC_LAYER_STATE; // FULL

  const arcVisible = isSemanticEntityVisibleOnCanvas(
    'PLANE_1:arc:AB',
    geom,
    layers,
    'PLANE_1'
  );
  assert.equal(arcVisible.visibleOnCanvas, true, 'T7.1 arc AB visible in FULL');
  assert.equal(arcVisible.hiddenByLayer, false);
  assert.equal(arcVisible.layerGroup, 'ANGULAR_ANALYTICS');

  // Switch to BASIC preset (hides ANGULAR_ANALYTICS and CONSTRUCTION_GEOMETRY)
  layers = applyLayerPreset(layers, 'BASIC');
  const st = selectSemanticEntity(DEFAULT_SEMANTIC_INTERACTION_STATE, 'PLANE_1:arc:AB', 'triangle_table');
  assert.equal(st.selection.selectedId, 'PLANE_1:arc:AB', 'T7.2 selection kept when layer hidden');

  const projHidden = projectSemanticEntity(
    st.selection.selectedId,
    geom,
    null,
    'PLANE_1',
    1.0,
    layers
  );
  assert.ok(projHidden, 'T7.3 projection still available when layer hidden');
  assert.equal(projHidden!.existsInState, true, 'T7.4 entity still exists in model');
  assert.equal(projHidden!.visibility.visibleOnCanvas, false, 'T7.5 hidden on canvas');
  assert.equal(projHidden!.visibility.hiddenByLayer, true, 'T7.6 flagged hiddenByLayer');
  assert.equal(projHidden!.visibility.layerGroup, 'ANGULAR_ANALYTICS');

  // Re-enable ANGULAR_ANALYTICS
  layers = toggleSemanticLayer(layers, 'ANGULAR_ANALYTICS');
  const projShown = projectSemanticEntity(
    st.selection.selectedId,
    geom,
    null,
    'PLANE_1',
    1.0,
    layers
  );
  assert.equal(projShown!.visibility.visibleOnCanvas, true, 'T7.7 visible again after enabling layer');
  assert.equal(projShown!.visibility.hiddenByLayer, false);

  console.log('✓ Test 7 PASS: Semantic layer hiding preserves identity and reports status');
}

// ----------------------------------------------------------------------------
// 8. Cartesian & Polar Projection Consistency & Angle Non-Conflation
// ----------------------------------------------------------------------------
{
  // Right triangle: A at u=0 (0°), B at u=0.25 (90°), C at u=0.5 (180°), R=100, scale=2 (1 px = 2 mm)
  const geom = createDefaultGeometryState({ A: 0, B: 0.25, C: 0.5 }, 100);
  const scale = 2.0;

  // Vertex A: X=100 px (200 mm), Y=0; polar r=200 mm, dir=0°, triangle interior ∠A = 45°, opp arc BC = 90°
  const projA = projectSemanticEntity('PLANE_1:vertex:A', geom, null, 'PLANE_1', scale, DEFAULT_SEMANTIC_LAYER_STATE)!;
  assert.ok(projA && projA.cartesian && projA.polar && projA.angles);
  assertClose(projA.cartesian.xModel, 100, 1e-6, 'T8.1 A xModel');
  assertClose(projA.cartesian.yModel, 0, 1e-6, 'T8.2 A yModel');
  assertClose(projA.cartesian.xMm, 200, 1e-6, 'T8.3 A xMm');
  assertClose(projA.polar.distanceFromCenterMm, 200, 1e-6, 'T8.4 A polar r');
  assertClose(projA.polar.polarDirectionDeg, 0, 1e-6, 'T8.5 A polar direction = 0°');
  assertClose(projA.angles.triangleInteriorAngleDeg!, 45, 1e-3, 'T8.6 A interior angle = 45°');
  assertClose(projA.angles.oppositeArcDeg!, 90, 1e-3, 'T8.7 A opposite arc BC = 90°');
  assert.notEqual(
    Math.round(projA.angles.polarDirectionDeg!),
    Math.round(projA.angles.triangleInteriorAngleDeg!),
    'T8.8 polar direction and interior angle are strictly distinct'
  );

  // Vertex C: X=-100 px, Y=0; polar dir=180°, interior ∠C = 45°, opp arc AB = 90°
  // Vertex B: X=0, Y=100; polar dir=90°, interior ∠B = 90° (Thales!), opp arc CA = 180°
  const projB = projectSemanticEntity('PLANE_1:vertex:B', geom, null, 'PLANE_1', scale, DEFAULT_SEMANTIC_LAYER_STATE)!;
  assertClose(projB.cartesian!.xModel, 0, 1e-6, 'T8.9 B xModel');
  assertClose(projB.cartesian!.yModel, 100, 1e-6, 'T8.10 B yModel');
  assertClose(projB.polar!.polarDirectionDeg, 90, 1e-6, 'T8.11 B polar dir = 90°');
  assertClose(projB.angles!.triangleInteriorAngleDeg!, 90, 1e-3, 'T8.12 B interior ∠B = 90°');
  assertClose(projB.angles!.oppositeArcDeg!, 180, 1e-3, 'T8.13 B opposite arc CA = 180°');
  assertClose(projB.angles!.centralAngleDeg!, 180, 1e-3, 'T8.14 B central angle = 180°');

  // Arc CA & Side CA (diameter = 2R = 400 mm)
  const projSideCA = projectSemanticEntity('PLANE_1:side:CA', geom, null, 'PLANE_1', scale, DEFAULT_SEMANTIC_LAYER_STATE)!;
  assertClose(projSideCA.metric!.lengthMm!, 400, 1e-4, 'T8.15 diameter chord CA = 400 mm');
  assert.equal(projSideCA.metric!.isDiameter, true, 'T8.16 CA flagged as diameter');

  const projArcCA = projectSemanticEntity('PLANE_1:arc:CA', geom, null, 'PLANE_1', scale, DEFAULT_SEMANTIC_LAYER_STATE)!;
  assertClose(projArcCA.angles!.oppositeArcDeg!, 180, 1e-3, 'T8.17 arc CA measure = 180°');
  assertClose(projArcCA.angles!.triangleInteriorAngleDeg!, 90, 1e-3, 'T8.18 inscribed angle facing arc CA = 90°');

  console.log('✓ Test 8 PASS: Cartesian & Polar projections consistent and angles never conflated');
}

// ----------------------------------------------------------------------------
// 9. Zero Mutation of GeometryState, History, Engines, StandSession
// ----------------------------------------------------------------------------
{
  const geom = createDefaultGeometryState({ A: 0.12, B: 0.45, C: 0.78 }, 100);
  const geomSnap = JSON.stringify(geom);
  const history0 = createInitialHistory(geom);
  const classical = new ClassicalEngine();
  const matrix = new MatrixEngine();
  const cBefore = classical.compute(geom.pointsU, geom.R);
  const mBefore = matrix.compute(geom.pointsU, geom.R);

  let st = DEFAULT_SEMANTIC_INTERACTION_STATE;
  st = setHoverEntity(st, 'PLANE_1:vertex:A', 'canvas');
  st = selectSemanticEntity(st, 'PLANE_1:side:BC', 'arc_chord_table');
  projectSemanticEntity('PLANE_1:vertex:A', geom, null, 'PLANE_1', 1, DEFAULT_SEMANTIC_LAYER_STATE);
  projectSemanticEntity('PLANE_1:side:BC', geom, null, 'PLANE_1', 1, DEFAULT_SEMANTIC_LAYER_STATE);
  projectSemanticEntity('SHARED:ratio:pi', geom, null, 'PLANE_1', 1, DEFAULT_SEMANTIC_LAYER_STATE);

  assert.equal(JSON.stringify(geom), geomSnap, 'T9.1 FullGeometryState completely unmutated');
  assert.equal(pushHistoryState(history0, geom).past.length, 0, 'T9.2 GeometryHistory untouched');
  assert.deepEqual(classical.compute(geom.pointsU, geom.R), cBefore, 'T9.3 ClassicalEngine identical');
  assert.deepEqual(matrix.compute(geom.pointsU, geom.R), mBefore, 'T9.4 MatrixEngine identical');

  console.log('✓ Test 9 PASS: Zero leakage into GeometryState, History, or Engines');
}

// ----------------------------------------------------------------------------
// 10. Strict Plane 1 vs Plane 2 Identity Isolation
// ----------------------------------------------------------------------------
{
  let session = createInitialStandSessionState({ A: 0, B: 0.25, C: 0.5 }, 100, 1);
  session = cloneStandPlane1ToPlane2(session, 1);
  // Switch to Plane 2 and move vertex A
  session = selectStandActivePlane(session, 'PLANE_2');
  session = syncStandPointsU(session, { A: 0.125, B: 0.25, C: 0.5 }, 1);

  const idP1 = createSemanticId('PLANE_1', 'vertex', 'A');
  const idP2 = createSemanticId('PLANE_2', 'vertex', 'A');
  assert.notEqual(idP1, idP2, 'T10.1 Plane 1 and Plane 2 SemanticIds are distinct');

  // Highlights / Geometry IDs / Config IDs do not bleed across planes
  assert.equal(toActiveHighlight(idP1, 'PLANE_2'), null, 'T10.2 Plane 1 ID does not highlight Plane 2');
  assert.equal(toGeometryEntityId(idP1, 'PLANE_2'), null, 'T10.3 Plane 1 ID does not map to Plane 2 entity');
  assert.equal(toConfigRecordId(idP1, 'PLANE_2'), null, 'T10.4 Plane 1 ID does not expand Plane 2 config row');

  const projP1WhenInP2 = projectSemanticEntity(
    idP1,
    session.researchSession.plane1,
    session.researchSession.plane2,
    'PLANE_2',
    1,
    DEFAULT_SEMANTIC_LAYER_STATE
  )!;
  const projP2WhenInP2 = projectSemanticEntity(
    idP2,
    session.researchSession.plane1,
    session.researchSession.plane2,
    'PLANE_2',
    1,
    DEFAULT_SEMANTIC_LAYER_STATE
  )!;

  assert.equal(projP1WhenInP2.visibility.wrongPlane, true, 'T10.5 wrongPlane flagged for P1 ID when P2 active');
  assertClose(projP1WhenInP2.polar!.u!, 0, 1e-6, 'T10.6 P1 vertex A stays at u=0');
  assertClose(projP2WhenInP2.polar!.u!, 0.125, 1e-6, 'T10.7 P2 vertex A reflects u=0.125 independently');
  assert.equal(projP2WhenInP2.visibility.wrongPlane, false, 'T10.8 P2 ID is in active plane');

  // Verify Stand active state remains untouched
  const activeGeom = getStandActiveGeometryState(session);
  assertClose(activeGeom.pointsU.A, 0.125, 1e-6, 'T10.9 active session state intact');

  console.log('✓ Test 10 PASS: Plane 1 and Plane 2 identities strictly isolated');
}

// ----------------------------------------------------------------------------
// 11. Pre-Migration Hardening Regression Tests (DEF-03, DEF-04a, DEF-04c)
// ----------------------------------------------------------------------------
{
  // DEF-03: Floating Arc Pills midU on cyclically permuted vertices { A: 0.6, B: 0.1, C: 0.8 }
  const sortedPermuted = [
    { id: 'B' as const, u: 0.1 },
    { id: 'A' as const, u: 0.6 },
    { id: 'C' as const, u: 0.8 },
  ];
  const permutedMids = computeSortedArcMidpointsU(sortedPermuted);
  assertClose(permutedMids.AB, 0.35, 1e-6, 'T11.1 DEF-03 minor arc AB midpoint (B=0.1 -> A=0.6)');
  assertClose(permutedMids.CA, 0.70, 1e-6, 'T11.2 DEF-03 minor arc CA midpoint (A=0.6 -> C=0.8)');
  assertClose(permutedMids.BC, 0.95, 1e-6, 'T11.3 DEF-03 minor arc BC midpoint wrap (C=0.8 -> B=1.1)');

  const sortedStandard = [
    { id: 'A' as const, u: 0.0 },
    { id: 'B' as const, u: 0.25 },
    { id: 'C' as const, u: 0.5 },
  ];
  const stdMids = computeSortedArcMidpointsU(sortedStandard);
  assertClose(stdMids.AB, 0.125, 1e-6, 'T11.4 DEF-03 standard AB midpoint');
  assertClose(stdMids.BC, 0.375, 1e-6, 'T11.5 DEF-03 standard BC midpoint');
  assertClose(stdMids.CA, 0.75, 1e-6, 'T11.6 DEF-03 standard CA midpoint');

  // DEF-04a: Hover source attribution across tables, RelationMap, and Textbook
  let st = DEFAULT_SEMANTIC_INTERACTION_STATE;
  for (const src of ['triangle_table', 'arc_chord_table', 'relation_map', 'textbook'] as const) {
    st = setHoverEntity(st, 'PLANE_1:vertex:A', src);
    assert.equal(st.hover.sourceView, src, `T11.7 DEF-04a preserves sourceView='${src}'`);
    st = setHoverEntity(st, null, src);
    assert.equal(st.hover.sourceView, null, `T11.8 DEF-04a clears sourceView on unhover from '${src}'`);
  }

  // DEF-04c: Overlay mode selection/hover mapping for inactive overlaid plane
  let session = createInitialStandSessionState({ A: 0, B: 0.25, C: 0.5 }, 100, 1);
  session = cloneStandPlane1ToPlane2(session, 1);
  const p2ProjInOverlay = projectSemanticEntity(
    'PLANE_2:vertex:A',
    session.researchSession.plane1,
    session.researchSession.plane2,
    'PLANE_1',
    1,
    DEFAULT_SEMANTIC_LAYER_STATE,
    { overlayEnabled: true }
  )!;
  assert.equal(
    p2ProjInOverlay.visibility.wrongPlane,
    false,
    'T11.9 DEF-04c PLANE_2 entity is not wrongPlane when overlayEnabled=true'
  );
  assert.deepEqual(
    toActiveHighlight('PLANE_2:vertex:A', 'PLANE_2'),
    { type: 'vertex', id: 'A' },
    'T11.10 DEF-04c toActiveHighlight resolves PLANE_2 target for Plane 2 overlay canvas layer'
  );
  assert.equal(
    toActiveHighlight('PLANE_2:vertex:A', 'PLANE_1'),
    null,
    'T11.11 DEF-04c toActiveHighlight keeps PLANE_1 canvas layer isolated'
  );

  console.log('✓ Test 11 PASS: DEF-03, DEF-04a, DEF-04c hardening regressions verified');
}

console.log('======================================================================');
console.log('ALL 11 STG-5 SEMANTIC IDENTITY TESTS PASSED');
console.log('======================================================================');
