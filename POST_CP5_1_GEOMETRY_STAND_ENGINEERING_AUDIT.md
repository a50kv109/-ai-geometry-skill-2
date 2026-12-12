# POST_CP5_1_GEOMETRY_STAND_ENGINEERING_AUDIT.md

**Статус:** Phase A — STRICT READ-ONLY Engineering Audit (после `CP-5.1`)  
**Объект аудита:** `ai-geometry-skill` (`ai-geometry-skill 2D`) в рабочей среде Google AI Studio (`/app/applet`)  
**Референс-пакет:** `Geometry Stand — Transfer Package v1.0` (`00_README_RU` – `05_TRANSFER_CHECKLIST_RU`)  
**Правило достоверности:** Все выводы разделены на `EVIDENCE` (прямо подтверждено прочитанным кодом или выполненной командой в текущем аудите), `INFERENCE` (инженерное следствие из наблюдаемого кода) и `OPEN QUESTION` (недостаточно данных во внешнем контуре). Исходный код, тесты и конфиги не изменялись.

---

## 1. Идентификация версии, источника и границ наблюдения

1. **Рабочая среда (`EVIDENCE`):**
   - Каталог проекта `/app/applet` (`package.json`: `"name": "ai-geometry-skill"`, `"version": "1.0.0"`, React `19.0.1`, Vite `6.2.3`, TypeScript `~5.8.2`, Tailwind CSS `^4.1.14`).
   - Метаданные `metadata.json`: `"name": "AI Geometry Skill"`, capability `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`.
   - Сборка `vite.config.ts` использует алиас `/researchFindingPersistence(\.ts)?$/ -> src/kernel/research/researchFindingPersistence.browser.ts` для исключения Node `fs` из клиентского бандла; каталог `dist/assets/` содержит только `index-ByWEsUsq.js` и `index-Dxwv4Vmf.css`.
   - Внутри `/app/applet` отсутствует каталог `.git` (`git status` невозможен — версионная история на диске не представлена).

2. **Прочитанные файлы в рамках данного аудита (`EVIDENCE`):**
   - Конфигурация и отчёты: `/package.json`, `/metadata.json`, `/vite.config.ts`, `/CP5_1_FINAL_REPAIR_REPORT.md`.
   - Трансфер-пакет (`public/assets/aistudio/`): `00_README_RU_1711cc19.md`, `01_MASTER_PROMPT_RU_f589dcfb.md`, `02_ENGINEERING_SPEC_RU_913cc14b.md`, `03_ACCEPTANCE_TESTS_RU_ae0a1ae6.md`, `04_IMPLEMENTATION_PLAN_RU_5115c09c.md`, `05_TRANSFER_CHECKLIST_RU_08f72f72.md`.
   - Ядро интерфейса и координат: `/src/App.tsx`, `/src/types.ts`, `/src/components/CanvasStage.tsx`, `/src/components/layout/WorkspaceSplitter.tsx`, `/src/utils/canonicalCoordinates.ts`.
   - Вычислительные движки, геометрия и история: `/src/engines/geometryState.ts`, `/src/engines/geometryIntersections.ts`, `/src/engines/classicalEngine.ts`, `/src/engines/matrixEngine.ts`, `/src/engines/constructionCore.ts`, `/src/engines/geometryHistory.ts`.
   - Исследовательские сессии, Plane 1 / Plane 2 и персистентность проектов: `/src/engines/research/types.ts`, `/src/engines/research/sessionDispatcher.ts`, `/src/engines/research/planeClone.ts`, `/src/engines/research/standSessionController.ts`, `/src/engines/project/types.ts`, `/src/engines/project/projectSerializer.ts`, `/src/components/project/ProjectMenu.tsx`.
   - Аналитические панели, School Mode и инспектор: `/src/components/school/schoolTypes.ts`, `/src/components/school/SchoolModeWrapper.tsx`, `/src/components/school/SchoolObjectInventory.tsx`, `/src/components/school/SchoolToolbar.tsx`, `/src/components/school/reference/SchoolContextPanel.tsx`, `/src/components/research/ResearchPlaneBar.tsx`, `/src/components/research/PlaneOverlaySlider.tsx`, `/src/components/RelationMap.tsx`, `/src/components/ArcChordTable.tsx`, `/src/components/TriangleStateTable.tsx`, `/src/components/SimilarityReferenceSection.tsx`, `/src/components/configuration/GeometryConfigurationPanel.tsx`, `/src/engines/configuration/configurationProjector.ts`.
   - Регрессионные тесты `CP-5.1`: `/src/engines/tests/testCp51Regression.ts`.

3. **Что осталось за пределами доступного контекста (`OPEN QUESTION`):**
   - Состояние опубликованного удалённого GitHub-репозитория относительно `/app/applet` (из-за отсутствия `.git` и сетевого diff).
   - Фактические исходники референсного проекта `Pythagoras-circles-Canon-Geometry-lab` (в рабочей среде присутствуют только 6 документов Transfer Package v1.0, но не код самого Пифагоровского стенда).
   - Внешний MCP-контур Atlas Engineering Patterns в окружении не смонтирован; проверка велась непосредственно по коду проекта.

---

## 2. Проверка базового состояния (Verification Baseline & статус CP-5.1)

### 2.1 Результаты фактически запущенных проверок (`EVIDENCE`)
В текущем read-only аудите выполнены следующие команды (все завершились с кодом `0`):

| Команда | Результат | Подтверждённый объём |
| --- | --- | --- |
| `npm run lint` (`tsc --noEmit`) | `PASS` (exit 0) | Полная проверка типов TypeScript по проекту |
| `npm run test:kernel` | `PASS` (exit 0) | **74 / 74** (`ALL 74 AUTONOMOUS KERNEL TESTS PASSED WITH 100% SUCCESS`) |
| `npm run test:env` | `PASS` (exit 0) | **18 / 18** (`ALL 18/18 VERIFICATION STAND CONTRACT TESTS PASSED (100%)`) |
| `npm run test:cp51` | `PASS` (exit 0) | **13 / 13** сценариев `CP-5.1` (`ALL 13 CP-5.1 REGRESSION SCENARIOS PASSED!`) |
| `npm run test:all` | `PASS` (exit 0) | Последовательный прогон всех **33** тест-скриптов `package.json` (включая `test:canonical`, `test:canonical-integration`, `test:schematic-observation` — 19 PASS, `test:cp51` — 13 PASS) |

### 2.2 Подтверждение исправлений CP-5.1 в актуальном коде (`EVIDENCE`)
1. **Единые масштаб-зависимые допуски (`src/engines/geometryIntersections.ts:6–90`):**
   - Определены `GEOMETRY_EPSILON = 1e-6`, `GEOMETRY_POINT_COINCIDENT_THRESHOLD = 1e-4`, `GEOMETRY_MIN_ABSOLUTE_TOLERANCE = 1e-12`, функции `getPointCoincidenceTolerance`, `getCircleMembershipTolerance`, `isPointOnCircle`.
2. **Принадлежность окружности и привязка (`src/engines/constructionCore.ts`, `src/engines/tests/testCp51Regression.ts`):**
   - `findMatchingCircleForPoint` и `snapToGeometry` работают только по `state.circles`, без скрытого fallback к `(0,0) / state.R`; ложное выставление `onCircle=true` отклоняется.
3. **Вырожденные треугольники (`src/types.ts`, `src/engines/classicalEngine.ts`, `src/engines/matrixEngine.ts`):**
   - Введён класс `'degenerate'` и поля `isDegenerate` / `anglesValid` / `scaleMax` без `NaN` и ложного распознавания прямоугольного треугольника.
4. **Пропагация активного радиуса `R != 100` (`src/App.tsx:101–104`, `src/components/CanvasStage.tsx:178, 285–296`):**
   - Используется фактический `geometryState.R` (`safePropR`), а `renderGeometryState` в `CanvasStage.tsx:287–304` масштабирует overlay Plane 2 относительно `safePropR` (`overlayRadius = renderRadius * (stateRadius / safePropR)`) и при `|stateRadius - safePropR| > 1e-6` рисует отдельный пунктирный контур окружности.
5. **Изоляция Plane 1 / Plane 2 и Undo (`src/engines/research/standSessionController.ts`):**
   - `StandSessionState` хранит отдельные `plane1History` / `plane2History` и `plane1Baseline` / `plane2Baseline`.
   - Все изменения в активной плоскости блокируются в режиме `plane2Lifecycle === 'FIXED'` (`isStandActivePlaneReadOnly`, `PLANE_2_FIXED_WARNING`).
   - `withActivePlaneUpdate` (`242–278`) и `commitStandDrag` (`345–377`) корректно передают `nextGeoState` / `currentGeoState` в `pushHistoryState`, обеспечивая независимый пошаговый Undo для Plane 1 и Plane 2.
6. **Отсутствие `fs` в браузерном бандле (`vite.config.ts:12–18`):**
   - Алиас подменяет persistence на browser-совместимую заглушку; сценарий 13 `test:cp51` подтверждает отсутствие `fs` в `dist/assets`.

### 2.3 Остаточные риски базового уровня (`EVIDENCE` + `INFERENCE`)
- **Фиксированный допуск сравнения в Undo (`src/engines/geometryHistory.ts:112, 139`) — `EVIDENCE`:** `areGeometryStatesEqual` сравнивает координаты точек и радиусы окружностей с жёстким порогом `1e-4` (`Math.abs(pA.x - pB.x) > 1e-4`), тогда как `getCircleMembershipTolerance` и `testCp51Regression` сценарий 9 уже поддерживают микро-масштаб `R = 1e-8..1e-6`. `INFERENCE`: при работе с микро-масштабом (`R < 1e-2`) или микросдвигах точек, не меняющих `pointsU` (либо при `sync`), `areGeometryStatesEqual` может ложно счесть новое состояние равным текущему и не записать шаг в `history.past`.
- **Отсутствие Redo и несогласованность сброса baseline на drag (`EVIDENCE`):** `geometryHistory.ts` поддерживает только `past/present` (нет `future`/Redo). При завершении перетаскивания `commitStandDrag` (`standSessionController.ts:345–377`) записывает `history`, но не сбрасывает `baseline` (в отличие от `syncStandPointsU` при вводе угла), что соответствует текущему UX сравнения с baseline до ручного сброса, но требует сохранения контрактного поведения.

---

## 3. Архитектурная инвентаризация и сопоставление с принципами Transfer Package v1.0 (P0–P4)

### Сводная матрица статуса

| Механизм / Принцип из Transfer Package | Статус в `ai-geometry-skill 2D` | Ключевые файлы и доказательства |
| --- | --- | --- |
| Единая математическая модель как SSOT (`GeometryState`) | **Уже есть** | `src/engines/constructionCore.ts`, `src/engines/research/standSessionController.ts`, `src/kernel/` |
| Изотропные `modelToScreen` / `screenToModel` с поворотом | **Частично есть** | `src/engines/constructionCore.ts:169–212` (есть), но дублируются `getScreenPos` / `getOverlayPos` в `src/components/CanvasStage.tsx:235–245, 288–294` |
| Pan, Zoom, Zoom-at-cursor, AutoFit | **Отсутствует** | В `CanvasStage.tsx` нет `zoom`, `pan`, `wheel`, `pinch`, `AutoFit` |
| Корректный `ResizeObserver`, `DOM bounding rect`, `DPR`, `Pointer Capture` | **Частично есть (с дефектами)** | `DPR` есть (`CanvasStage.tsx:265–268`); `ResizeObserver` смотрит на внешний `containerRef` и режет в квадрат (`197–212`), а `onMouseLeave` рвёт drag (`1660–1663`) без `setPointerCapture` |
| Адаптивная декартова сетка (`AUTO/MANUAL/OFF`, `1/2/5 × 10^k`, защита плотности) | **Отсутствует** | В `src/` нет ни одного рендерера декартовой сетки и подбора шага |
| Семантические слои и пресеты видимости (`BASIC`, `ARC_STUDY` и др.) | **Частично есть (фрагментарно)** | Только локальные `showRadii`, `showProtractor`, захардкоженный `showArcLabels` (`CanvasStage.tsx:187–189`) и `overlay` blend |
| Круговая исследовательская сетка (радиальные лучи, деления, концентрические окружности) | **Частично есть** | Внешний транспортир с шагом `10°/30°/90°` (`deg / rad / fractions`) в `CanvasStage.tsx:346–442` и угловая математика Layer A в `src/utils/canonicalCoordinates.ts`; нет концентрических окружностей, внутренних лучей, выбора шага `15°/30°/45°/90°` и переключения полярного слоя |
| Синхронизация выбора, hover/select и единый инспектор объектов | **Частично есть (разорвано между 3 контурами)** | Hover sync (`activeHighlight` в Research Mode), click sync в School Inventory↔ContextPanel (`selectedSchoolEntityId`), изолированный `expandedRecordId` в `GeometryConfigurationPanel.tsx:63` |
| Персистентность проекта (JSON V1) | **Уже есть (без viewport/presentation prefs)** | `src/engines/project/projectSerializer.ts`, `src/engines/project/types.ts` (`rotationDeg`, `scale`, `scaleMode`, `clientModeHint`) |
| Сохранение границ `Kernel / Stand / Skill`, `S1–S4`, `CP-4`, `GIEM` Level C | **Уже есть** | `src/engines/giem/` изолирован от `src/kernel/` и `src/headless/`; `SIMILAR_TO`/`RATIO_EQUAL` не расширены в UI/ядро |

---

### 3.1 P0 / P1 — Координатная инфраструктура, Viewport, Resize, Pointer и Drag

1. **Контракт `modelToScreen` / `screenToModel` (`EVIDENCE`):**
   - `src/engines/constructionCore.ts:169–212` реализует обратимые функции `screenToModel` и `modelToScreen` с единым коэффициентом масштабирования (`scale = renderRadius / R` и `R / renderRadius`), поворотом на `rotationRad` вокруг `(centerX, centerY)` и сохранением формы окружности (одинаковый масштаб по X и Y).
   - `App.tsx:92` и `CanvasStage.tsx:1560–1576` содержат переключатель `scale` (`0.5×`, `1×`, `2×`). Это **учебный масштаб единиц измерения** (`1 px = scale mm` на линейках и таблицах), а **не** viewport zoom холста.

2. **Раздвоение координатного пути в `CanvasStage.tsx` (`EVIDENCE`):**
   - Вершины базового треугольника, дуги, радиусы и транспортир вычисляются через локальную `getScreenPos(u)` (`CanvasStage.tsx:235–245`) с формулой `(centerX + renderRadius * cos(angle), centerY + renderRadius * sin(angle))`, а overlay Plane 2 — через `getOverlayPos(u)` (`288–294`).
   - Школьные построения, превью и `findRemovableObjectAtScreen` вычисляются через `modelToScreen` / `screenToModel` (`CanvasStage.tsx:76, 735, 1324`).
   - `INFERENCE`: при добавлении `pan` и `zoom` раздвоенный путь гарантированно приведёт к расхождению базового треугольника и школьных построений, если `getScreenPos` / `getOverlayPos` не будут выражены через единый `ViewportTransform`.

3. **Конвенция знаков осей и углов (`EVIDENCE`):**
   - `modelToScreen` (`constructionCore.ts:209–210`): `screenX = centerX + rotX`, `screenY = centerY + rotY` (HTML5 Canvas: ось `+Y` модели направлена **вниз**, следовательно рост угла `angle = u * 2π + rotationRad` идёт **по часовой стрелке (CW)** на экране).
   - При этом `src/utils/canonicalCoordinates.ts:77, 140–169` по умолчанию трактует математические декартовы координаты `(x, y)` с положительным направлением **CCW** и явно разделяет `CW` / `CCW`.
   - `INFERENCE`: при проектировании **декартовой сетки** и **круговой сетки** необходимо явно зафиксировать соглашение для экранного отображения (либо инвертировать экранную ось `Y` только с явным пересчётом во всех точках, чего делать нельзя без серьёзного обоснования из-за сохранённых проектов V1, либо сохранить текущую ось модели и строго задокументировать, что экранная координата `y` направлена вниз, а базовый полярный параметр `u` отсчитывается от `+X` по часовой стрелке на экране).

4. **Отсутствие Pan / Zoom / AutoFit (`EVIDENCE`):**
   - `renderRadius` жёстко привязан к `Math.max(100, Math.min(dimensions.width, dimensions.height) * 0.35)` (`CanvasStage.tsx:217`).
   - Отсутствуют `panOffset`, `zoomFactor`, обработчик `wheel`, pinch-to-zoom, кнопки масштаба и `AutoFit`.
   - Для бесконечных прямых (`CanvasStage.tsx:743, 902, 985`) используется фиксированная константа удлинения `ext = 2000` или `3000` пикселей от `sp1`/`spCurrent`. При сильном отдалении (zoom out) или большом pan далеко от начала координат отрезок с `ext = 2000` может не дойти до границы холста и визуально «оборваться».

5. **Дефекты `ResizeObserver`, центрирования HTML-оверлеев и Pointer lifecycle (`EVIDENCE`):**
   - **Неверная цель `ResizeObserver` (`CanvasStage.tsx:197–212, 1523, 1645`):** `containerRef` висит на корневом `div#canvasContainer` (включая верхний toolbar и нижнюю панель поворота), а не на внутренней обёртке `<canvas>` (`flex-1 min-h-[320px] w-full`). При этом `dimensions` принудительно сводятся к квадрату `size = Math.min(availableWidth, availableHeight)`, хотя обёртка содержит toolbar’ы, из-за чего вертикально `<canvas>` может выталкиваться или оставлять пустые поля по бокам в широкой левой панели (`WorkspaceSplitter`).
   - **Смещение плавающих меток дуг (`CanvasStage.tsx:1645, 1738–1752`):** `<canvas>` отцентрирован через `flex items-center justify-center p-1`, но слой floating arc pills (`<div className="absolute inset-0 pointer-events-none">`) использует `left: pillX, top: pillY`, вычисленные относительно `dimensions.width / 2`, т.е. относительно левого края обёртки, а не левого края `<canvas>`. На неквадратной панели метки дуг сдвигаются относительно окружности!
   - **Обрыв drag при выходе курсора за холст (`CanvasStage.tsx:1657–1671`):** используются `onMouseDown/Move/Up/Leave` + `onTouchStart/Move/End` без Pointer Events API (`onPointerDown/Move/Up/Cancel` и `setPointerCapture`). Событие `onMouseLeave` немедленно вызывает `handlePointerUp()` (`1660–1661`), обрывая перетаскивание вершины, вращение диска или рисование при выходе мыши на 1 px за границу `<canvas>`.

6. **Контрастность с UX hit-testing (`EVIDENCE`):**
   - `findRemovableObjectAtScreen` (`CanvasStage.tsx:60–144`) и проверка нажатия на вершины/точки (`1351, 1381, 1401`) используют экранные пиксельные допуски (`12px`, `16px`, `24px`, `35px`), а `snapToGeometry` работает в модельных единицах (`constructionCore.ts`). При изменении `zoom` экранные hit-пороги останутся комфортными для мыши/тача, а модельный порог `snap` должен пересчитываться из экранных пикселей через `screenToModel` / текущий `pixelsPerModelUnit`, иначе при zoom out привязка станет неконтролируемо грубой, а при zoom in — недостижимой.

---

### 3.2 P2 — Адаптивная декартова сетка

- **Фактическое состояние (`EVIDENCE`):** в кодовой базе полностью отсутствует декартова координатная сетка, режимы `AUTO / MANUAL / OFF`, выбор шага вида `1 / 2 / 5 × 10^k`, оси с засечками и форматирование подписей без `-0`.
- **Специфика для стенда вписанного треугольника (`INFERENCE`):**
  1. Поскольку в модели имеется поворот всей конфигурации вокруг центра `O` на `rotationDeg` (`CanvasStage.tsx:166, 221`), при вводе декартовой сетки необходимо явно развести политику осей: **экранно-выровненная сетка** (оси горизонтально/вертикально на экране с модельным шагом в мм/единицах) vs **сетка в системе координат модели `GeometryState`** (вращающаяся вместе с `rotationDeg`, чтобы координаты точек `P(x, y)` из School Inventory и GCM-01 точно лежали на линиях `x = k·step`, `y = m·step`). Именно **модельно-связанная сетка (с обратным проецированием 4 углов viewport через `screenToModel`)** гарантирует, что подписи на сетке строго соответствуют координатам `(x, y)` в модели при любом `rotationDeg`, `pan` и `zoom`.
  2. Сетка является **необязательным исследовательским слоем** (по умолчанию допустим `OFF` или мягкий `AUTO` с низкой контрастностью, чтобы не перегружать базовый учебный стенд вписанного треугольника).
  3. С учётом поддержки `R = 1e-8..1e10` (`CP-5.1`, `testCp51Regression` сценарий 9), алгоритм подбора шага `1/2/5 × 10^k` должен опираться на `pixelsPerModelUnit` и защищаться от `step <= 0`, `NaN`, `Infinity`, `-0` и деления на ноль.

---

### 3.3 P2 — Семантические слои и пресеты видимости

- **Фактическое состояние (`EVIDENCE`):**
  - В `CanvasStage.tsx:187–189` существуют только три локальных `useState`: `showRadii` (привязан к `#toggleRadiiBtn`), `showProtractor` (привязан к `#toggleProtractorBtn`), `showArcLabels` (всегда `true`, UI-кнопки нет!).
  - В `ResearchMode` присутствует `overlayEnabled` / `overlayMix` (`PlaneOverlaySlider.tsx`, `standSessionController.ts`).
  - В `SchoolMode` у сущностей (`FullGeometryState`) уже есть `role?: 'primary' | 'auxiliary'`, `isBaseVertex`, `isBaseChord`, `isBaseCircumcircle` (`constructionCore.ts`), но в `CanvasStage.tsx:729–837` они не фильтруются слоями (рисуются всегда, если `schoolState` передан).
  - Центральные углы (`∠AOB`, `∠BOC`, `∠COA`) и вписанные углы (внутренние углы при вершинах `A, B, C`) не выделены в отдельные управляемые визуальные слои-секторы, хотя в `CanvasStage.tsx` (строки `500–710`) рисуются частичные угловые дуги/подсветки по `activeHighlight`.
- **Вывод (`INFERENCE`):**
  - Введение централизованного `PresentationLayersState` полностью совместимо с существующей архитектурой, если оно строго отделено от `FullGeometryState` и не попадает в `geometryHistory` / `buildConfigurationView`.
  - Критическое правило: скрытие слоя (например, `AUXILIARY_CONSTRUCTIONS` или `BASE_CIRCLE`) не должно удалять объекты из `schoolState` или мешать инструментам (или, если выбор скрытых объектов отключён при hit-test, это должно быть явно задокументировано, а при возврате видимости все ранее созданные зависимости обязаны отображаться без потерь).

---

### 3.4 P3 — Круговая исследовательская сетка

- **Фактическое состояние (`EVIDENCE`):**
  - `CanvasStage.tsx:346–442` уже рисует **внешний транспортир** (`protractorRadius = renderRadius + 18`): деления каждые `10°`, укрупнённые на `30°` и `90°`, подписи в 3 режимах (`degrees`, `radians`, `fractions`).
  - `src/utils/canonicalCoordinates.ts` + `src/utils/tests/canonicalCoordinates.test.ts` реализуют формальную математику **Layer A (Angular Address)** (`normalizeAngleDeg`, `normalizeAngleRad`, `polarToCartesian`, `cartesianToPolar`).
  - **Отсутствуют (`EVIDENCE`):**
    1. Внутренние радиальные лучи из центра `O` с настраиваемым шагом (`15° / 30° / 45° / 90°` + пользовательский шаг).
    2. Концентрические исследовательские окружности (`0.25R, 0.5R, 0.75R, R` и т.д.).
    3. Независимое управление слоем круговой сетки (`POLAR_GRID`) отдельно от внешнего транспортира.
- **Критическое математическое ограничение (`EVIDENCE` + `INFERENCE`):**
  - В `src/headless/tests/testContractGuards.ts` (`GUARD-CANON-01`) уже зафиксирован строгий запрет на смешение **внешнего полярного угла вершины `α`** и **внутреннего угла треугольника `∠A, ∠B, ∠C`**.
  - В `CanvasStage.tsx:237, 359`: `angle = u * 2π + rotationRad`, где `u ∈ [0, 1)` отсчитывается от оси `+X` окружности, повёрнутой на `rotationDeg`, и направлен по часовой стрелке на экране Canvas.
  - Любая круговая сетка обязана явно обозначать:
    - **Начало отсчёта:** локальный луч `u = 0` (`0°` на диске с учётом `rotationDeg`, т.е. `α_model` — **собственный полярный угол на диске**, инвариантный при вращении диска);
    - **Направление и единицы:** `u ∈ [0, 1)` / `[0°, 360°)` / `[0, 2π)` (CW на экране Canvas, либо явно помеченное направление стрелки на нулевом луче);
    - **Строгое разделение:** полярный угол вершины (`φ_A`) никогда не подписывается как угол треугольника (`∠A`).

---

### 3.5 P3 — Выбор объекта, синхронизация представлений и инспектор

- **Фактическое состояние (`EVIDENCE`) — разрыв между тремя подсистемами:**
  1. **Research Hover (`App.tsx:197`):** `activeHighlight` (`vertex | side | arc | center | ratio`) синхронизирует только **временный hover** между `CanvasStage`, `TriangleStateTable`, `RelationMap`, `ArcChordTable` и `InteractiveTextbook`. При `onMouseLeave` выделение сбрасывается. Нет устойчивого `select` по клику!
  2. **School Selection (`App.tsx:188`, `SchoolObjectInventory.tsx:29–52`, `SchoolContextPanel.tsx`):** `selectedSchoolEntityId` синхронизирует список объектов (`SchoolObjectInventory`) и справочную панель (`SchoolContextPanel` через `resolveSchoolContext` с ID вида `'A'`, `'O'`, `'P1'`, `'chord_AB'`, `'S1'`, `'L1'`, `'C1'`, `'base_circle'`). **Но `CanvasStage` даже не получает `selectedSchoolEntityId`!** Клик по объекту на холсте не выбирает его в инспекторе, а выбор в списке не подсвечивает объект на холсте.
  3. **Geometry Configuration View (`App.tsx:793, 854`, `GeometryConfigurationPanel.tsx:63`, `configurationProjector.ts`):** строит самую полную детерминированную модель сущностей (`id`, `kind`, `category`, `role`, `epistemicStatus`, `provenance`, `semanticQuantities`, `semanticRelations`, `parentIds`, `childIds`), но `expandedRecordId` живёт **локально** внутри каждого экземпляра `GeometryConfigurationPanel` (причём в `App.tsx` компонент смонтирован независимо на вкладках `'config'` и `'stats'`), и никак не связан ни с `CanvasStage`, ни с `selectedSchoolEntityId`, ни с `activeHighlight`.
- **Вывод (`INFERENCE`):**
  - Между сущностями уже существует естественное совпадение канонических ID (`O`, `A`, `B`, `C`, `base_circle`, `chord_AB`, `P1`, `S1`, `L1`, `C1`).
  - Не нужно переписывать математику инспектора или переносить доказательства в UI: достаточно разделить **transient hover (`hoveredEntity`)** и **persistent selection (`selectedEntity`)** на верхнем уровне `App.tsx` (или лёгком selection controller) и передавать их в `CanvasStage`, `SchoolObjectInventory`, `GeometryConfigurationPanel` и аналитические таблицы.

---

### 3.6 Персистентность, Plane 1 / Plane 2 и границы архитектуры

1. **JSON-проект (`src/engines/project/types.ts:36–63`, `projectSerializer.ts` — `EVIDENCE`):**
   - `GeometryProjectV1` хранит `geometryState` (SSOT) и `settings` (`rotationDeg`, `scale`, `scaleMode`, `clientModeHint`).
   - При загрузке `loadProjectIntoStand` (`standSessionController.ts:513–533`) обновляет `plane1` и переключает фокус на `PLANE_1`, не затрагивая `plane2`.
   - `INFERENCE`: `viewport` (`zoom`, `pan`) и `presentationLayers` допустимо хранить либо в эфемерном UI-состоянии, либо как опциональные non-mathematical hints в `settings`, но ни в коем случае не внутри `FullGeometryState` и не нарушая обратную совместимость V1-файлов.

2. **Соблюдение архитектурных границ (`EVIDENCE`):**
   - `src/kernel/` и `src/environment/` не зависят от React UI.
   - `src/engines/giem/` изолирован по Level C (grep по `src/` подтвердил нулевые внешние импорты из `src/engines/giem/` в `kernel/` и `headless/`).
   - Уточнения `CP-4` (`S1–S4`, разделение пропорциональных отрезков и подобия, локализация, отсутствие `SIMILAR_TO`/`RATIO_EQUAL` в ядре) полностью сохранены.
   - Все планируемые доработки (`Viewport`, `Grid`, `Layers`, `Polar Grid`, `Inspector Sync`) относятся строго к **визуально-интерактивному клиентскому слою и presentation-прослойке**, не затрагивая `Kernel`, `HeadlessGeometrySession` и не запуская `CP-6`.

---

## 4. Сводный перечень ключевых рисков для последующей реализации

1. **Рассинхронизация `getScreenPos` / `getOverlayPos` и `modelToScreen` (`CanvasStage.tsx:235, 288, 735`):** внедрение `pan/zoom` без их объединения через единый `ViewportTransform` сломает совмещение базовой окружности, треугольника, overlay Plane 2 и школьных построений.
2. **Смещение HTML-оверлеев (`CanvasStage.tsx:1645, 1739`):** при несовпадении размеров/положения `<canvas>` и обёртки floating arc pills и smart badges «уезжают» от геометрических точек.
3. **Захардкоженная длина бесконечных прямых (`ext = 2000` / `3000` в `CanvasStage.tsx:743, 902, 985`):** при zoom-out или большом pan прямые будут обрезаться внутри видимого экрана.
4. **Screen vs Model tolerance при `snapToGeometry` и `erase`:** при масштабировании `zoom != 1` модельные и экранные пороги должны согласовываться через текущий масштаб viewport, иначе пострадает точность попадания `CP-5.1`.
5. **Фиксированный `1e-4` в `geometryHistory.ts:112, 139`:** при микро-масштабах (`R < 1e-2`) Undo может пропускать состояния.
6. **Семантическая путаница углов (`GUARD-CANON-01`):** риск смешения полярного угла круговой сетки `φ` и внутреннего угла вписанного треугольника `∠A, ∠B, ∠C`.

---

## 5. Итоговое заключение аудита

- **Уверенность оценки (`High` для кодовой базы AI Studio):** все ключевые модули стенда прочитаны напрямую, а весь пакет проверок (`lint`, `test:kernel` 74/74, `test:env` 18/18, `test:cp51` 13/13, `test:all` 33/33) успешно выполнен в ходе данного аудита без изменения файлов.
- **Уверенность сопоставления с внешним репозиторием (`Bounded` / `Medium`):** сопоставление проведено относительно **спецификации принципов в Transfer Package v1.0**, так как исходный код `Pythagoras-circles-Canon-Geometry-lab` и удалённый GitHub-дифф недоступны в среде.
- **Общий вердикт:** архитектура `ai-geometry-skill 2D` после `CP-5.1` математически и модульно готова к поэтапному переносу инженерных практик (P0 -> P1 -> P2 -> P3) **без модификации Kernel и без переписывания стенда**, при строгом соблюдении последовательности «Baseline -> ViewportTransform + Resize/Pointer -> Декартова сетка -> Слои -> Круговая сетка -> Инспектор».
