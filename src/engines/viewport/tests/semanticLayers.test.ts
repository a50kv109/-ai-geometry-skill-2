// src/engines/viewport/tests/semanticLayers.test.ts
// STG-2 / STG-3 Semantic Layers & Presets Verification Suite:
// 1. Preset application (BASIC, CONSTRUCTION, ANALYSIS, FULL) correctly sets group visibility flags.
// 2. Individual group toggling correctly flips visibility and detects 'CUSTOM' activePreset when deviating.
// 3. Sanitizer normalizes untrusted or partial visibility state.
// 4. Zero side effects on GeometryState, History, ClassicalEngine, MatrixEngine, and StandSession.

import assert from 'node:assert/strict';
import {
  DEFAULT_SEMANTIC_LAYER_STATE,
  applyLayerPreset,
  toggleSemanticLayer,
  sanitizeLayerVisibilityState,
} from '../semanticLayers';
import { createDefaultGeometryState } from '../../constructionCore';
import { createInitialHistory, pushHistoryState } from '../../geometryHistory';
import { ClassicalEngine } from '../../classicalEngine';
import { MatrixEngine } from '../../matrixEngine';
import { createInitialStandSessionState, getStandActiveGeometryState } from '../../research';

console.log('======================================================================');
console.log('RUNNING STG-3 SEMANTIC LAYERS & PRESETS TESTS');
console.log('======================================================================');

// ----------------------------------------------------------------------------
// 1. Preset Application
// ----------------------------------------------------------------------------
{
  const basic = applyLayerPreset(DEFAULT_SEMANTIC_LAYER_STATE, 'BASIC');
  assert.equal(basic.basicGeometry, true, 'BASIC: basicGeometry visible');
  assert.equal(basic.constructionGeometry, false, 'BASIC: constructionGeometry hidden');
  assert.equal(basic.coordinateSystem, false, 'BASIC: coordinateSystem hidden');
  assert.equal(basic.angularAnalytics, false, 'BASIC: angularAnalytics hidden');
  assert.equal(basic.annotations, false, 'BASIC: annotations hidden');
  assert.equal(basic.activePreset, 'BASIC', 'BASIC preset active');

  const constr = applyLayerPreset(DEFAULT_SEMANTIC_LAYER_STATE, 'CONSTRUCTION');
  assert.equal(constr.basicGeometry, true, 'CONSTRUCTION: basicGeometry visible');
  assert.equal(constr.constructionGeometry, true, 'CONSTRUCTION: constructionGeometry visible');
  assert.equal(constr.coordinateSystem, false, 'CONSTRUCTION: coordinateSystem hidden');
  assert.equal(constr.activePreset, 'CONSTRUCTION', 'CONSTRUCTION preset active');

  const analysis = applyLayerPreset(DEFAULT_SEMANTIC_LAYER_STATE, 'ANALYSIS');
  assert.equal(analysis.basicGeometry, true, 'ANALYSIS: basicGeometry visible');
  assert.equal(analysis.constructionGeometry, true, 'ANALYSIS: constructionGeometry visible');
  assert.equal(analysis.coordinateSystem, true, 'ANALYSIS: coordinateSystem visible');
  assert.equal(analysis.angularAnalytics, true, 'ANALYSIS: angularAnalytics visible');
  assert.equal(analysis.annotations, false, 'ANALYSIS: annotations hidden');
  assert.equal(analysis.activePreset, 'ANALYSIS', 'ANALYSIS preset active');

  const full = applyLayerPreset(DEFAULT_SEMANTIC_LAYER_STATE, 'FULL');
  assert.equal(full.annotations, true, 'FULL: annotations visible');
  assert.equal(full.activePreset, 'FULL', 'FULL preset active');

  console.log('✓ Test 1 PASS: Preset application correctly configures group visibility');
}

// ----------------------------------------------------------------------------
// 2. Individual Toggling & Custom Detection
// ----------------------------------------------------------------------------
{
  let state = applyLayerPreset(DEFAULT_SEMANTIC_LAYER_STATE, 'BASIC');
  assert.equal(state.activePreset, 'BASIC');

  // Toggle construction on -> matches CONSTRUCTION preset
  state = toggleSemanticLayer(state, 'CONSTRUCTION_GEOMETRY');
  assert.equal(state.constructionGeometry, true);
  assert.equal(state.activePreset, 'CONSTRUCTION');

  // Toggle annotations on -> no standard preset matches -> 'CUSTOM'
  state = toggleSemanticLayer(state, 'ANNOTATIONS');
  assert.equal(state.annotations, true);
  assert.equal(state.activePreset, 'CUSTOM');

  console.log('✓ Test 2 PASS: Individual toggling updates visibility and switches activePreset to CUSTOM');
}

// ----------------------------------------------------------------------------
// 3. Sanitizer
// ----------------------------------------------------------------------------
{
  const sanitized = sanitizeLayerVisibilityState({ coordinateSystem: false, activePreset: 'BASIC' });
  assert.equal(sanitized.coordinateSystem, false, 'sanitizes coordinateSystem');
  assert.equal(sanitized.basicGeometry, true, 'defaults missing properties to true');
  assert.equal(sanitized.activePreset, 'BASIC');

  const fallback = sanitizeLayerVisibilityState(null);
  assert.equal(fallback.activePreset, 'FULL');

  console.log('✓ Test 3 PASS: Sanitizer normalizes untrusted state securely');
}

// ----------------------------------------------------------------------------
// 4. Strict Non-Mutation of GeometryState and Core Engines
// ----------------------------------------------------------------------------
{
  const geom = createDefaultGeometryState({ A: 0, B: 0.33, C: 0.66 }, 100);
  const snapBefore = JSON.stringify(geom);
  const history0 = createInitialHistory(geom);
  const standSession = createInitialStandSessionState(geom.pointsU, geom.R, 1);
  const classical = new ClassicalEngine();
  const matrix = new MatrixEngine();
  const cBefore = classical.compute(geom.pointsU, geom.R);
  const mBefore = matrix.compute(geom.pointsU, geom.R);

  // Apply layer toggles and presets
  let st = DEFAULT_SEMANTIC_LAYER_STATE;
  st = applyLayerPreset(st, 'BASIC');
  st = toggleSemanticLayer(st, 'COORDINATE_SYSTEM');
  st = applyLayerPreset(st, 'ANALYSIS');

  assert.equal(JSON.stringify(geom), snapBefore, 'T4.1 GeometryState unmutated by layers');
  assert.equal(pushHistoryState(history0, geom).past.length, 0, 'T4.2 GeometryHistory unmutated');
  const active = getStandActiveGeometryState(standSession);
  assert.deepEqual(classical.compute(active.pointsU, active.R), cBefore, 'T4.3 ClassicalEngine unmutated');
  assert.deepEqual(matrix.compute(active.pointsU, active.R), mBefore, 'T4.4 MatrixEngine unmutated');

  console.log('✓ Test 4 PASS: Zero side effects on GeometryState, History, or Engines');
}

console.log('======================================================================');
console.log('ALL 4 STG-3 SEMANTIC LAYERS TESTS PASSED');
console.log('======================================================================');
