# POST-STG-5 — REGRESSION MATRIX
## Geometry Stand (`ai-geometry-skill 2D`)

Матрица отражает фактическое состояние после завершения этапов `STG-1` – `STG-5` по итогам автоматических прогонов (`2026-12-12`) и интеграционного аудита кода.

**Обозначения статусов:**
- `PASS` — подтверждено автоматическими тестами и/или детерминированным прогоном.
- `PARTIAL` — базовая часть работает, но зафиксирован интеграционный разрыв/ограничение.
- `DEFECT` — подтверждён воспроизводимый дефект реализации.
- `UNVERIFIED` — не может быть проверено в контейнере из-за отсутствия headless-браузера / DOM-раннера.

---

| ID | Область / Этап | Проверяемый сценарий или инвариант | Источник проверки | Результат | Примечания / Связанный дефект |
|---|---|---|---|---|---|
| `RM-01` | **Kernel** | Детерминированность выводов, маршруты графа, trust boundaries | `npm run test:kernel` | **PASS** | 74/74 тестов, exit 0 |
| `RM-02` | **Environment** | Контракты `HeadlessGeometrySession`, изоляция гипотез, наблюдение | `npm run test:env` | **PASS** | 18/18 тестов, exit 0 |
| `RM-03` | **Build & Types** | TypeScript strict check & Vite production bundle без `node:fs` | `npm run lint`, `npm run build` | **PASS** | 0 ошибок TS; `dist/assets/index-D81YKnqC.js` (1,547.91 kB), `node:fs`/`readFileSync` = false |
| `RM-04` | **CP-5.1 Regression** | Допуски окружностей, вырожденные треугольники, микро/макро масштабы, sync `R`, bundle hygiene | `npm run test:cp51` | **PASS** | 13/13 сценариев, exit 0 |
| `RM-05` | **PGS & Plane 2** | Импорт/экспорт PGS-2D, deep clone Plane 1→2, изоляция мутаций, `FIXED` guard, Overlay Lens | `npm run test:pgs`, `test:session`, `test:overlay` | **PASS** | 7/7 + 14/14 + 9/9 + A–M tests, exit 0 |
| `RM-06` | **STG-1 Viewport** | `modelToScreen` ↔ `screenToModel` (`< 1e-9`), изотропность на прямоугольниках, zoom-at-cursor, pan, AutoFit, clip lines | `npm run test:viewport`, `npx tsx` | **PASS** | 9/9 тестов + кросс-этапный прогон (`920×540`, rot `30°`, zoom `1.6×`) |
| `RM-07` | **STG-2 Cartesian Grid** | Шаги `1/2/5×10^k` (`32–80 px`), `AUTO`/`MANUAL`/`OFF`, привязка к `ViewportTransform`, off-screen axes, плотность | `npm run test:grid`, `npx tsx` | **PASS** | 9/9 тестов + кросс-этапный прогон |
| `RM-08` | **STG-3 Layers Engine** | Пресеты `BASIC`/`CONSTRUCTION`/`ANALYSIS`/`FULL`, переключение в `CUSTOM`, санитизация | `npm run test:layers` | **PASS** | 4/4 тестов, exit 0 |
| `RM-09` | **STG-3 ↔ STG-2 Integration** | Скрытие декартовой сетки и осей при отключении слоя `COORDINATE_SYSTEM` на `CanvasStage` | Аудит `src/components/CanvasStage.tsx:496` | **DEFECT** | **`DEF-02`**: `CanvasStage.tsx:496` проверяет `gridPlan.visible`, но не проверяет `effectiveLayerState.coordinateSystem` |
| `RM-10` | **STG-4 Circular Grid Engine** | Концентрические кольца (`isMain` на `R`), градусы и π-радианы, санитизация | `npm run test:circular-grid` | **PASS** | 6/6 тестов (`circularGrid.test.ts`), exit 0 |
| `RM-11` | **STG-4 ↔ STG-1 Rotation** | Совпадение угла лучей `radialRays[i].p2` и их подписей `labelPos` при `rotationDeg != 0` | Аудит `circularGrid.ts:161-177` + `npx tsx` | **DEFECT** | **`DEF-01`**: двойной поворот `p2` (`60°` вместо `30°` при `rotationDeg = 30°`) |
| `RM-12` | **STG-5 SemanticId Core** | Детерминизм ID, мосты Highlight/Geometry/GCM-01, `Hover`/`Selection`/`Focus` | `npm run test:identity`, `npx tsx` | **PASS** | 10/10 тестов + проверка 6/6 сущностей в `buildConfigurationView` |
| `RM-13` | **STG-5 Projections** | Согласованность `X/Y`, `r`, `θ`, `u` и строгое несмешивание полярного/вписанного/центрального углов и меры дуги | `npm run test:identity`, `npx tsx` | **PASS** | Проверено для вершин, сторон, дуг, углов, центра и построений |
| `RM-14` | **STG-5 Layer Hide/Restore** | Сохранение `SelectionState` при скрытии слоя, `#inspectorHiddenLayerBanner`, восстановление слоя | `npm run test:identity`, аудит `EntityInspectorCard.tsx` | **PASS** | `hiddenByLayer=true` → восстановление `visibleOnCanvas=true` |
| `RM-15` | **STG-5 Canvas Arc Pills** | Позиционирование Floating Arc Pills на дугах при произвольном циклическом порядке `A, B, C` | Аудит `CanvasStage.tsx:2640-2648` + `npx tsx` | **DEFECT** | **`DEF-03`**: при `A=0.6, B=0.1, C=0.8` pill дуги `AB` вычисляется в `0.85` вместо `0.35` |
| `RM-16` | **STG-5 Multi-View Sync** | Синхронизация Canvas ↔ Таблицы ↔ RelationMap ↔ GCM-01 ↔ School Inventory ↔ Inspector | Аудит UI + `App.tsx:256-264` | **PARTIAL** | Основные панели синхронизированы; `DEF-04`: hover в таблицах маркируется `'canvas'`, `InteractiveTextbook`/`ResearchObservationPanel`/`PgsPassportView` не синхронизированы по клику |
| `RM-17` | **Plane 1/2 & Overlay Sync** | Изоляция `PLANE_1:*` vs `PLANE_2:*`, `#inspectorWrongPlaneBanner`, Overlay-подсветка | `npm run test:identity`, аудит `CanvasStage.tsx` | **PARTIAL** | Логическая изоляция `PASS`; при `overlayEnabled=true` неактивная плоскость не рисует selection halo (`DEF-04c`) |
| `RM-18` | **History (Undo / Redo)** | Раздельный Undo для Plane 1 и Plane 2; наличие Redo | `test:cp51`, аудит `geometryHistory.ts` | **PARTIAL** | Undo на каждую плоскость работает; Redo (`future`) отсутствует (`DEF-05`) |
| `RM-19` | **Full Suite (`test:all`)** | Выполнение всех скриптов регрессии репозитория | `npm run test:all` | **PASS** | **38/38** скриптов завершены с кодом `0` |
| `RM-20` | **Live Browser / Canvas / DOM** | Реальный `<canvas>` рендер, drag, wheel zoom, pinch touch, `ResizeObserver`, клики DOM | Проверка среды контейнера | **UNVERIFIED** | В контейнере отсутствуют Chromium/Playwright/Puppeteer/jsdom |
