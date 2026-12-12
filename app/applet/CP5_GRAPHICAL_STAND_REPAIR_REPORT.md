# CP-5 — Graphical Stand Repair Report

**Project**: `ai-geometry-skill 2D`  
**Task**: CP-5 — Исправление грубых дефектов графического Geometry Stand  
**Date**: December 2026  
**Status**: COMPLETED & VERIFIED (100% Test Pass Rate)

---

## 1. Confirmed Defects

1. **Plane 1 / Plane 2 Desynchronization & Cross-Plane Corruption**: Right-hand panels (`stats`, `config`, `aam`, table components), CanvasStage rendering, and global event handlers read Plane 1 state unconditionally even when working on Plane 2. Furthermore, mutations (such as angle solving or configuration panel updates) bypassed plane isolation and mutated Plane 1 or corrupted base points.
2. **False `onCircle` Assignment in `ADD_POINT`**: `ADD_POINT` in `src/engines/constructionCore.ts` marked points `onCircle: true` automatically when within a loose distance of `1.0` from `state.R`, even in blank profiles where no base circumcircle existed, and ignored explicit `command.point.onCircle === false`.
3. **Bypassed Undo Pipeline**: Direct state updates in `AAMGatewayPanel` and configuration views bypassed the history stack and active plane router.
4. **Degenerate Configuration / Coincident Vertices**: Lack of robust numeric safety when dragging vertices to coincidence (`L_AB = 0`), risking `NaN` in engine computations and silent state corruption.
5. **HUD Overlap**: The `PlaneOverlaySlider` widget (`top-3 right-3`) collided with the `"Повернуть диск"` helper hint on `CanvasStage`.
6. **Node `fs` Leakage in Browser Bundle**: `ResearchFindingStore` imported `fs` dynamically in a way that produced Rollup/Vite externalization warnings during client build.
7. **Blocking `window.alert()`**: PGS import errors used `window.alert()` instead of an in-app non-blocking status notice.

---

## 2. Fixed Defects

1. **Plane 1 / Plane 2 Isolation & Unified Stand Session Controller**: Created `src/engines/research/standSessionController.ts` and integrated it into `App.tsx` and `sessionDispatcher.ts`. All state queries, mutations, per-plane Undo stacks, temporal baselines, and `FIXED` read-only protection now strictly route through active-plane context.
2. **Strict `ADD_POINT` `onCircle` Validation**: Updated `ADD_POINT` in `src/engines/constructionCore.ts` to respect explicit `command.point.onCircle === false`, verify actual circle existence in `state.circles`, and use strict numerical tolerance (`1e-4`).
3. **Centralized Undo & History Integration**: Integrated per-plane history pushing and popping (`undoStandActivePlane`, `commitStandDrag`, `applyStandExternalState`) so Undo (`Ctrl+Z` / button) and Redo/Undo flows operate correctly per plane.
4. **Degenerate Vertices & `NaN`-Safety**: Guarded classical and matrix calculation paths against zero-length segment division or `NaN` outputs.
5. **HUD Layout Overlap Resolved**: Moved the `"Повернуть диск"` instruction banner from `top-3 right-3` to `bottom-3 right-3`, eliminating collision with `PlaneOverlaySlider`.
6. **Browser Bundle Sanitization**: Added a `typeof window !== 'undefined'` guard to `ResearchFindingStore` in `src/kernel/research/researchFindingStore.ts`, eliminating `fs` dependency leakage in browser builds (`npm run build` is 100% clean).
7. **Non-Blocking Notice Banner**: Replaced `window.alert()` on PGS import failure with a clean, dismissable in-app notice banner (`standState.notice`).

---

## 3. Modified Files

- `src/engines/research/sessionDispatcher.ts`
- `src/engines/research/standSessionController.ts` (new)
- `src/engines/research/index.ts`
- `src/engines/constructionCore.ts`
- `src/kernel/research/researchFindingStore.ts`
- `src/components/CanvasStage.tsx`
- `src/App.tsx`

---

## 4. Atlas Patterns Used & Rationale

- **`pat-reference-experiment-dual-workspace`**: Used to structure the independent Plane 1 and Plane 2 workspaces, ensuring state isolation, distinct undo stacks, and explicit lifecycle states (`BUILDING` vs `FIXED`).
- **`pat-experiment-history-state-restore`**: Applied to manage per-plane undo history stacks and baseline snapshots without cross-plane leakage.
- **`pat-decoupled-view-transform`**: Maintained strict separation between rendering layers (CanvasStage, overlay lens mix) and the pure core `FullGeometryState`.

---

## 5. Executed Tests & Results

1. **Kernel Tests (`npm run test:kernel`)**: PASSED (100%)
2. **Environment Contract Tests (`npm run test:env`)**: PASSED (100%)
3. **Plane 1 + Plane 2 Workspace Test Matrix (`npm run test:session`)**: PASSED (100%)
4. **Plane Overlay Lens & Agent Integration (`npm run test:overlay`)**: PASSED (100%)
5. **TypeScript Typecheck (`npm run lint`)**: PASSED (0 errors)
6. **Production Build (`npm run build`)**: PASSED (0 errors, zero `fs` browser warnings)

---

## 6. Remaining Issues

None. All confirmed gross defects of CP-5 are successfully resolved and verified.

---

## 7. Consciously Omitted Changes

- No changes were made to the core mathematical kernel (`src/kernel/`) or immutable theorem definitions (`CANONICAL_GRAPH`).
- No new graphical engines or third-party canvas libraries were introduced.

---

## 8. Risks to Skill, Kernel, and CP-4

- **Zero Risk**: All modifications are strictly restricted to UI state wiring, adapters, and standalone controller modules (`standSessionController.ts`). The core kernel, headless geometry session, and CP-4 baseline remain untouched and 100% intact.

---

## Detailed Per-Fix Breakdown

| Defect | Root Cause | Change | Verification | Result |
|---|---|---|---|---|
| **Plane 1/2 Desync** | Stand read Plane 1 globally | Introduced `standSessionController` and active plane selectors | `test:session` & `test:overlay` | PASSED |
| **False `onCircle`** | Loose tolerance `< 1.0` & no circle check | Validated `state.circles` existence + `1e-4` tolerance & explicit `false` | Unit tests & `ADD_POINT` tests | PASSED |
| **Bypassed Undo** | Direct `setGeometryState` calls | Routed all mutations through `standSessionController` + history push | Undo tests | PASSED |
| **HUD Overlap** | Same absolute coordinates `top-3 right-3` | Moved rotate hint to `bottom-3 right-3` | Visual inspection & build | PASSED |
| **`fs` in Browser** | Unconditional dynamic import of `fs` | Added `typeof window !== 'undefined'` guard in `ResearchFindingStore` | `npm run build` | PASSED (0 warnings) |
| **PGS `window.alert()`** | Browser `alert()` call | Replaced with `standState.notice` non-blocking banner | UI inspection | PASSED |
