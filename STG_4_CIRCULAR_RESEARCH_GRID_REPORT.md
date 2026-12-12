# STG-4 — Circular Research Grid / Geometry Stand: Implementation & Verification Report

## 1. Executive Summary
Stage STG-4 implements the **Circular Research Grid / Polar Measurement Layer** for the `ai-geometry-skill 2D` graphical geometry stand. Operating on top of the STG-1 Viewport (`ViewportTransform`), STG-2 Cartesian Grid, and STG-3 Semantic Layers (`ANGULAR_ANALYTICS`), STG-4 provides an independent polar and concentric research grid for analyzing circular geometries, angular measurements, and radial proportions without ever mutating `GeometryState`, classical/matrix calculation engines, or undo history.

## 2. Architectural Invariants & Compliance
- **Zero Kernel Mutation**: `src/kernel/`, `src/environment/`, `HeadlessGeometrySession`, and GIEM Level C remain 100% unmutated.
- **Single Viewport Truth**: The circular grid relies exclusively on `viewportModelToScreen` and `ViewportTransform`, ensuring exact geometric alignment under pan, zoom, rotation, and arbitrary container aspect ratios.
- **Epistemic Isolation**: The circular research grid is strictly a visual measurement layer. Hiding or configuring the circular grid never alters underlying geometric points, historical states, or classical/matrix solver outputs.

## 3. Core Engine Specification (`src/engines/viewport/circularGrid.ts`)
- **`CircularGridState`**: Manages `mode` (`'on'` | `'off'`), `showConcentric`, `showRays`, `concentricStepFraction` (default `0.25`), `radialAngleStepDeg` (default `30°`), and `angleUnit` (`'degrees'` | `'radians'`).
- **`computeCircularGridPlan`**: Pure deterministic function taking `ViewportTransform` and `CircularGridState`, returning concentric ring items (with screen radius and base circle marker `isMain`) and radial ray items (with inner/outer screen endpoints and angle label positions).
- **`formatCircularAngleLabel`**: Formats angle labels in degrees (`0°`, `90°`, `180°`, etc.) or precise mathematical radians/fractions (`0`, `π/6`, `π/4`, `π/3`, `π/2`, `π`, `3π/2`, etc.).

## 4. Viewport & Semantic Layer Integration
- **Semantic Layer Synchronization**: Tied directly to the `ANGULAR_ANALYTICS` semantic layer group (`effectiveLayerState.angularAnalytics`). When `angularAnalytics` is hidden, the circular grid is suppressed without altering its configuration.
- **Canvas Stage Render Pass**: Rendered cleanly in `CanvasStage.tsx` with smooth scaling, dashed sub-rings, main circle emphasis at radius $R$, radial rays, and legibility halos behind angle labels.

## 5. UI & Toolbar Controls
- **Dedicated Toolbar Widget (`#circularGridControls`)**:
  - Toggle button (`#circularGridToggleBtn`) for switching between `ON` and `OFF`.
  - Unit toggle button (`#circularGridUnitToggleBtn`) for instantly switching between degrees (`°`) and radians (`rad`).

## 6. Automated Verification Suite (`src/engines/viewport/tests/circularGrid.test.ts`)
1. **Sanitization**: Validates defaults, clamping of fraction steps (`[0.05, 2.0]`), angle step limits, and invalid inputs.
2. **Angle Formatting**: Verifies degree normalization (`[0, 360)`) and exact radian fraction mappings (`π/6`, `π/4`, `π/3`, `π/2`, `π`, etc.).
3. **Concentric Rings**: Tests step fraction calculations and identification of base circle $R$ (`isMain`).
4. **Radial Rays**: Confirms ray count, inner/outer endpoints, and label positioning.
5. **Viewport Transform Adherence**: Tests behavior under pan, zoom, and non-zero rotation (`π/4`).
6. **Epistemic Isolation**: Proves zero state mutation across `FullGeometryState`, `GeometryHistory`, `ClassicalEngine`, and `MatrixEngine`.

## 7. Test Results
- `npm run test:circular-grid`: **PASSED** (6/6 test suites)
- `npm run test:grid`: **PASSED** (9/9 test suites)
- `npm run test:layers`: **PASSED** (4/4 test suites)
- `npm run test:viewport`: **PASSED**
- `npm run lint`: **PASSED** (TypeScript type check clean)
- `npm run build`: **PASSED** (Vite production build successful)

## 8. Limitations & Edge Cases
- **Resolution Capping**: At extreme zoom-out levels, dense concentric rings automatically thin out to prevent solid fill rendering artifacts.
- **Branch Cuts**: Angular wraps at $360^\circ$ maintain clean branch cuts consistent with `CANONICAL_GEOMETRY_COORDINATES_AND_INVARIANTS.md`.

## 9. Next Steps & Authorization Request
- **STG-4 Complete**: All technical specifications, rendering integration, UI controls, and automated tests for the Circular Research Grid are fully implemented and verified.
- **Ready for STG-5**: Awaiting formal user authorization to proceed to STG-5.
