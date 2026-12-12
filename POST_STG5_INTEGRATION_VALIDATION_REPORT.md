# POST-STG-5 — INTEGRATION VALIDATION REPORT
## Geometry Stand (`ai-geometry-skill 2D`) / Full Architecture Verification (STG-1 – STG-5)

**Дата валидации:** 2026-12-12  
**Режим проверки:** Non-invasive architectural & integration audit (без добавления новых функций, без старта `CP-6`, без модификации `src/kernel/`, `CP-4`, `CP-5.1`, `S1–S4`, `GIEM Level C` и исходного кода).  
**Общий вердикт:** **CONDITIONAL PASS (PASS WITH OPEN DEFECTS)** — все 38 автоматических тест-скриптов (`npm run test:all`), `tsc --noEmit` (`npm run lint`), production-сборка (`npm run build`) и интегрированный кросс-этапный прогон `STG-1..STG-5` пройдены без мутаций ядра и математической модели; при этом аудит кода и кросс-этапная проверка выявили **5 подтверждённых дефектов / интеграционных разрывов (`DEF-01`..`DEF-05`)**, **3 второстепенных наблюдения (`OBS-01`..`OBS-03`)** и **отсутствие headless-браузера в контейнере**, оставляющее живой DOM/Canvas-рендер в статусе **UNVERIFIED IN CONTAINER**.

---

## 1. Проверка отчётности STG-5 и анализ расхождения чек-листа

### 1.1 Причина расхождения между статусом шага и итоговым отчётом
В ходе предыдущего прерванного хода STG-5 произошёл рассинхрон UI-чек-листа прогресса: пункт *«Синхронизация Canvas, таблиц, RelationMap и инспектора»* остался в статусе «Не начато», тогда как финальный отчёт `STG_5_SYNCHRONIZED_GEOMETRY_VIEWS_REPORT.md` объявил синхронизацию завершённой.

Фактический аудит исходного кода подтверждает, что **синхронизация ключевых представлений действительно реализована в коде**, а ошибка чек-листа была артефактом UI-статусов после прерывания. Тем не менее итоговый отчёт STG-5 формулирует синхронизацию шире, чем она покрыта для второстепенных панелей.

### 1.2 Матрица фактической синхронизации компонентов

| Компонент | Файл | `SemanticId` Click Select | Hover Sync | Реакция на `selectedSemanticId` | Статус |
|---|---|---|---|---|---|
| `CanvasStage` | `src/components/CanvasStage.tsx` | Да (`hitTestCanvasEntity`, Arc Pills, `schoolPoint`) | Да (`onHoverHighlight` + `onHoverSemanticId` с `'canvas'`) | Подсветка вершин, сторон, центра `O`, `base_circle`, школьных объектов и Arc Pills | **SYNCED** (с `DEF-03`, `DEF-04c`) |
| `TriangleStateTable` | `src/components/TriangleStateTable.tsx` | Да (`onSelectEntity(..., 'triangle_table')`, `data-semantic-id`) | Частично (`onHoverHighlight` -> `sourceView: 'canvas'`, см. `DEF-04a`) | Выделение точной строки vs связанной подсветки | **SYNCED** (с `DEF-04a`, `OBS-01`) |
| `ArcChordTable` | `src/components/ArcChordTable.tsx` | Да (`onSelectEntity(..., 'arc_chord_table')`, `data-semantic-id`) | Частично (`onHoverHighlight` -> `sourceView: 'canvas'`) | Выделение строк хорд/дуг (`side:*`) и противоположных углов (`vertex:*`) | **SYNCED** (с `DEF-04a`) |
| `RelationMap` | `src/components/RelationMap.tsx` | Да (`onSelectEntity(..., 'relation_map')`, `data-semantic-id`) | Частично (`onHoverHighlight` -> `sourceView: 'canvas'`) | Карточки `A/BC`, `B/CA`, `C/AB` | **SYNCED** (с `DEF-04a`) |
| `GeometryConfigurationPanel` (GCM-01) | `src/components/configuration/GeometryConfigurationPanel.tsx` | Да (`onSelectEntity(..., 'config_panel')`, `data-semantic-id`) | Да (`onHoverEntity` -> `'config_panel'`) | Автораскрытие `expandedRecordId` через `toConfigRecordId` + бейдж `SemanticId` | **SYNCED** |
| `SchoolObjectInventory` / `SchoolContextPanel` | `src/components/school/SchoolObjectInventory.tsx`, `src/App.tsx` | Да (`handleSelectSchoolEntityId` -> `'school_inventory'`) | Нет | Синхронизация через `toGeometryEntityId` | **SYNCED (Click only)** |
| `EntityInspectorCard` | `src/components/EntityInspectorCard.tsx` | Очистка (`#inspectorClearBtn`), «Показать слой», «Перейти в PLANE» | Показывает `HOVER` / `SELECTED` / `FOCUS` | Проекция через `projectSemanticEntity` во вкладках `school`, `config`, `stats` | **SYNCED** |
| `InteractiveTextbook` | `src/components/InteractiveTextbook.tsx` | **Нет** (`onClick` для `pi`/`radian` вызывает только `onHoverHighlight`) | Legacy `activeHighlight` (`sourceView: 'canvas'`) | Не читает `selectedSemanticId`; вкладка `learning` не рендерит `EntityInspectorCard` | **PARTIAL / HOVER-ONLY** (`DEF-04b`) |
| `ResearchObservationPanel` | `src/components/research/ResearchObservationPanel.tsx` | Нет | Нет | Не привязан к `SemanticId` | **NOT SYNCED** (`DEF-04b`) |
| `PgsPassportView` / `AAMGatewayPanel` | `src/components/configuration/PgsPassportView.tsx`, `src/components/AAMGatewayPanel.tsx` | Нет | Нет | Не привязаны к `SemanticId` | **NOT SYNCED** (`DEF-04b`) |

> **Замечание к `STG_5_SYNCHRONIZED_GEOMETRY_VIEWS_REPORT.md`:** Отчёт STG-5 упоминает `InteractiveTextbook` в контексте моста `ActiveHighlight`, однако фактически `InteractiveTextbook` не участвует в `SelectionState`, не рендерит `EntityInspectorCard` во вкладке обучения (`src/App.tsx:1120-1139`), а hover из таблиц и `RelationMap` маркируется как `'canvas'` (`src/App.tsx:256-264`).

---

## 2. Сквозная проверка `SemanticId` (`STG-5`)

### 2.1 Модель идентичности и маппинг сущностей
Проверено в `src/engines/viewport/semanticIdentity.ts` и подтверждено исполнением кросс-этапного сценария:
- Формат `SemanticId = "${planeScope}:${kind}:${localKey}"` детерминирован и полностью независим от viewport (`zoom`, `panX`, `panY`, `rotationDeg`, `dimensions`).
- Для текущей конфигурации Plane 1 через `buildConfigurationView` (GCM-01) проверено точное совпадение `toConfigRecordId` со всеми 6 базовыми типами сущностей:
  - `PLANE_1:vertex:A` → `'A'`
  - `PLANE_1:center:O` → `'O'`
  - `PLANE_1:side:AB` → `'chord_AB'`
  - `PLANE_1:arc:AB` → `'rel_chord_arc_chord_AB'`
  - `PLANE_1:angle:A` → `'rel_angle_arc_BC'` (совпадает с `rel_angle_${rel.arcId}` в `src/engines/research/derivedRelations.ts:118` и `src/engines/configuration/configurationProjector.ts:304`)
  - `PLANE_1:circle:base_circle` → `'base_circle'`
- Примечание по `toGeometryEntityId('PLANE_1:arc:AB', 'PLANE_1')`: возвращает `'chord_AB'` (`semanticIdentity.ts:392-393`), так как в `SchoolObjectInventory` и `SchoolContextPanel` нет самостоятельных объектов дуг — выбор дуги синхронизирует связанную базовую хорду.

### 2.2 Разделение `HoverState`, `SelectionState` и `FocusState`
- Реализована строгая изоляция трёх состояний в `SemanticInteractionState`:
  - `setHoverEntity` обновляет `hover` (`hoveredId`, `sourceView`) без перезаписи `selection.selectedId`.
  - `selectSemanticEntity` фиксирует `selection` (`selectedId`, `sourceView`) и опционально синхронизирует `focus`; при `source === 'canvas'` toggle отключён (повторный клик не сбрасывает выделение случайно), при клике по пустому холсту (`moveDist < 5px`, `CanvasStage.tsx:2065-2068`) выбор очищается.
  - `getEffectiveInspectionId` отдаёт приоритет `selection.selectedId`, а при отсутствии выделения отображает `hover.hoveredId` или `focus.focusedId`.

### 2.3 Скрытие и восстановление семантического слоя выбранного объекта
- `isSemanticEntityVisibleOnCanvas` (`semanticIdentity.ts:502-551`) корректно сопоставляет `SemanticEntityKind` и группы STG-3 (`BASIC_GEOMETRY`, `CONSTRUCTION_GEOMETRY`, `ANGULAR_ANALYTICS`, `COORDINATE_SYSTEM`, `ANNOTATIONS`).
- При выключении `BASIC_GEOMETRY` (`PLANE_1:vertex:A` выбрана):
  - `SelectionState` и `SemanticId` сохраняются;
  - `CanvasStage.tsx` не рисует фантомное выделение скрытой вершины;
  - `EntityInspectorCard.tsx:143-166` отображает баннер `#inspectorHiddenLayerBanner` (*«Скрыто на холсте»*) с кнопкой `#inspectorShowLayerBtn` (*«Показать слой»*), вызывающей `handleEnableSemanticLayer` (`src/App.tsx:289-301`).
- Ограничение: при выключении `ANGULAR_ANALYTICS` скрываются Arc Pills и штрихи дуг, однако выбранная в таблице `PLANE_1:arc:AB` продолжает инспектироваться с корректным `hiddenByLayer = true`.

---

## 3. Проверка Plane 1 & Plane 2 и истории (`CP-4` + `STG-5`)

### 3.1 Изоляция плоскостей и клонирование
Проверено в `src/engines/research/standSessionController.ts`, `planeClone.ts`, `pgsPlane2Adapter.ts`, `semanticIdentity.ts`:
- `cloneStandPlane1ToPlane2` выполняет глубокое клонирование `FullGeometryState`, переключает `activePlane = 'PLANE_2'` и инициализирует отдельную историю `plane2History` и базовый снимок `plane2Baseline`.
- Модификации на `PLANE_2` (`syncStandPointsU`) оставляют `researchSession.plane1` и `plane1History` полностью неизменными; обратное также верно.
- `SemanticId` строго разграничивает одинаковые локальные ключи разных плоскостей (`PLANE_1:vertex:A` ≠ `PLANE_2:vertex:A`): `toActiveHighlight`, `toGeometryEntityId`, `toConfigRecordId` отклоняют чужую плоскость (возвращают `null`), если `planeScope !== 'SHARED'`.

### 3.2 `FIXED`-режим и Overlay Lens
- В `plane2Lifecycle === 'FIXED'` контроллер `standSessionController.ts` блокирует команды мутации `PLANE_2`, генерирует `notice` предупреждения и сохраняет `PLANE_2` в состоянии read-only, не блокируя редактирование `PLANE_1`.
- Режим `Overlay` (`PlaneOverlaySlider`) меняет только `researchSession.overlay` (`enabled`, `mix`), не мутируя `FullGeometryState`, `activePlane` или PGS-паспорт.
- **Выявленный нюанс (`DEF-04c`)**: когда `overlayEnabled === true`, функция `isSemanticEntityVisibleOnCanvas` (`semanticIdentity.ts:520-523`) устанавливает `wrongPlane = false`, поэтому `EntityInspectorCard` не показывает `#inspectorWrongPlaneBanner`; при этом `CanvasStage.tsx:438-440` фильтрует `selectedInPlane` по `activePlane`, а `renderGeometryState` (`CanvasStage.tsx:627-682`) не рисует ореол выделения для объектов наложенной неактивной плоскости.

### 3.3 Undo и отсутствие Redo (`DEF-05`)
- `plane1History` и `plane2History` изолированы; `undoStandActivePlane` откатывает только активную плоскость и заблокирован в режиме `FIXED` на `PLANE_2`.
- **Подтверждённый пробел (`DEF-05`)**: в `src/engines/geometryHistory.ts`, `standSessionController.ts` и `App.tsx` реализован **только стек `past` (Undo)**. Механизма **Redo (`future` stack)** нет, хотя в заголовке `Scenario 11` файла `src/engines/tests/testCp51Regression.ts` упоминается `«Undo / Redo»` (фактический код теста проверяет только Undo).

---

## 4. Согласованность декартовых и полярных проекций (`STG-1` + `STG-2` + `STG-4` + `STG-5`)

### 4.1 Единый источник координат (`ViewportTransform`)
- `CanvasStage.tsx:418-420` создаёт единый `transform = createViewportTransform(dimensions, safePropR, rotationRad, effectiveViewport)` и передаёт его в `computeCartesianGridPlan`, `computeCircularGridPlan`, рендер треугольника, окружностей, школьных построений и Floating Arc Pills.
- Изотропный масштаб гарантирован на прямоугольных канвасах (`min(w, h)`). Обратимость `viewportModelToScreen` ↔ `viewportScreenToModel` проверена с точностью `< 1e-9` при одновременном Pan, Zoom, повороте на `30°` и прямоугольном размере `920×540`.

### 4.2 Независимость математических проекций и несмешивание углов
Проверено в `projectSemanticEntity` (`semanticIdentity.ts:620-850`) и `EntityInspectorCard.tsx:192-285`:
- Декартова проекция: `X`, `Y` (в мм и px модели) напрямую из `FullGeometryState` относительно центра `O(0, 0)`.
- Полярная проекция: `r = |OP|`, внешнее направление `θ = atan2(y, x)` ∈ `[0°, 360°)` (`[0, 2π)` рад) и циклический параметр `u ∈ [0, 1)`.
- Разделение угловых мер для вершины `A` (подтверждено числовым прогоном):
  - `polarDirectionDeg` (внешний координатный угол от оси `+X`);
  - `triangleInteriorAngleDeg` (вписанный внутренний угол `∠A` треугольника `ABC`);
  - `oppositeArcDeg` (градусная мера противоположной дуги `BC`, `= 2 × ∠A`);
  - значения не смешиваются ни в модели данных, ни в карточке инспектора.
- Наблюдение для `TriangleStateTable.tsx` (`OBS-01`): в строках `vertex-A/B/C` (`TriangleStateTable.tsx:597, 613, 629`) в компонент `EditableAngleCell` передаётся `vA.angleDeg` (полярный угол позиции `u * 360`), хотя tooltip и диалог редактируют внутренние углы треугольника (`∠A, ∠B, ∠C`, которые корректно передаются в строках `angle-A/B/C` на строках `745–795`).

### 4.3 Подтверждённые дефекты проекций и слоёв (`DEF-01`, `DEF-02`, `DEF-03`)
1. **`DEF-01` — Двойной поворот радиальных лучей в `CircularGrid` (`src/engines/viewport/circularGrid.ts:161-177`):**
   - Строка `161` добавляет `transform.rotationRad` при вычислении `modelOuter`, а строка `169` передаёт `modelOuter` в `viewportModelToScreen(modelOuter, transform)`, который поворачивает точку **второй раз** (`2 × rotationRad`), тогда как `labelPos` (`строки 173–176`) поворачивается на `1 × rotationRad`.
   - Воспроизведено числовым тестом при `rotationDeg = 30°`: для луча `0°` угол конца луча `p2AngleDeg = 60.00°`, тогда как угол его подписи `lblAngleDeg = 30.00°`. (Существующий тест 5 в `circularGrid.test.ts` проверял лишь непустое смещение, не сравнивая углы `p2` и `labelPos`.)
2. **`DEF-02` — Переключатель слоя `COORDINATE_SYSTEM` (`STG-3`) не скрывает декартову сетку `STG-2` (`src/components/CanvasStage.tsx:496, 694`):**
   - В `CanvasStage.tsx:496` блок отрисовки декартовой сетки, осей X/Y и числовых делений проверяет только `if (gridPlan.visible)`, игнорируя `effectiveLayerState.coordinateSystem` (хотя последнее присутствует в массиве зависимостей `useEffect` на строке `1655`).
   - Как следствие, выключение чекбокса «Координатная система» или применение пресетов `BASIC` / `CONSTRUCTION` визуально не скрывает декартову сетку и оси на холсте. Транспортир (`строка 694`) также проверяет только `showProtractor`.
3. **`DEF-03` — Позиционирование Floating Arc Pills при инвертированном порядке вершин (`src/components/CanvasStage.tsx:2640-2648`):**
   - При вычислении `midU` для плавающих бейджей дуг используются фиксированные `arc.startId -> arc.endId` (`A->B`, `B->C`, `C->A`) с простым wrap `if (uEnd < uStart) uEnd += 1` вместо фактической малой дуги из `geo.sorted` (как это сделано в `CanvasStage.tsx:827-843`).
   - Воспроизведено при `{ A: 0.6, B: 0.1, C: 0.8 }`: реальная дуга `AB` проходит `B(0.1) -> A(0.6)` (`trueMidU = 0.35`, `180°`), однако бейдж рисуется в точке `pillComputedMidU = 0.85` (на противоположной половине окружности поверх дуг `BC`/`CA`).

---

## 5. Интегрированный сквозной сценарий STG-1..STG-5

В отсутствие DOM-браузера выполнен прямой интегрированный сценарий в среде Node/TSX (`npx tsx -e`) над боевыми модулями `standSessionController`, `viewportTransform`, `cartesianGrid`, `semanticLayers`, `circularGrid`, `semanticIdentity`, `configurationProjector`, `ClassicalEngine`, `MatrixEngine`:

1. **STG-1:** Задан прямоугольный viewport `920×540`, применены `zoomViewportAtScreenPoint(..., 1.6)`, `panViewport(..., 45, -28)` и поворот `30°`. Проверка `viewportModelToScreen` → `viewportScreenToModel` для вершины `A`: ошибка `< 1e-9`.
2. **STG-2:** На том же `ViewportTransform` вычислены планы сетки `AUTO` (`visible: true`, непустые линии), `MANUAL` (`step === 50`) и `OFF` (`visible: false`, 0 линий).
3. **STG-3:** Последовательно применены пресеты `BASIC`, `ANALYSIS` и точечный `toggleSemanticLayer(..., 'BASIC_GEOMETRY')` → `activePreset === 'CUSTOM'`, `basicGeometry === false`.
4. **STG-4:** Включён `CircularGrid` в режимах `degrees` (12 лучей) и `radians` (`radialRays[1].label === 'π/6'`); одновременно зафиксирован дефект `DEF-01` (`CIRCULAR_GRID_RAY0_AT_ROT30: { p2AngleDeg: 60, lblAngleDeg: 30 }`).
5. **STG-5:** Выбрана сущность `PLANE_1:vertex:A`, установлен hover `PLANE_1:side:BC`; подтверждено сохранение `selection`, `hiddenByLayer === true` при выключенном `BASIC_GEOMETRY`, восстановление `visibleOnCanvas === true` после включения слоя, несовпадение `polarDirectionDeg` и `triangleInteriorAngleDeg`, а также 6/6 совпадений `toConfigRecordId` с записями GCM-01.
6. **Plane 1 → Plane 2 & Undo:** Клонирована `PLANE_1` в `PLANE_2`, изменена вершина `A` (`0.08 → 0.15`), проверено `wrongPlane === true` при инспекции `PLANE_1:vertex:A` на активной `PLANE_2`, выполнен `undoStandActivePlane` (восстановлено `0.08` на `PLANE_2` без затрагивания `PLANE_1`), включён режим `FIXED` (редактирование `PLANE_2` заблокировано, `PLANE_1` успешно изменена на `0.12`).
7. **Изоляция модели:** После всех операций `STG-1..STG-5` сериализованный снимок `plane1`, глубина `plane1History.past`, а также выходы `ClassicalEngine` и `MatrixEngine` остались **побитово идентичны исходным**.

---

## 6. Защита математической модели и границ архитектуры

| Область / Инвариант | Проверка | Результат |
|---|---|---|
| `src/kernel/` и `src/environment/` | Код не изменялся; прогоны `test:kernel` (74/74) и `test:env` (18/18) | **PASS** |
| `CP-4`, `CP-5.1`, `S1–S4` | Тесты `test:pgs`, `test:session`, `test:overlay`, `test:cp51`, `test:s01s02`, `test:s03` | **PASS** |
| `GIEM Level C` изоляция | Не импортируется в ядро или `HeadlessGeometrySession` | **PASS** |
| Production bundle без Node `fs` | Проверка `dist/assets/index-D81YKnqC.js` (`1 479 053 B`): `node:fs=false`, `fs/promises=false`, `readFileSync=false` | **PASS** |
| Немутабельность `GeometryState` / `History` | Подтверждено unit-тестами STG-1..STG-5 и сквозным прогоном | **PASS** |

---

## 7. Полный отчёт о тестах, проверке типов и сборке

Все команды выполнены заново 2026-12-12 в `/app/applet`:

| Команда | Область | Результат / Выход | Exit Code |
|---|---|---|---|
| `npm run lint` | `tsc --noEmit` | 0 ошибок TypeScript | `0` |
| `npm run build` | `vite build` | `dist/index.html` (1.25 kB), `dist/assets/index-Btj-kI8y.css` (82.60 kB), `dist/assets/index-D81YKnqC.js` (1,547.91 kB) | `0` |
| `npm run test:kernel` | Детерминированное ядро | **74/74 PASS** | `0` |
| `npm run test:env` | Контракты среды | **18/18 PASS** | `0` |
| `npm run test:pgs` | Интеграция PGS-2D | **7/7 PASS** | `0` |
| `npm run test:session` | Plane 1 + Plane 2 сессии | **14/14 PASS** | `0` |
| `npm run test:overlay` | Overlay Lens & Agent API | **9/9 Overlay + Tests A–M PASS** | `0` |
| `npm run test:cp51` | Регрессия CP-5.1 + проверка `dist/assets` | **13/13 PASS** | `0` |
| `npm run test:viewport` | STG-1 `ViewportTransform` | **9/9 PASS** | `0` |
| `npm run test:grid` | STG-2 `CartesianGrid` | **9/9 PASS** | `0` |
| `npm run test:layers` | STG-3 `SemanticLayers` | **4/4 PASS** | `0` |
| `npm run test:circular-grid` | STG-4 `CircularGrid` | **6/6 PASS** | `0` |
| `npm run test:identity` | STG-5 `SemanticIdentity` | **10/10 PASS** | `0` |
| `npm run test:all` | Полный набор из **38 скриптов** `package.json` | **38/38 скриптов PASS** | `0` |

---

## 8. Браузерная и визуальная проверка (Ограничение среды)

Проверка доступности браузерных инструментов в контейнере показала:
- `chromium`, `google-chrome`, `chromium-browser`, `firefox`, `playwright`, `puppeteer`, `jsdom` **отсутствуют** в `/app/applet` и `node_modules/.bin`.
- **Неверифицировано вживую (UNVERIFIED IN CONTAINER)**:
  - Реальная отрисовка `<canvas>` (пиксели, шрифты, DPI-масштабирование `devicePixelRatio`, наложение слоёв, прозрачность Overlay-линзы).
  - Интерактивные DOM-события мыши/тача: перетаскивание вершин/диска поворота, `wheel`-зум у курсора, 2-finger pinch, `ResizeObserver`, `setPointerCapture` / `pointercancel`.
  - Визуальная вёрстка split-панели, скролл правой колонки, реальный DOM-рендер `EntityInspectorCard`, поповеров и кликов по таблицам/`RelationMap`/`GCM-01`.

---

## 9. Итоговая классификация результатов

### 9.1 Подтверждённые результаты
- Архитектурный принцип *«One Geometry, Many Clients»* и чистота `src/kernel/` полностью сохранены.
- `ViewportTransform`, `CartesianGrid`, `SemanticLayers`, `CircularGrid`, `SemanticIdentity` и `StandSessionController` функционируют как согласованный чистый конвейер поверх `FullGeometryState`.
- Изоляция `PLANE_1` и `PLANE_2`, клонирование, `FIXED`-защита и раздельная история Undo подтверждены на уровне контроллера и проекций.

### 9.2 Автоматические тесты
- Все 38 тестовых скриптов (`npm run test:all`), `npm run lint` и `npm run build` завершены с кодом `0`.

### 9.3 Ручной аудит кода
- Проверены `App.tsx`, `CanvasStage.tsx`, `EntityInspectorCard.tsx`, `TriangleStateTable.tsx`, `ArcChordTable.tsx`, `RelationMap.tsx`, `GeometryConfigurationPanel.tsx`, `SchoolObjectInventory.tsx`, `InteractiveTextbook.tsx`, `standSessionController.ts`, `geometryHistory.ts`, `derivedRelations.ts`, `configurationProjector.ts` и вся директория `src/engines/viewport/`.

### 9.4 Неверифицированные возможности
- Живой браузерный рендер HTML/Canvas, DOM-ивенты указателя, мультитач и визуальная эргономика в реальном окне браузера (см. Раздел 8).

### 9.5 Обнаруженные дефекты и наблюдения (статус: `OPEN`)
| ID | Серьёзность | Файл и строки | Описание и влияние | Статус |
|---|---|---|---|---|
| **`DEF-01`** | **High** | `src/engines/viewport/circularGrid.ts:161-177` | Двойной поворот радиальных лучей круговой сетки: `p2` поворачивается на `2 * rotationRad`, а `labelPos` — на `1 * rotationRad`. При `rotationDeg = 30°` луч `0°` рисуется под `60°`, расходясь с подписью на `30°`. | **OPEN** |
| **`DEF-02`** | **High** | `src/components/CanvasStage.tsx:496, 694` | Флаг слоя `effectiveLayerState.coordinateSystem` (STG-3) не проверяется при отрисовке `CartesianGrid` (STG-2) и транспортира, поэтому пресеты `BASIC`/`CONSTRUCTION` и чекбокс «Координатная система» не скрывают декартову сетку и оси на холсте. | **OPEN** |
| **`DEF-03`** | **Medium** | `src/components/CanvasStage.tsx:2640-2648` | Позиция `midU` для Floating Arc Pills вычисляется по сырому порядку `startId -> endId` вместо малой дуги в `geo.sorted`. При перестановке вершин (напр. `A=0.6, B=0.1, C=0.8`) бейдж дуги `AB` смещается на противоположный сектор (`0.85` вместо `0.35`). | **OPEN** |
| **`DEF-04`** | **Medium** | `src/App.tsx:256-264`; `src/components/InteractiveTextbook.tsx`; `src/components/CanvasStage.tsx:438-440, 627-682` | (a) `handleHoverHighlight` жёстко задаёт `sourceView: 'canvas'` для hover из таблиц и `RelationMap`; (b) `InteractiveTextbook`, `ResearchObservationPanel`, `PgsPassportView` не синхронизированы с `SelectionState`; (c) в режиме Overlay баннер `#inspectorWrongPlaneBanner` скрывается, но на канвасе не рисуется выделение объектов неактивной наложенной плоскости. | **OPEN** |
| **`DEF-05`** | **Low / Scope Gap** | `src/engines/geometryHistory.ts`; `src/App.tsx` | Реализован только односторонний Undo (`past`), стек Redo (`future`) отсутствует (при этом заголовок `Scenario 11` в `testCp51Regression.ts` упоминает «Undo / Redo»). | **OPEN** |
| **`OBS-01`** | **Minor** | `src/components/TriangleStateTable.tsx:597, 613, 629` | Строки `vertex-A/B/C` передают полярный угол `v.angleDeg` (`u*360`) в `EditableAngleCell`, открывающий редактор внутренних углов треугольника. | **OPEN** |
| **`OBS-02`** | **Minor** | `src/components/CanvasStage.tsx:1671-1690, 1908-1923` | При экстремальном zoom-out (`renderRadius < 35 px`) `handleCanvasPointerDown` проверяет вершины (`< 35 px`) раньше центра `O`, а `hitTestCanvasEntity` — центр `O` (`< 16 px`) раньше вершин (`< 24 px`). | **OPEN** |
| **`OBS-03`** | **Minor** | `STG_5_SYNCHRONIZED_GEOMETRY_VIEWS_REPORT.md` | Формулировки отчёта STG-5 шире фактической реализации в части `InteractiveTextbook` (только hover/legacy) и не учитывают `DEF-01`..`DEF-05`. | **LOGGED** |

### 9.6 Рекомендации перед переходом к `CP-6`
1. Устранить `DEF-01` (убрать лишний `+ transform.rotationRad` в `circularGrid.ts:161` и усилить тест `circularGrid.test.ts` проверкой угла `ray.p2` vs `ray.labelPos` при `rotationRad !== 0`).
2. Устранить `DEF-02` (добавить проверку `effectiveLayerState.coordinateSystem` на рендер декартовой сетки в `CanvasStage.tsx:496`).
3. Устранить `DEF-03` (рассчитывать `midU` Floating Arc Pills по циклическому порядку `geo.sorted`, аналогично строкам `827–843`).
4. Уточнить политику `DEF-04` / `DEF-05` (источник `sourceView` при hover, нужны ли клик-синхронизация в `InteractiveTextbook` и стек Redo) и выполнить ручную/E2E браузерную проверку за пределами headless-контейнера.
