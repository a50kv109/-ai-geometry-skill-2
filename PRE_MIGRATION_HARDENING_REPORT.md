# PRE-MIGRATION HARDENING REPORT
## Geometry Stand / Close Integration Gaps (`ai-geometry-skill` ↔ `geometry-reasoning-stand`)

**Дата:** 2026-12-12  
**Режим:** Pre-Migration Hardening (без создания GitHub-репозиториев, без `git push`, без переноса/удаления существующих исходных файлов, без старта `CP-6`).  
**Идентификация:** Отображаемое имя стенда — **Circle Triangle Stand**; целевой репозиторий — **`geometry-reasoning-stand`** (без третьего репозитория).

---

## 1. Закрытие подтверждённых P0/P1 дефектов интеграции (`Stage 1`)

Все 5 подтверждённых P0/P1 дефектов `POST-STG5` закрыты с сохранением чистоты ядра и добавлением регрессионных тестов:

| ID | Приоритет | Файлы изменения | Что исправлено | Проверка |
|---|---|---|---|---|
| `DEF-01` | **P0** | `src/engines/viewport/circularGrid.ts:161`, `src/engines/viewport/tests/circularGrid.test.ts` | Устранён двойной поворот радиальных лучей (`baseAngleRad = (deg * Math.PI) / 180` для `modelOuter`, так что `viewportModelToScreen` применяет `transform.rotationRad` ровно один раз — синхронно с `labelPos`). | `npm run test:circular-grid` (`T5.4`, `T5.5` — PASS, угловое расхождение = `0`, длина луча = `renderRadius`). |
| `DEF-02` | **P0** | `src/components/CanvasStage.tsx:495, 685` | Отрисовка декартовой сетки и осей теперь строго проверяет `effectiveLayerState.coordinateSystem && gridPlan.visible`. Дополнительно шкала вращения привязана к `effectiveLayerState.basicGeometry`, а транспортир — к `effectiveLayerState.angularAnalytics && showProtractor`. | `npm run lint:stand`, `npm run build`, `npm run test:layers` — PASS. |
| `DEF-03` | **P1** | `src/engines/viewport/semanticIdentity.ts:1150-1171`, `src/components/CanvasStage.tsx` | Вынесена чистая функция `computeSortedArcMidpointsU(sortedVertices)`, вычисляющая `midU` для Floating Arc Pills строго вдоль циклически отсортированных малых дуг `geo.sorted`. | `npm run test:identity` (`T11.1–T11.6`, включая перестановку `{ A: 0.6, B: 0.1, C: 0.8 }` -> `AB=0.35`, `CA=0.70`, `BC=0.95` — PASS). |
| `DEF-04a` | **P1** | `src/App.tsx:256-264`, `src/components/TriangleStateTable.tsx`, `src/components/ArcChordTable.tsx`, `src/components/RelationMap.tsx`, `src/components/InteractiveTextbook.tsx` | `handleHoverHighlight(hl, source = 'canvas')` больше не затирает источник; таблицы, карта взаимосвязей и учебник передают точный `ViewSource` (`'triangle_table'`, `'arc_chord_table'`, `'relation_map'`, `'textbook'`). | `npm run test:identity` (`T11.7–T11.8` — PASS). |
| `DEF-04c` | **P1** | `src/components/CanvasStage.tsx` | `renderGeometryState(ctx, geomState, alpha, planeId)` теперь разрешает `toActiveHighlight(selectedSemanticId, planeId)` для каждой плоскости отдельно и рендерит ореол выделения неактивной плоскости в режиме Overlay (`PLANE_1` и `PLANE_2`). | `npm run test:identity` (`T11.9–T11.11` — PASS). |

**Граница P2 (осознанно не изменялась):**
- `DEF-05` (Redo stack / `future` в `geometryHistory.ts`) и `DEF-04b` (расширение клик-селекции в `InteractiveTextbook` / `ResearchObservationPanel` / `PgsPassportView`) оставлены в категории P2 в соответствии с директивой hardening-фазы.

---

## 2. Развязка двух точек сцепления `Stand → src/kernel/` (`Stage 2`)

1. **`ResearchObservationPanel.tsx` полностью отвязан от `src/kernel/` и Node `fs`:**
   - В `src/contracts/researchPort.ts` определены платформо-независимые контракты `SharedResearchFindingRecord`, `SharedResearchAttentionItem`, `SharedResearchFindingPort`, `SharedACPSignal`, `SharedACPPolicyInput`, `ACP_CONTRACT_STATUS`.
   - В `src/components/research/researchFindingBrowserAdapter.ts` реализованы браузерный/in-memory адаптер `BrowserResearchFindingPort` (безопасный `localStorage` fallback при наличии `window`, `0` зависимостей от `fs` и `src/kernel/`) и локальный вычислитель `evaluateUiAcpSignal`.
   - `src/components/research/ResearchObservationPanel.tsx` переключён на `ai-geometry-skill/contracts` и `./researchFindingBrowserAdapter` (с опциональным prop `findingPort?: SharedResearchFindingPort`).
   - Из `vite.config.ts` удалён regex-алиас `/^.*researchFindingPersistence(\.ts)?$/`. Существующий `src/kernel/research/researchFindingPersistence.browser.ts` не удалялся (сохранена совместимость со сценарием 13 в `testCp51Regression.ts`).
2. **`src/types.ts` очищен от неиспользуемого реэкспорта из `src/kernel/types.ts`:**
   - Удалены строки 173–178 (`MinorCentralAngle`, `OrientedCentralAngle`, `ReflexArc`, `RadialDistance`).
3. **Чистота ES2022 без DOM в `src/kernel/research/`:**
   - В `src/kernel/research/researchFindingPersistence.ts` и `src/kernel/research/researchFindingStore.ts` проверки `typeof window` заменены на `typeof (globalThis as { window?: unknown }).window` для компиляции Skill без `lib: ["DOM"]`.

---

## 3. Статус браузерного E2E (`Stage 4`)

- В текущем контейнере проверена доступность браузерных бинарников (`which chromium chromium-browser google-chrome firefox playwright` — отсутствуют).
- **Итог Stage 4:** Интерактивный браузерный E2E-прогон (`<canvas>` drag/pinch/wheel-zoom и визуальный DOM-layout) **не выполнялся** из-за отсутствия headless-браузера в контейнере и остаётся обязательным перед публичным релизом `geometry-reasoning-stand` v1.0.

---

## 4. Статус готовности к следующему шагу

- Все изменения локализованы, `src/kernel/canonicalPaths.ts`, `navigator.ts`, `consistencyEngine.ts`, `CP-4`, `CP-5.1`, `S1–S4` и `GIEM Level C` не нарушены.
- Работа остановлена в ожидании явного разрешения на выполнение миграции репозиториев.
