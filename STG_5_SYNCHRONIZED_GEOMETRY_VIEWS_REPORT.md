# STG-5 — Unified Semantic Identity and Synchronized Geometry Views: Implementation & Verification Report

## 1. Executive Summary
Stage **STG-5** implements **Unified Semantic Identity and Synchronized Geometry Views** across the `ai-geometry-skill 2D` graphical stand. Building cleanly on STG-1 (`ViewportTransform`), STG-2 (`CartesianGrid`), STG-3 (`SemanticLayers`), and STG-4 (`CircularGrid`), STG-5 ensures that every geometric entity preserves a single plane-scoped, viewport-invariant `SemanticId` across the Interactive Canvas, Cartesian/Polar projections, `TriangleStateTable`, `ArcChordTable`, `RelationMap`, `GeometryConfigurationPanel` (GCM-01), `SchoolObjectInventory`, and the new Synchronized Entity Inspector (`EntityInspectorCard`).

---

## 2. Architectural Invariants & Compliance
- **Zero Kernel / Headless Mutation**: `src/kernel/`, `src/environment/`, `HeadlessGeometrySession`, `S1–S4`, `CP-4`, `CP-5.1`, and `GIEM Level C` remain 100% untouched.
- **Zero GeometryState Duplication**: All Cartesian coordinates (`xModel`, `yModel`, `xMm`, `yMm`), Polar coordinates (`r`, `θ`, `u`), and angular metrics are computed as pure read-only projections on demand from `FullGeometryState`.
- **Zero Side Effects on History**: Selecting, hovering, focusing, switching display modes, or toggling semantic layers never creates `GeometryHistory` entries or alters `ClassicalEngine` / `MatrixEngine` outputs.
- **Strict Boundary Discipline**: STG-5 ends cleanly at synchronized identity and inspector views; CP-6 has not been initiated.

---

## 3. Unified Semantic Identity Model (`src/engines/viewport/semanticIdentity.ts`)
- **Format**: `SemanticId = "${planeScope}:${kind}:${localKey}"`
  - `SemanticPlaneScope`: `'PLANE_1' | 'PLANE_2' | 'SHARED'`
  - `SemanticEntityKind`: `'vertex' | 'center' | 'side' | 'arc' | 'circle' | 'radius' | 'angle' | 'point' | 'segment' | 'line' | 'relation' | 'ratio'`
- **Deterministic Bridges**:
  - `createSemanticId` / `parseSemanticId`: Strict validation and viewport-invariant identity construction.
  - `resolveSemanticIdFromHighlight` / `toActiveHighlight`: Bidirectional bridge to legacy `ActiveHighlight` across Canvas, tables, RelationMap, and InteractiveTextbook.
  - `resolveSemanticIdFromGeometryId` / `toGeometryEntityId`: Maps between `FullGeometryState` IDs (`A`, `B`, `C`, `O`, `chord_AB`, `base_circle`, `P1`, `seg_1`, etc.) and `SemanticId`.
  - `toConfigRecordId`: Maps `SemanticId` to GCM-01 `ConfigurationRecord` IDs (`A`, `O`, `chord_AB`, `rel_chord_arc_chord_*`, `rel_angle_arc_*`, constructed elements).
  - **PGS Bridge**: Preserves `portableId` metadata from `plane2Workspace.identityRegistry` alongside `SemanticId`.

---

## 4. Separated Interaction State Machine (`HoverState`, `SelectionState`, `FocusState`)
- **`HoverState`**: Ephemeral pointer/table hover preview (`hoveredId`, `sourceView`). Hovering an entity never overwrites `SelectionState`.
- **`SelectionState`**: Explicit persistent selection (`selectedId`, `sourceView`). Takes priority over `HoverState` in the Inspector (`getEffectiveInspectionId`).
- **`FocusState`**: Contextual view focus (`focusedId`, `context: 'inspector' | 'relation' | 'table' | 'canvas' | 'school'`).
- **Pure Transitions**: `setHoverEntity`, `selectSemanticEntity` (with optional `toggle` and `syncFocus`), `focusSemanticEntity`, and `clearSelectionAndFocus`.

---

## 5. Synchronized Geometry Views
1. **`CanvasStage.tsx`**:
   - Click hit-testing (`hitTestCanvasEntity`) selects vertices (`A`, `B`, `C`), center `O`, base chords (`AB`, `BC`, `CA`), base circumcircle (`base_circle`), floating Arc Pills (`arc:AB/BC/CA`), and School constructed points, segments, lines, and circles. Clicking empty canvas clears selection without mutating geometry.
   - Unified hover detection emits both `onHoverHighlight` and `onHoverSemanticId`.
   - Selection halos render exclusively within active semantic layer visibility guards.
2. **`TriangleStateTable.tsx`**:
   - Every geometric row (`vertex-*`, `arc-*`, `side-*`, `angle-*`, `radius-R`, `center-O`) carries `data-semantic-id`, emits `'triangle_table'` selection on click (without blocking `EditableAngleCell`'s `stopPropagation()` dialog trigger), and distinguishes exact selection vs related highlight.
3. **`ArcChordTable.tsx`**:
   - Both Chord/Arc rows (`side:*`) and Opposite Relation rows (`vertex:*`) emit `'arc_chord_table'` selection and synchronize with `selectedSemanticId`.
4. **`RelationMap.tsx`**:
   - Relation cards (`A/BC`, `B/CA`, `C/AB`) emit `'relation_map'` selection and synchronize highlight/selection rings with Canvas and tables.
5. **`GeometryConfigurationPanel.tsx` (GCM-01)**:
   - Synchronizes `expandedRecordId` automatically via `toConfigRecordId(selectedSemanticId, activePlane)`, emits selection/hover events (`'config_panel'`), highlights matching rows, and renders the entity's `SemanticId` badge inside the expanded record inspector.
6. **`SchoolObjectInventory.tsx` & `App.tsx`**:
   - `selectedSchoolEntityId` is derived directly from `interactionState.selection.selectedId` via `toGeometryEntityId`, keeping `SchoolContextPanel` synchronized with Canvas and Research panels.

---

## 6. Synchronized Entity Inspector (`src/components/EntityInspectorCard.tsx`)
- Displays entity title, `SemanticId` badge, optional PGS `portableId`, interaction badge (`SELECTED` / `HOVER` / `FOCUS`), and plane badge (`PLANE_1` / `PLANE_2` / `SHARED`).
- Renders three strictly separated mathematical cards produced by `projectSemanticEntity`:
  1. **Cartesian Projection**: `X`, `Y` in `мм` and `px`.
  2. **Polar Projection (from `O`)**: radial distance `r = |OP|`, extrinsic polar direction `θ` (`°` and `rad`), and cyclic parameter `u`.
  3. **Distinct Angular & Metric Measures** (never conflated): `triangleInteriorAngleDeg` (`∠ треуг.`), `oppositeArcDeg` (`Мера дуги`), `centralAngleDeg` (`∠ центр.`), `polarDirectionDeg`, and chord/arc lengths or radius `R`.

---

## 7. Semantic Layer Visibility & Phantom-State Prevention
- `isSemanticEntityVisibleOnCanvas` resolves the entity's `SemanticLayerGroupKey` (`BASIC_GEOMETRY`, `CONSTRUCTION_GEOMETRY`, `ANGULAR_ANALYTICS`, etc.) against `SemanticLayerVisibilityState`.
- Hiding a layer suppresses the canvas selection halo (no phantom overlay) while preserving `SelectionState` and `SemanticId`.
- `EntityInspectorCard` displays `#inspectorHiddenLayerBanner` (*«Скрыто на холсте»*) with an interactive **«Показать слой»** button (`#inspectorShowLayerBtn`) to restore visibility cleanly.

---

## 8. Plane 1 vs Plane 2 Identity Isolation
- Plane 1 and Plane 2 share local IDs (`A`, `B`, `C`, `O`, `chord_AB`, `base_circle`), but `SemanticId` scopes them strictly (`PLANE_1:vertex:A` vs `PLANE_2:vertex:A`).
- `toActiveHighlight`, `toGeometryEntityId`, and `toConfigRecordId` reject cross-plane IDs (returning `null`) unless `planeScope === 'SHARED'`.
- Switching the active plane preserves selection safely and displays `#inspectorWrongPlaneBanner` with a quick **«Перейти в PLANE_1/PLANE_2»** action when inspecting an object from the inactive plane.

---

## 9. Automated Verification Suite (`src/engines/viewport/tests/semanticIdentity.test.ts`)
Covers 10 comprehensive test groups:
1. `SemanticId` creation, parsing, validation, and invariance under pan/zoom/resize/rotation.
2. Canvas, `ActiveHighlight`, and School constructed entity ID bridges.
3. `TriangleStateTable` and `ArcChordTable` row semantic resolution and exact matchers.
4. `RelationMap` and `GeometryConfigurationPanel` (`toConfigRecordId`) bidirectional synchronization.
5. `projectSemanticEntity` completeness across all entity kinds (`vertex`, `angle`, `center`, `side`, `arc`, `radius`, `circle`, `point`, `segment`, `line`, `ratio`).
6. Strict separation & explicit transitions of `HoverState`, `SelectionState`, and `FocusState`.
7. Semantic layer hiding & re-showing preserves selection and accurately reports `hiddenByLayer`.
8. Consistency of Cartesian & Polar projections and strict non-conflation of polar, interior, central, and arc angles.
9. Zero mutation of `FullGeometryState`, `GeometryHistory`, `ClassicalEngine`, and `MatrixEngine`.
10. Strict Plane 1 vs Plane 2 identity isolation under cloned and diverged workspaces.

---

## 10. Verification Results
- `npm run test:identity`: **PASSED** (10/10 STG-5 semantic identity tests)
- `npm run test:kernel`: **PASSED** (74/74 kernel tests)
- `npm run test:env`: **PASSED** (18/18 environment contract tests)
- `npm run test:all`: **PASSED** (all repository test suites including `test:viewport`, `test:grid`, `test:layers`, `test:circular-grid`, `test:cp51`, and `test:identity`)
- `npm run lint` (`tsc --noEmit`): **PASSED**
- `npm run build` (`vite build`): **PASSED**

---

## 11. Scope Boundary & Status
- **STG-5 Complete**: Unified Semantic Identity and Synchronized Geometry Views are fully implemented and verified.
- **Stop Point**: Execution halted after STG-5 as required; CP-6 has not been started.
