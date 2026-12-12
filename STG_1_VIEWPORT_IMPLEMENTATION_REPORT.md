# STG-1: Отчёт о реализации инфраструктуры Viewport (`Geometry Stand`)

**Этап:** `STG-0` (фиксация baseline после `CP-5.1`) + `STG-1` (`STG-1A`, `STG-1B`, `STG-1C`, `STG-1D`)  
**Статус:** Реализовано и верифицировано локальными тестами, typecheck и сборкой; этапы `STG-2..STG-5` и `CP-6` не запускались (ожидание проверки и явного разрешения пользователя).

---

## 1. Что было до изменений (`STG-0` Baseline)

- **Состояние репозитория и VCS:** директория `.git` в рабочем пространстве (`/app/applet`) отсутствует (`ls -la .git`: *No such file or directory*). Фиктивные commit-хеши не создавались; базовое состояние зафиксировано аудиторскими документами `POST_CP5_1_GEOMETRY_STAND_ENGINEERING_AUDIT.md` и `POST_CP5_1_GEOMETRY_STAND_IMPLEMENTATION_ROADMAP.md` и результатами полного прогона проверок до правок `STG-1`.
- **Базовые показатели до правок `STG-1`:**
  - `npm run lint` (`tsc --noEmit`): 0 ошибок
  - `npm run test:kernel`: 74/74 PASS
  - `npm run test:env`: 18/18 PASS
  - `npm run test:cp51`: 13/13 PASS
  - `npm run test:all`: 33/33 скрипта PASS (exit code 0)
- **Координатная архитектура до `STG-1`:**
  - Холст `#interactiveCanvas` в `src/components/CanvasStage.tsx` жёстко приводился к квадрату `Math.min(w, h)` при наблюдении `ResizeObserver` за `containerRef`, при этом `centerX = width / 2` использовался и для плавающих pill-бейджей дуг, что при прямоугольном контейнере вызывало рассинхронизацию позиций.
  - В `CanvasStage.tsx` существовали дублирующие локальные проекторы `getScreenPos` и `getOverlayPos` наряду с каноническими `modelToScreen` / `screenToModel` в `src/engines/constructionCore.ts`.
  - Отсутствовали панорамирование (Pan), масштабирование к курсору (Zoom-at-cursor), `AutoFit`, отсечение бесконечных прямых по области видимости (использовалось фиксированное удлинение `ext = 2000/3000`) и `setPointerCapture` / `pointercancel`.
  - Анализ `src/engines/geometryHistory.ts` (`areGeometryStatesEqual`, строки 92–145): сравнение состояний работает строго в пространстве модели (`pointsU`, `R`, `points`, `segments`, `lines`, `circles`) с допуском `1e-4` и **не зависит от экранного масштаба, zoom или pan**. Пороги `1e-4` в `geometryHistory.ts` намеренно оставлены без изменений во избежание регрессии `test:ux01` и `CP-5.1`.

---

## 2. Какие файлы созданы и изменены

### Созданы
1. `src/engines/viewport/viewportTransform.ts` — чистый детерминированный модуль `ViewportTransform`, изоляции `ViewportState`, pan/zoom-at-cursor/AutoFit и аналитического clipping бесконечных прямых.
2. `src/engines/viewport/pointerGesture.ts` — чистый контроллер жизненного цикла `PointerEvent` (`setPointerCapture`, `releasePointerCapture`, `pointercancel`, drag за пределами canvas и 2-пальцевый pinch-to-zoom).
3. `src/engines/viewport/tests/viewportTransform.test.ts` — набор модульных и контрактных тестов `STG-1` (9 сценариев).
4. `STG_1_VIEWPORT_IMPLEMENTATION_REPORT.md` — настоящий отчёт.

### Изменены
1. `src/components/CanvasStage.tsx` — переход на единый `ViewportTransform`, прямоугольный `ResizeObserver` на `stageWrapperRef`, Pan/Zoom-at-cursor/AutoFit, панель управления viewport (`zoomOut`, `resetViewport`, `zoomIn`, `autoFit`), `clipInfiniteLineToViewport`, Pointer Events с `setPointerCapture` и `pointercancel`, пересчёт плавающих arc-бейджей и School hit-testing через `transform`.
2. `src/components/school/SchoolModeWrapper.tsx` — добавлен параметр `pixelsPerModelUnit` и функция `pxToModelDist` для разделения экранных порогов интерактивного snapping/hit-testing и математических допусков модели (`CP-5.1`).
3. `src/App.tsx` — состояние `viewport: ViewportState` поднято в `StandAppContent` (сохраняется при переключении `Research <-> School`, сбрасывается в `DEFAULT_VIEWPORT_STATE` при `handleReset` и `handleLoadProjectState`, не попадает в `FullGeometryState` и `StandSessionState`).
4. `src/i18n/ru.ts`, `src/i18n/en.ts`, `src/i18n/uk.ts` — добавлены 6 ключей локализации для элементов управления и подсказок viewport (`canvas.viewportZoomIn`, `canvas.viewportZoomOut`, `canvas.viewportReset`, `canvas.viewportAutoFit`, `canvas.viewportAutoFitLabel`, `canvas.viewportPanHint`).
5. `package.json` — добавлен скрипт `"test:viewport"` и включён в `"test:all"`.

---

## 3. Какие функции созданы, изменены или удалены

- **Удалены из `src/components/CanvasStage.tsx`:**
  - `getScreenPos` (локальный дублирующий проектор базовых вершин).
  - `getOverlayPos` (локальный дублирующий проектор overlay Plane 1 / Plane 2).
- **Созданы в `src/engines/viewport/viewportTransform.ts`:**
  - Константы и типы: `MIN_VIEWPORT_ZOOM = 0.2`, `MAX_VIEWPORT_ZOOM = 20.0`, `DEFAULT_VIEWPORT_STATE`, `ViewportState`, `ViewportSize`, `ViewportTransform`.
  - Функции преобразования и навигации: `clampViewportZoom`, `sanitizeViewportState`, `computeBaseFitRadius`, `createViewportTransform`, `viewportModelToScreen`, `viewportScreenToModel`, `viewportCircleParamToScreen`, `viewportDistanceModelToScreen`, `viewportDistanceScreenToModel`, `panViewport`, `zoomViewportAtScreenPoint`, `computeAutoFitViewport`, `clipInfiniteLineToViewport`.
- **Созданы в `src/engines/viewport/pointerGesture.ts`:**
  - `createPointerGestureSession`, `acquirePointerCapture`, `releaseAcquiredPointerCapture`, `registerPointerDown`, `updatePointerMove`, `finishPointerInteraction`.
- **Созданы / изменены в `src/components/school/SchoolModeWrapper.tsx`:**
  - Добавлен helper `pxToModelDist(px, pixelsPerModelUnit)` и расширены `handlePointerDown` / `handlePointerMove` опциональным параметром `pixelsPerModelUnit`.
- **Обновлены в `src/components/CanvasStage.tsx`:**
  - Обработчики `<canvas>` переведены с Mouse Events на Pointer Events (`handleCanvasPointerDown`, `handleCanvasPointerMove`, `finalizeCanvasPointer` для `onPointerUp` и `onPointerCancel`, `handleCanvasPointerLeave`), добавлен non-passive обработчик `wheel` и кнопки `handleZoomByFactor`, `handleResetViewport`, `handleAutoFit`.

---

## 4. Как устроен единый `ViewportTransform`

1. **Разделение слоёв (`GeometryState ≠ ViewportState ≠ PresentationState`):**
   - `ViewportState` (`{ zoom, panX, panY }`) хранится отдельно в `App.tsx` и никогда не записывается в `FullGeometryState`, `GeometryHistory` или `StandSessionState`.
2. **Единый источник координатной истины:**
   - `createViewportTransform(size, R, rotationRad, viewport)` вычисляет базовый радиус вписывания `baseRadius = Math.max(40, Math.min(width, height) * 0.35)`, эффективный радиус `renderRadius = baseRadius * zoom`, единый изотропный масштаб `pixelsPerModelUnit = renderRadius / R` (`scaleX === scaleY`), и экранные координаты центра `(centerX, centerY) = (width / 2 + panX, height / 2 + panY)`.
   - `viewportModelToScreen` и `viewportScreenToModel` напрямую делегируют вычисления в канонические `modelToScreen` и `screenToModel` из `src/engines/constructionCore.ts`.
   - Вершины основного треугольника, overlay Plane 1 / Plane 2 и плавающие pill-метки дуг используют `viewportCircleParamToScreen` поверх того же `viewportModelToScreen`, что гарантирует отсутствие расхождений между canvas-отрисовкой, HTML-оверлеем и pointer hit-testing.

---

## 5. Как реализованы Pan, Zoom и AutoFit (и `ResizeObserver` / Clipping)

- **Pan (`panViewport`):**
  - В экранных пикселях линейно смещает `panX += dx`, `panY += dy`. В `CanvasStage.tsx` запускается при перетаскивании пустой области canvas (левая кнопка мыши) либо при нажатии средней кнопки мыши / `Alt + drag`, не конфликтуя с перетаскиванием вершин `A/B/C`, кольца вращения и точек School Mode.
- **Zoom-at-cursor (`zoomViewportAtScreenPoint`):**
  - Вычисляет модельную точку `anchorModel = viewportScreenToModel(screenAnchor, before)` до изменения `zoom`, ограничивает `nextZoom = clampViewportZoom(zoom * factor)` в конечном положительном диапазоне `[0.2, 20.0]`, и пересчитывает `(panX, panY)` так, чтобы `anchorModel` снова проецировался ровно в `screenAnchor`.
  - Подключён через non-passive `wheel` listener, кнопки `+`/`-` (`1.25x` / `1/1.25x`), кнопку сброса `100%` (`DEFAULT_VIEWPORT_STATE`) и 2-пальцевый pinch-to-zoom.
- **AutoFit (`computeAutoFitViewport`):**
  - Строит ограничивающий прямоугольник в повёрнутой системе координат по всем точкам и окружностям активного `FullGeometryState` и (при включённом Overlay) `overlayPlane1State` / `overlayPlane2State` (бесконечные прямые учитываются по опорным точкам без взрыва границ), масштабирует изотропно под фактическую ширину/высоту контейнера с отступом `paddingPx` и центрирует фигуру.
- **`ResizeObserver` и прямоугольный canvas:**
  - `ResizeObserver` наблюдает за `stageWrapperRef`, выставляет фактические прямоугольные `width × height` (`>= 240 px`) с учётом `devicePixelRatio` (`ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`), сохраняя круги истинными окружностями за счёт `scaleX === scaleY`.
- **Отсечение бесконечных прямых (`clipInfiniteLineToViewport`):**
  - Параметрический алгоритм Ляна–Барски обрезает бесконечные прямые (построенные прямые и preview-линии параллельности/перпендикулярности/прямой) точно по расширенному прямоугольнику видимости `[-8, width + 8] × [-8, height + 8]`, устраняя обрыв прямых при сильном Pan/Zoom.

---

## 6. Как обеспечена совместимость с существующими взаимодействиями

- **Pointer Events и Capture:** при `onPointerDown` вызывается `registerPointerDown` -> `canvas.setPointerCapture(pointerId)`. Перетаскивание вершин `A/B/C`, точек School Mode, диска поворота и Pan продолжается без потери захвата даже при выходе курсора за границы canvas; `onPointerUp` и `onPointerCancel` вызывают `finalizeCanvasPointer` -> `releaseAcquiredPointerCapture` и гарантированно сбрасывают `draggingMode`. При активном drag уход курсора (`onPointerLeave`) не срывает захват.
- **Экранные пороги vs допуски модели:** `CanvasStage.tsx` передаёт `transform.pixelsPerModelUnit` в `SchoolModeWrapper.tsx`, где `pxToModelDist` переводит фиксированный экранный порог в модельные единицы для текущего масштаба и `R` (а `minCircleR = Math.max(1e-12, geometryState.R * 1e-6)`). Математические предикаты `isPointOnCircle` и `getCircleMembershipTolerance` в `geometryIntersections.ts`, а также `geometryHistory.ts`, не изменялись.

---

## 7. Какие тесты выполнены и их результаты

Все команды выполнены после финальной правки кода и сборки:

| Проверка | Команда | Результат |
|---|---|---|
| Тесты Viewport `STG-1` (9 сценариев) | `npm run test:viewport` | **9/9 PASS** |
| TypeScript check | `npm run lint` (`tsc --noEmit`) | **0 ошибок** |
| Production build (Vite) | `npm run build` | **Успешно (`dist/` собран)** |
| Applet compile & lint | `compile_applet` + `lint_applet` | **Build succeeded / 0 ошибок** |
| Математическое ядро | `npm run test:kernel` | **74/74 PASS** |
| Контрактные тесты среды | `npm run test:env` | **18/18 PASS** |
| Регрессия `CP-5.1` (вкл. проверку отсутствия `fs` в `dist/assets`) | `npm run test:cp51` | **13/13 PASS** |
| Полный прогон всех скриптов | `npm run test:all` | **34/34 скрипта PASS (exit code 0)** |

Покрытие в `src/engines/viewport/tests/viewportTransform.test.ts`:
- Обратимость `modelToScreen` ↔ `screenToModel` при `R = 1e-6..1e8`, поворотах и прямоугольных размерах (`1024×420`, `320×840`).
- Изотропность (`scaleX === scaleY`) и сохранение постоянства экранного радиуса окружности на `1200×360`.
- Инвариант `zoomViewportAtScreenPoint` (точка модели под курсором остаётся неподвижной) и ограничение `[MIN_VIEWPORT_ZOOM, MAX_VIEWPORT_ZOOM]`.
- Линейность `panViewport` без мутации `FullGeometryState`.
- `computeAutoFitViewport` для базовой окружности, удалённых построений, бесконечных прямых и `Plane 2` overlay в прямоугольном контейнере `960×420`.
- Адаптация `createViewportTransform` при изменении размеров без мутации математической модели.
- Жизненный цикл `pointerGesture.ts`: `setPointerCapture`, сохранение координат за пределами canvas `(-120, 950)`, 2-пальцевый pinch-zoom, корректный `releasePointerCapture` при `pointercancel` и `pointerup`.
- Аналитическое отсечение прямых `clipInfiniteLineToViewport`.
- Независимость `GeometryHistory`, `ClassicalEngine`, `MatrixEngine`, `standSessionController` и допусков `CP-5.1` (`isPointOnCircle`) от `ViewportState`.

---

## 8. Какие проблемы остались

1. **Визуальная ручная проверка в интерактивном браузере:** автоматизированы чистые математические, контрактные и pointer-lifecycle тесты без headless Chromium; живое поведение колеса мыши/тачпада (`wheel`), плавность Pan/Zoom при вращении протрактора и отображение при ресайзе панелей следует проверить вручную в открытом окне стенда.
2. **Открытый вопрос по внешней истории правок:** `.git` в рабочем пространстве отсутствует, поэтому сопоставление с внешним GitHub-диффом (`OPEN QUESTION`) в локальном контейнере невыполнимо.
3. **Замечание по микромасштабу (`1e-4` в `geometryHistory.ts`):** порог `1e-4` в `areGeometryStatesEqual` преднамеренно сохранён для стабильности Undo (`test:ux01` / `CP-5.1`). На сверхмалых масштабах (`R < 1e-4`) сравнение координат в истории Undo грубеет — масштабно-зависимый порог можно рассмотреть отдельной задачей при явном согласовании.
4. **Функции следующих этапов:** декартова сетка (`STG-2`), менеджер слоёв и пресеты (`STG-3`), полярная сетка (`STG-4`) и синхронизация с инспектором (`STG-5`) сознательно не реализованы до отдельного разрешения.

---

## 9. Подтверждение сохранения `CP-5.1` и запрещённых контуров

- `src/kernel/` — **не изменялся** (`74/74 PASS`).
- `src/environment/` и `HeadlessGeometrySession` — **не изменялись** (`18/18 PASS`).
- `src/engines/giem/` (изоляция Level C) — **не изменялся** и не подключался к ядру/сессии.
- Классификация и локализация `S1–S4` / `CP-4` — **не изменялись**.
- Все 13 регрессионных сценариев `CP-5.1` (допуски окружностей, вырожденные треугольники, независимость `Plane 1 / Plane 2`, раздельный Undo + блокировка `FIXED`, распространение `R != 100`, отсутствие Node `fs` в клиентской сборке `dist/assets`) — **пройдены (13/13 PASS)**.
- Режим `CP-6` — **не затрагивался**.

---

## 10. Что необходимо сделать перед переходом к `STG-2`

1. Ознакомиться с изменениями `STG-1` и при необходимости выполнить короткую ручную проверку в окне стенда:
   - колесо мыши (Zoom-at-cursor по краям и центру);
   - Pan пустой областью canvas и кнопкой `AutoFit` / сбросом `100%`;
   - перетаскивание вершин `A`, `B`, `C` с выходом курсора за край холста при зуме != `100%`;
   - построение и snapping в `School Mode` при `zoom = 200%+` и `50%`.
2. Явно подтвердить завершение `STG-1` и выдать авторизацию на следующий этап (`STG-2` — декартова координатная сетка).
