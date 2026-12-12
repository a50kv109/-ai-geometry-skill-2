# POST_CP5_1_GEOMETRY_STAND_IMPLEMENTATION_ROADMAP.md

**Статус:** Phase A — Дорожная карта поэтапного развития после `CP-5.1` (только проект плана; реализация не начата)  
**Базовый отчёт:** [`POST_CP5_1_GEOMETRY_STAND_ENGINEERING_AUDIT.md`](./POST_CP5_1_GEOMETRY_STAND_ENGINEERING_AUDIT.md)  
**Референс:** `Geometry Stand — Transfer Package v1.0` (`02_ENGINEERING_SPEC_RU`, `03_ACCEPTANCE_TESTS_RU`, `04_IMPLEMENTATION_PLAN_RU`, `05_TRANSFER_CHECKLIST_RU`)

---

## Общие архитектурные инварианты на все этапы

1. **Единственный источник истины (`GeometryState` SSOT):** ни `ViewportState`, ни `PresentationState` (сетки, слои, hover/select) не имеют права изменять координаты точек, `pointsU`, `R`, `circles`, `segments`, `lines` или `geometryHistory`.
2. **Сохранность контуров проекта:** `src/kernel/`, `src/environment/`, `HeadlessGeometrySession`, классификация `S1–S4` (`CP-4`) и строгая изоляция `src/engines/giem/` (Level C) **не модифицируются**. Работы по `CP-6` (новое расширение ядра/решателей) остаются вне рамок этой карты.
3. **Запрет механического копирования и дублирования:** существующие `modelToScreen` / `screenToModel` (`src/engines/constructionCore.ts`), транспортир (`CanvasStage.tsx`), `SchoolObjectInventory` / `SchoolContextPanel` и `GeometryConfigurationPanel` расширяются через композицию, а не заменяются параллельными реализациями.
4. **Обязательный gate после каждого этапа:** `npm run lint`, `npm run test:kernel`, `npm run test:env`, `npm run test:cp51`, `npm run test:all`, `npm run build` + новые unit-тесты этапа и ручная проверка UI до выдачи разрешения на следующий этап.

---

## Сводная таблица этапов

| ID | Этап | Приоритет | Ключевая зависимость | Главный результат |
| --- | --- | --- | --- | --- |
| **STG-0** | Baseline Lock и фиксация регрессий `CP-5.1` | **P0** | Нет | Зафиксированный эталон сборки/тестов; ревизия `1e-4` в Undo |
| **STG-1** | Единый `ViewportTransform`, Pan/Zoom/AutoFit, Resize & Pointer Capture | **P1** | `STG-0` | Изотропный viewport, zoom-at-cursor, отвязанный `ResizeObserver`, стабильный drag |
| **STG-2** | Адаптивная декартова сетка (`AUTO / MANUAL / OFF`) | **P2** | `STG-1` | Шаг `1/2/5 × 10^k`, клиппинг по viewport, защита плотности и `-0` |
| **STG-3** | Семантические слои геометрии и пресеты видимости | **P2** | `STG-1` (опц. `STG-2`) | `PresentationLayersState`, пресеты `BASIC`..`FULL` без мутации модели |
| **STG-4** | Круговая исследовательская сетка (feature toggle) | **P3** | `STG-1`, `STG-3` | Явная угловая система, радиальные лучи `15°/30°/45°/90°`, концентрические круги |
| **STG-5** | Единая синхронизация выбора и инспектор объектов | **P3** | `STG-1` (желательно `STG-3`) | Раздельные `hover` и `select` через канонические ID между Canvas, School и GCM-01 |

---

## Этап 0 (`STG-0`): Фиксация Baseline и закрытие P0-рисков

- **ID:** `STG-0`
- **Приоритет:** `P0` (математическая корректность и регрессии)
- **Польза:**
  - Гарантирует неизменность `Kernel`, `Environment`, `CP-4` и `CP-5.1` перед изменением интерактивного рендеринга.
  - Предотвращает потерю шагов Undo при микро-масштабах (`R = 1e-8..1e-6`), где фиксированный допуск `1e-4` конфликтует с `CP-5.1`.
- **Доказательство в коде (`EVIDENCE`):**
  - В `/app/applet` отсутствует `.git`; baseline подтверждён прогоном `lint`, `test:kernel` (74/74), `test:env` (18/18), `test:cp51` (13/13), `test:all` (33/33).
  - `src/engines/geometryHistory.ts:112, 139` использует фиксированный порог `1e-4` в `areGeometryStatesEqual`, тогда как `src/engines/geometryIntersections.ts:40–67` уже использует масштаб-зависимые допуски `getPointCoincidenceTolerance` / `getCircleMembershipTolerance`.
- **Принцип решения:**
  1. Зафиксировать эталонные артефакты/чекпойнт перед правками UI (snapshot/архив текущего рабочего состояния при отсутствии `.git`).
  2. (Микро-улучшение P0 в рамках `geometryHistory.ts`): заменить жёсткий `1e-4` в `areGeometryStatesEqual` на масштаб-зависимый допуск от `a.R` (сохраняя `1e-4` при `R ≈ 100` и масштабируя вниз при малых `R`) и добавить тест-кейс в `testCp51Regression.ts` или `testGeometryUndoLayoutUX01.ts`.
- **Файлы:**
  - `src/engines/geometryHistory.ts`
  - `src/engines/tests/testCp51Regression.ts` (добавление проверки Undo на микро-масштабе)
- **Зависимости:** нет (входной этап).
- **Риски регрессии `CP-5.1`:** минимальны, если `getPointCoincidenceTolerance(a.R)` возвращает ровно `1e-4` при `R = 100`.
- **Тесты:** `npm run lint`, `npm run test:cp51`, `npm run test:ux01`, `npm run test:kernel`, `npm run test:env`, `npm run test:all`.
- **Критерии приёмки:**
  - Все 33 тестовых сценария `test:all` зелёные;
  - Повторный drag / команда на `R = 1e-6` корректно регистрируются в `Undo` истории.
- **Явные исключения из этапа:** никакие изменения в `CanvasStage.tsx`, `Viewport`, сетке, слоях, круговой сетке, `Kernel` или `CP-6`.
- **Условия остановки / отката:** провал любого из существующих тестов `test:all` или `lint`.

---

## Этап 1 (`STG-1`): Единый `ViewportTransform`, Pan, Zoom-at-Cursor, AutoFit, Resize & Pointer Capture

- **ID:** `STG-1`
- **Приоритет:** `P1` (viewport и координатная инфраструктура)
- **Польза:**
  - Устраняет два критических текущих дефекта: неверную привязку `ResizeObserver` к внешнему `containerRef` с квадратным зажимом (и смещением HTML-меток дуг) и обрыв drag при выходе курсора за холст (`onMouseLeave -> handlePointerUp`).
  - Даёт панорамирование, плавный зум относительно курсора и `AutoFit` без искажения окружностей (окружность всегда остаётся окружностью 1:1) и без мутации `GeometryState`.
- **Доказательство в коде (`EVIDENCE`):**
  - `src/engines/constructionCore.ts:169–212` содержит `screenToModel` и `modelToScreen`, но в `src/components/CanvasStage.tsx:235–245, 288–294` параллельно работают `getScreenPos` и `getOverlayPos`.
  - `CanvasStage.tsx:197–212, 1523, 1645` наблюдает внешний контейнер с тулбарами и принудительно выставляет квадрат `size = Math.min(...)`, тогда как `1739` позиционирует arc pills по центру обёртки.
  - `CanvasStage.tsx:1657–1671` использует `onMouse*` / `onTouch*` без `setPointerCapture` / `onPointerCancel`.
  - `CanvasStage.tsx:743, 902, 985` удлиняет прямые константой `ext = 2000`/`3000` px.
- **Принцип решения:**
  1. Ввести чистый модуль `src/engines/viewport/viewportTransform.ts` с типом `ViewportState` (`zoom`, `panX`, `panY` в экранных/модельных единицах, `minZoom`, `maxZoom` с конечными положительными границами), где `renderRadius = baseRadius * zoom`, а центр окружности на экране — `(viewportWidth / 2 + panX, viewportHeight / 2 + panY)`.
  2. Выразить `getScreenPos`, `getOverlayPos`, рисование транспортира, кольца вращения, а также `findRemovableObjectAtScreen` строго через единые `modelToScreen` / `screenToModel` (с учётом `ViewportTransform`).
  3. Реализовать `zoomAtScreenPoint(viewport, screenPt, factor)` так, чтобы `screenToModel(screenPt)` до зума равнялся `screenToModel(screenPt)` после зума с точностью float (`< 1e-9`).
  4. Реализовать `computeAutoFitViewport(geometryState, bounds, options)` по видимым геометрическим объектам (`O`, `C(O, R)`, `A, B, C`, школьные точки и окружности; политика для бесконечных прямых — не раздувать bbox за пределы точек/окружностей) с безопасными отступами для транспортира.
  5. Перевести `ResizeObserver` в `CanvasStage.tsx` непосредственно на внутреннюю обёртку холста (без принудительного квадрата — заполнять доступную прямоугольную область `width × height` при сохранении `1:1` aspect ratio по X и Y в `ViewportTransform`, + корректный `DPR` scaling). Позиционировать arc pills относительно реального `<canvas>` / центра viewport.
  6. Заменить клиппинг бесконечных прямых с `ext = 2000` на аналитическое пересечение прямой с прямоугольником `[0, width] × [0, height]` (Liang–Barsky / Cohen–Sutherland).
  7. Перейти на Pointer Events (`onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`) с `setPointerCapture(e.pointerId)` и pinch-zoom / wheel zoom (с `Reset View` и `AutoFit` кнопками).
  8. Пересчитывать модельный радиус привязки `snap` (`snapToGeometry`) от экранного допуска (например, `12px / pixelsPerModelUnit`) и передавать динамический порог или сохранять экранную эквивалентность при любом `zoom`.
- **Файлы:**
  - Новый чистый модуль: `src/engines/viewport/viewportTransform.ts` + тесты `src/engines/viewport/tests/viewportTransform.test.ts`
  - `src/engines/constructionCore.ts` (опциональная обёртка под `ViewportTransform` или сохранение чистой сигнатуры для обратной совместимости)
  - `src/components/CanvasStage.tsx`
  - `src/App.tsx` (передача/сброс `viewport` состояния, без записи в `FullGeometryState`)
- **Зависимости:** `STG-0`.
- **Риски регрессии `CP-5.1`:**
  - *Высокий риск при `snap` и hit-test:* если оставить модельный порог `snap` жёстко связанным с `R`, при `zoom = 10x` или `0.1x` пользователь потеряет привязку к окружности. Решение: конвертировать экранные `px` привязки в модельные единицы через `1 / pixelsPerModelUnit` (но саму проверку `isPointOnCircle` для геометрии `CP-5.1` не ослаблять!).
  - *Риск смещения `Plane 2` overlay (`R_plane2 != R_plane1`):* необходимо синхронизировать `overlayRadius = (stateRadius / safePropR) * effectiveRenderRadius` через единый `ViewportTransform`.
  - *Риск конфликта wheel / скролла на мобильных и split-панели.*
- **Тесты:**
  - Новые unit-тесты `viewportTransform.test.ts`:
    1. Инвариант обратимости `screenToModel(modelToScreen(p)) ≈ p` при разных `pan`, `zoom`, `rotationDeg`, `R = 1e-6` и `R = 1e8`;
    2. Инвариант `zoom-at-cursor`: модельная точка под курсором неподвижна до/после zoom;
    3. Проверка `scaleX === scaleY` (окружность остаётся кругом при прямоугольном viewport `900×400`);
    4. Границы `minZoom <= zoom <= maxZoom`, защита от `0`, `NaN`, `Infinity`;
    5. `AutoFit` на пустой/неквадратной области и при `R != 100`;
    6. Неизменность `FullGeometryState` (`deepEqual` до/после pan/zoom/resize/AutoFit).
  - Регрессия: `npm run test:cp51`, `npm run test:school`, `npm run test:all`.
- **Критерии приёмки:**
  - Прямоугольный холст использует всю доступную ширину/высоту без смещения floating arc pills;
  - Drag вершины/диска/точки продолжается плавно при выходе указателя за край `<canvas>` до `pointerup`;
  - Окружность при любом `zoom`, `pan`, `resize` остаётся геометрически круглой (`1:1`), `R`, длины сторон и углы в таблицах не меняются ни на один знак.
- **Явные исключения из этапа:** не добавлять декартову сетку, новые слои/пресеты, круговую сетку или инспектор.
- **Условия остановки / отката:** если нарушается `snap` из `CP-5.1`, ломается Plane 2 overlay при `R1 != R2`, или падает `test:cp51`.

---

## Этап 2 (`STG-2`): Адаптивная декартова сетка (`AUTO / MANUAL / OFF`)

- **ID:** `STG-2`
- **Приоритет:** `P2` (сетка и слои)
- **Польза:** даёт измерительную координатную опору в модельных единицах (согласованную с `R` и `scale`), позволяя визуально считывать координаты точек `P(x, y)` и расстояния при любом масштабе и панорамировании.
- **Доказательство в коде (`EVIDENCE`):** декартова сетка в `src/` полностью отсутствует; при этом проект поддерживает динамические масштабы `R = 1e-8..1e10` (`testCp51Regression` сценарий 9) и учебный множитель `scale` (`0.5× / 1× / 2×` в `App.tsx:92`).
- **Принцип решения:**
  1. Чистый модуль `src/engines/viewport/cartesianGrid.ts`:
     - Режимы: `'AUTO' | 'MANUAL' | 'OFF'` (по умолчанию `'OFF'` или лёгкий `'AUTO'` — согласовать перед запуском; безопасный старт для учебного стенда — `'OFF'` с 1-кликовым переключателем, чтобы не загромождать первый экран).
     - Выбор шага в `AUTO`: вычислять минимальный и удобный шаг вида `m * 10^k`, `m ∈ {1, 2, 5}` (в единицах модели или отображаемых мм с явным контрактом), так чтобы экранный шаг попадал в диапазон `25–45 px` (после `zoom`).
     - Защита плотности: жёсткое ограничение числа линий на ось (например, `<= 100`), автоматическое укрупнение шага при выходе за лимит в `MANUAL` или предупреждение/авто-децимация, защита от `step <= 0`, `NaN`, `Infinity`.
     - Видимая область: проецировать 4 угла холста через `screenToModel` (учитывая `pan`, `zoom` и `rotationDeg`!), вычислять `[minX, maxX] × [minY, maxY]` в координатах модели и рисовать только видимые линии с клиппингом.
     - Форматирование подписей: подавление `-0` (`Math.abs(val) < eps ? 0 : val`), адаптивная точность без `0.30000000000000004`, подписи только на мажорных линиях / осях без наложения.
  2. Политика при вращении (`rotationDeg`): сетка строится в **координатах модели `GeometryState`** (вращается вместе с диском), чтобы координаты точек `P(x, y)` в `SchoolObjectInventory` и `GCM-01` точно соответствовали пересечениям линий сетки. Оси `X` и `Y` помечаются нейтрально (без путаницы с геометрическими теоремами).
  3. Порядок отрисовки: строго **до** базовой окружности, треугольника и школьных построений, через `Canvas 2D` (без создания тысяч DOM/SVG-элементов).
- **Файлы:**
  - Новый чистый модуль: `src/engines/viewport/cartesianGrid.ts` + тесты `src/engines/viewport/tests/cartesianGrid.test.ts`
  - `src/components/CanvasStage.tsx` (отрисовка слоя сетки + контрол `Grid: AUTO / MANUAL / OFF` и шаг для `MANUAL`)
  - `src/i18n/` (локализация RU/EN для режима сетки)
- **Зависимости:** `STG-1` (`ViewportTransform` и корректный `screenToModel` по углам холста).
- **Риски регрессии `CP-5.1`:**
  - Производительность на очень малых/огромных масштабах (`1e-8..1e10`): без жёсткого `MAX_LINES` цикл `for (x = start; x <= end; x += step)` может зависнуть из-за потери точности float (`x + step === x`). Решение: итерация строго по целочисленному индексу `i ∈ [iMin..iMax]` с ограничением количества итераций.
- **Тесты:**
  - Unit-тесты `cartesianGrid.test.ts`: шаг `1/2/5 × 10^k` попадает в `25–45 px`, ограничение `<= 100` линий/ось, отсутствие `-0`/`NaN`/`Infinity`, экстремальные `zoom` и `R = 1e-8` / `1e8`, нулевое влияние на `GeometryState`.
- **Критерии приёмки:**
  - Сетка плавно перестраивается при pan/zoom/resize и вращении диска;
  - Линии сетки всегда совпадают с модельными координатами `(x, y)` точек;
  - Отсутствуют фризы UI при любых экстремальных настройках.
- **Явные исключения из этапа:** не добавлять круговую сетку, не менять менеджер слоёв (кроме привязки к базовому флагу видимости сетки).
- **Условия остановки / отката:** зависание цикла отрисовки, утечка DOM-элементов, или расхождение подписей сетки с модельными координатами точек.

---

## Этап 3 (`STG-3`): Семантические слои геометрии и пресеты видимости

- **ID:** `STG-3`
- **Приоритет:** `P2` (сетка и слои)
- **Польза:** заменяет разрозненные локальные флаги (`showRadii`, `showProtractor`, заблокированный `showArcLabels`) единой управляемой системой визуальной фильтрации, адаптированной под исследование вписанного треугольника и школьные построения.
- **Доказательство в коде (`EVIDENCE`):**
  - `CanvasStage.tsx:187–189` содержит изолированные `showRadii`, `showProtractor` и `showArcLabels` (без кнопки управления);
  - В `FullGeometryState` уже существует семантическое разделение `isBaseVertex`, `isBaseChord`, `isBaseCircumcircle`, `role: 'primary' | 'auxiliary'` (`constructionCore.ts`), но в рендере `CanvasStage.tsx:729–837` фильтрация по слоям отсутствует.
- **Принцип решения:**
  1. Определить `PresentationLayersState` (в `src/engines/viewport/presentationLayers.ts`, отдельно от `FullGeometryState`!) с таксономией:
     - `BASE_CIRCLE` (базовая окружность)
     - `TRIANGLE_VERTICES` (вершины `A, B, C` и центр `O`)
     - `TRIANGLE_SIDES` (хорды/стороны `AB, BC, CA`)
     - `ARCS` (дуги на окружности)
     - `RADII` (радиусы `OA, OB, OC`)
     - `CENTRAL_ANGLES` (визуализация центральных углов)
     - `INSCRIBED_ANGLES` (визуализация вписанных углов треугольника)
     - `AUXILIARY_CONSTRUCTIONS` (построения School Mode с `role === 'auxiliary'`, + отдельный флаг/поведение для `primary` пользовательских построений)
     - `MEASUREMENTS_LABELS` (подписи дуг `showArcLabels`, длин отрезков, градусные метки)
     - `CARTESIAN_GRID` (синхронизируется с декартовой сеткой `STG-2`)
     - `POLAR_GRID` / `PROTRACTOR` (транспортир + резерв под `STG-4`)
  2. Ввести пресеты видимости (`BASIC`, `ARC_STUDY`, `CHORD_STUDY`, `ANGLE_STUDY`, `FULL`), которые меняют **только флаги видимости** `PresentationLayersState`.
  3. Зафиксировать политику взаимодействия со скрытыми слоями:
     - Скрытие слоя **никогда** не удаляет объекты из `schoolState` и не добавляет записи в `geometryHistory`.
     - Скрытые объекты не участвуют в клике/удалении инструментом `erase` или `select` на холсте (чтобы нельзя было случайно стереть невидимый объект), но остаются видимыми в `SchoolObjectInventory` и `GCM-01` с пометкой «слой скрыт».
     - Инвариант `Plane 1 / Plane 2`: слои применяются единообразно как визуальная линза поверх активного рендера (не ломая `overlayEnabled` / `overlayMix`).
- **Файлы:**
  - Новый чистый модуль: `src/engines/viewport/presentationLayers.ts` + тесты `presentationLayers.test.ts`
  - `src/components/CanvasStage.tsx` (замена локальных `showRadii`/`showProtractor`/`showArcLabels` на централизованный `layers` prop или контроллер + компактная панель/меню слоёв и пресетов)
  - `src/App.tsx` (хранение `PresentationLayersState` отдельно от `StandSessionState`)
- **Зависимости:** `STG-1` (желательно `STG-2`, но `CARTESIAN_GRID` может быть подключён до или после).
- **Риски регрессии `CP-5.1`:**
  - Потеря существующих DOM-идентификаторов `#toggleRadiiBtn`, `#toggleProtractorBtn`, если на них завязаны внешние проверки/ожидания. Решение: сохранить совместимые кнопки или обёртки для быстрого переключения.
  - Случайное скрытие `School` инструментов во время активного построения. Решение: превью активного инструмента (`schoolPreview`) всегда видно во время жеста.
- **Тесты:**
  - Unit-тесты `presentationLayers.test.ts`: применение всех пресетов (`BASIC`, `ARC_STUDY`, `CHORD_STUDY`, `ANGLE_STUDY`, `FULL`), проверка неизменности `FullGeometryState` (snapshot before === after), проверка отсутствия удаления дочерних/родительских объектов при переключении видимости.
  - `npm run test:cp51`, `npm run test:all`.
- **Критерии приёмки:**
  - Упразднено дублирование `showRadii`/`showProtractor`/`showArcLabels`;
  - Каждый пресет даёт осмысленную учебную фокусировку;
  - После выключения и обратного включения всех слоёв вся сцена (включая School-построения) восстанавливается 1-в-1.
- **Явные исключения из этапа:** не добавлять круговую сетку (`STG-4`) и не менять инспектор (`STG-5`).
- **Условия остановки / отката:** если скрытие слоя ломает dependency recomputation, Undo или `erase` удаляет невидимый объект.

---

## Этап 4 (`STG-4`): Круговая исследовательская сетка (Экспериментальный Feature Toggle)

- **ID:** `STG-4`
- **Приоритет:** `P3` (круговая сетка и инспектор)
- **Польза:** усиливает именно геометрию вписанного в окружность треугольника, визуализируя угловые сектора от центра `O`, кратности углов (`15°/30°/45°/90°`) и радиальные пропорции (`0.25R..R`) для исследовательского режима.
- **Доказательство в коде (`EVIDENCE`):**
  - В `CanvasStage.tsx:346–442` уже реализован внешний транспортир с шагом `10°/30°/90°` в режимах `degrees / radians / fractions`;
  - В `src/utils/canonicalCoordinates.ts` и `testContractGuards.ts` (`GUARD-CANON-01`) зафиксирован инвариант: **полярный угол на окружности `≠` внутренний угол треугольника**.
- **Принцип решения:**
  1. Ввести отдельный **feature toggle** `polarGridEnabled` (слой `POLAR_GRID`, по умолчанию `false`, независимо от внешнего транспортира).
  2. **Явно зафиксировать и отобразить математическую спецификацию углов:**
     - Начало отсчёта (`0°` / `0 рад`): луч `u = 0` на вращающемся диске (`+X` модели с учётом `rotationDeg`);
     - Направление положительного отсчёта: совпадает с направлением роста `u` на диске (CW на экране Canvas, с явной дуговой стрелкой у `0°`, либо чёткой подписью «Полярный угол на диске `φ`»);
     - Нормализация: `[0°, 360°)` / `[0, 2π)` (используя `normalizeAngleDeg` / `normalizeAngleRad` из `src/utils/canonicalCoordinates.ts`);
     - **Жёсткая семантическая разметка:** любые угловые деления сетки подписываются исключительно как полярный/центральный азимут `φ` относительно луча `0°`, **никогда** как внутренний угол треугольника `∠A, ∠B, ∠C`.
  3. Реализация в 2 контролируемых шага:
     - **4a (Радиальные деления):** внутренние полупрозрачные лучи из центра `O` с выбором шага (`15° / 30° / 45° / 90°` + пользовательский положительный шаг `> 0` с ограничением максимального числа лучей `<= 72`).
     - **4b (Концентрические окружности):** вспомогательные окружности внутри/вокруг `C(O, R)` (например, фиксированные доли `0.25R, 0.5R, 0.75R, R` или шаг от `R`), только при сохранении визуальной читаемости хорд и радиусов.
  4. Строго визуальный слой: круговая сетка не участвует в `snapToGeometry` (если не выбран явный режим привязки, иначе это нарушит чистоту классических построений циркулем и линейкой) и не добавляет сущности в `FullGeometryState`.
- **Файлы:**
  - Новый чистый модуль: `src/engines/viewport/polarGrid.ts` + тесты `polarGrid.test.ts`
  - `src/utils/canonicalCoordinates.ts` (переиспользование `normalizeAngleDeg` / `normalizeAngleRad`)
  - `src/components/CanvasStage.tsx` (отрисовка слоя `POLAR_GRID` + feature toggle и селектор шага)
- **Зависимости:** `STG-1` (`ViewportTransform`), `STG-3` (менеджер слоёв).
- **Риски регрессии `CP-5.1`:**
  - Визуальный шум на холсте (концентрические окружности могут визуально сливаться со штриховой окружностью Plane 2 overlay или пользовательскими окружностями School Mode). Решение: низкая непрозрачность, тонкий стиль и по умолчанию `OFF`.
  - Педагогическая путаница между внешним углом на транспортире `φ_A` и внутренним углом `∠A`. Решение: префикс/подпись и раздельный цвет с `INSCRIBED_ANGLES`.
- **Тесты:**
  - Unit-тесты `polarGrid.test.ts`: генерация лучей для `15°/30°/45°/90°` и custom step, защита от `step <= 0`/`NaN`, проверка нормализации `[0°, 360°)` через `canonicalCoordinates.ts`, неизменность `FullGeometryState`.
  - Регрессия: `npm run test:canonical`, `npm run test:contract-guards` (`GUARD-CANON-01`), `npm run test:cp51`, `npm run test:all`.
- **Критерии приёмки:**
  - Читаемо указаны `0°`, направление и единицы;
  - Полярная сетка полностью отключаема одним флагом и не влияет на `ClassicalEngine` / `MatrixEngine` / `Kernel`.
- **Явные исключения из этапа:** не добавлять геометрическое «дотягивание» или авто-доказательство углов треугольника на основе сетки.
- **Условия остановки / отката:** если визуальное наложение ухудшает читаемость School Mode / Plane 2 overlay или возникает путаница полярного и внутреннего углов.

---

## Этап 5 (`STG-5`): Единая синхронизация выбора и инспектор объектов

- **ID:** `STG-5`
- **Приоритет:** `P3` (круговая сетка и инспектор)
- **Польза:** объединяет три разрозненных контура (`CanvasStage` hover, `SchoolObjectInventory`/`SchoolContextPanel` click, `GeometryConfigurationPanel` локальный `expandedRecordId`) в единый синхронный UX исследования конфигурации.
- **Доказательство в коде (`EVIDENCE`):**
  - `src/App.tsx:188, 197`: `selectedSchoolEntityId` и `activeHighlight` живут раздельно; `CanvasStage` не получает `selectedSchoolEntityId`;
  - `src/components/configuration/GeometryConfigurationPanel.tsx:63`: `expandedRecordId` локальный;
  - При этом `configurationProjector.ts`, `schoolKnowledgeResolver.ts` и `FullGeometryState` уже используют общие канонические ID (`O`, `A`, `B`, `C`, `base_circle`, `chord_AB`, `chord_BC`, `chord_CA`, `P1`, `S1`, `L1`, `C1`).
- **Принцип решения:**
  1. Разделить в `App.tsx` (или лёгком selection adapter `src/engines/viewport/selectionSync.ts`):
     - `hoveredHighlight: ActiveHighlight` (transient preview при наведении в таблицах и на холсте);
     - `selectedEntityId: string | null` (устойчивый фокус при клике).
  2. Поддержать двустороннюю синхронизацию по каноническим ID:
     - Клик на холсте в режиме `select` (и в Research, и в School Mode) выбирает вершину `A/B/C`, центр `O`, хорду/отрезок, прямую, окружность или точку `P_k` и выставляет `selectedEntityId`; клик в пустую область сбрасывает выбор (не мешая pan при drag!).
     - Выбор строки/карточки в `SchoolObjectInventory`, `GeometryConfigurationPanel` или таблицах (`TriangleStateTable`, `ArcChordTable`, `RelationMap`) подсвечивает соответствующий объект на `CanvasStage` (и при желании мягко фокусирует строку инспектора).
     - Синхронизировать `expandedRecordId` (управляемый prop `selectedRecordId` / `onSelectRecord`) между обеими вкладками (`config` и `stats`), где смонтирован `GeometryConfigurationPanel` (`App.tsx:793, 854`).
  3. **Граница достоверности:** инспектор берёт **все** факты, координаты, эпистемический статус и связи исключительно из `configurationProjector.ts` (`buildConfigurationView`), `resolveSchoolContext` и `engineResult` — UI не вычисляет и не доказывает новых теорем. Округлённые значения визуально маркируются как округлённые/измеренные, не подменяя ядро.
- **Файлы:**
  - Новый чистый маппер: `src/engines/viewport/selectionSync.ts` (маппинг между `ActiveHighlight` и каноническими entity ID + hit-test helper для `select`) + тесты `selectionSync.test.ts`
  - `src/App.tsx`
  - `src/components/CanvasStage.tsx` (отрисовка persistent selection ring / highlight + click vs drag disambiguation через порог смещения `< 4px`)
  - `src/components/configuration/GeometryConfigurationPanel.tsx` (поддержка controlled selection sync)
  - `src/components/TriangleStateTable.tsx`, `src/components/RelationMap.tsx`, `src/components/ArcChordTable.tsx` (поддержка клика/выделения синхронно с hover)
- **Зависимости:** `STG-1` (единый `modelToScreen` и `PointerEvents` для разделения `click` и `pan/drag`), желательно `STG-3` (не выбирать скрытые слои на холсте).
- **Риски регрессии `CP-5.1`:**
  - Ложный сброс или активация выбора во время drag/pan/rotate: необходимо чётко различать `pointerdown -> pointerup` без смещения (`< 4 px`) от `drag`.
  - Конфликт переключения между `Plane 1` и `Plane 2`: при смене активной плоскости `selectedEntityId`, которого нет в новой плоскости, должен безопасно сбрасываться в `null`.
- **Тесты:**
  - Unit-тесты `selectionSync.test.ts`: маппинг `vertex/side/arc/center <-> entityId`, валидация сброса несуществующего ID при смене `Plane 1 / Plane 2`, проверка неизменности `FullGeometryState`.
  - Регрессия: `npm run test:gcm01`, `npm run test:cp51`, `npm run test:all`.
- **Критерии приёмки:**
  - Hover работает как мгновенный preview, click — как устойчивое выделение;
  - Выбор объекта в инспекторе или списке School Mode подсвечивает его на холсте, и наоборот;
  - Ни один математический расчёт или доказательство не перенесены в UI-компоненты.
- **Явные исключения из этапа:** не добавлять редактирование координат напрямую в инспекторе, не трогать `Kernel`, не внедрять `CP-6`.
- **Условия остановки / отката:** если click-selection мешает перетаскиванию вершин/точек, вызывает рассинхронизацию Plane 1 / Plane 2 или меняет результаты `buildConfigurationView`.

---

## Порядок согласования и запуска

1. Настоящий документ завершает **Фазу A (Аудит и планирование)**.
2. Каждый этап (`STG-0` -> `STG-1` -> `STG-2` -> `STG-3` -> `STG-4` -> `STG-5`) выполняется **строго по одному**, с обязательным прогоном всех проверок (`lint`, `test:kernel`, `test:env`, `test:cp51`, `test:all`, `build`) и ручной верификацией перед открытием следующего этапа.
