# CP-5.1 — FINAL REPAIR REPORT (ai-geometry-skill 2D)

**Дата:** 2026-12-11  
**Статус:** ЗАВЕРШЕНО (все целевые дефекты CP-5.1 устранены, регрессионный и обязательный контур проверок пройдены на 100%)

---

## 1. Исполнительное резюме

Этап **CP-5.1** довёл до стабильного и математически корректного рабочего состояния графический геометрический стенд `ai-geometry-skill 2D` без нарушения базовой архитектуры:

- **Единая истина геометрии («One Geometry, Many Clients»):** `src/kernel/`, `CANONICAL_GRAPH`, `HeadlessGeometrySession`, классификация `S1–S4`, результаты `CP-4` и Level C изоляция `GIEM` сохранены без изменений.
- **Функции CP-6** (`SIMILAR_TO`, `RATIO_EQUAL`, динамические пересечения) намеренно не начинались.
- **Устранён критический дефект Undo в `standSessionController.ts`:** выявлено и исправлено, что `withActivePlaneUpdate` и `commitStandDrag` передавали `prevGeoState` вместо `nextGeoState` / `currentGeoState` в `pushHistoryState(...)`, из-за чего история отката на Plane 1 и Plane 2 не пополнялась при командах конструирования и завершении перетаскивания.
- **Очищен клиентский bundle:** из `dist/assets/` полностью исключён `__vite-browser-external:fs` (в клиентской сборке остались только `index-*.js` и `index-*.css`).

---

## 2. Раскрытие использования Atlas Engineering Patterns

> **Честное раскрытие:** В данной среде исполнения внешние инструменты / MCP-сервер **Atlas Engineering Patterns** и локальные файлы Atlas отсутствуют (проверено поиском по рабочему пространству и доступным инструментам). Соответственно, аудит и исправления CP-5.1 выполнены на основе прямого анализа исходного кода, формальных геометрических инвариантов и детерминированного регрессионного тестирования (`testCp51Regression.ts`). Никакие несуществующие вызовы Atlas не имитировались и не заявляются.

---

## 3. Устранённые дефекты (по категориям)

### Категория A — `onCircle`, `snapToGeometry` и привязка к окружностям
- **`src/engines/constructionCore.ts`:**
  - `findMatchingCircleForPoint` проверяет **все** зарегистрированные окружности в `state.circles` по их фактическому центру и радиусу через единый допуск `isPointOnCircle`.
  - `snapToGeometry` привязывается только к существующим точкам и зарегистрированным окружностям в `state.circles`; удалён ошибочный fallback на фантомную окружность `(0, 0) / state.R` при пустом `state.circles`.
  - Команды `ADD_POINT`, `ADD_CIRCLE`, `MOVE_POINT`, `SYNC_BASE_POINTS` отклоняют нечисловые (`NaN` / `±Infinity`) координаты, сохраняют явный `onCircle: false` даже для точки на границе окружности и принудительно сбрасывают ложный `onCircle: true` с очисткой `u` для точек вне окружности.
- **Связанные потребители:** унифицированы проверки принадлежности окружности в `src/engines/configuration/semanticRelation.ts`, `src/engines/research/derivedRelations.ts`, `src/components/school/reference/schoolFactExtractor.ts`, `src/engines/semantic/semanticCommandExecutor.ts`.

### Категория B — Численная устойчивость и вырожденные конфигурации (`degenerate`)
- **`src/types.ts`, `src/engines/geometryState.ts`, `src/engines/classicalEngine.ts`, `src/engines/matrixEngine.ts`, `src/engines/temporalObserver.ts`, `src/engines/invariants.ts`:**
  - Добавлен класс треугольника `'degenerate'` (`TriangleClass`), флаги `isDegenerate`, `anglesValid`, `degeneracyReason`.
  - Внедрена масштабно-нормированная (`scaleMax`) защита в формуле теоремы косинусов, формуле Герона, вычислении углов и классификации (устранены ложные `right`-треугольники, `NaN` и деление на ноль на микро-/макромасштабах `R = 1e-8 .. 1e10` и при совпадающих/коллинеарных вершинах).
- **UI-индикация вырождения и локализация:**
  - `src/i18n/ru.ts`, `src/i18n/en.ts`, `src/i18n/uk.ts` (ключ `canvas.centerDegenerate`).
  - `src/components/TopologicalClassCard.tsx`, `src/components/TriangleStateTable.tsx`, `src/components/RelationMap.tsx`, `src/components/ArcChordTable.tsx`, `src/components/FreezeCard.tsx`, `src/components/EngineBenchmarkPanel.tsx`, `src/components/InteractiveTextbook.tsx` — при `!anglesValid` / `'degenerate'` отображаются явные маркеры вырождения и `—` вместо фиктивных углов `0.0°` или ложной суммы `180° ✓`.

### Категория C — Единая политика масштабно-зависимых допусков
- **`src/engines/geometryIntersections.ts`:**
  - Введены `GEOMETRY_MIN_ABSOLUTE_TOLERANCE = 1e-12`, `getScaleAwareTolerance`, `getPointCoincidenceTolerance`, `getCircleMembershipTolerance`, `isPointOnCircle`, `isFinitePoint2D`.
  - Усилены `intersectCircleCircle`, `pointToLineDistance`, `projectPointToLine`, `intersectLineCircle`, `intersectLineSegment`, `intersectLineLine` и предпросмотр пересечений (защита от `0/0`, вырожденных сегментов нулевой и микро-длины, касательных с плавающей ошибкой).

### Категория D — Синхронизация активного радиуса `R`, Canvas и контроллера сессии
- **`src/App.tsx`:** заменён жёстко зашитый `const R = 100` на `DEFAULT_R = 100` для начальной инициализации и динамический активный радиус `R` из `geometryState.R`.
- **`src/engines/research/standSessionController.ts`:** в `withActivePlaneUpdate` и `commitStandDrag` учтено изменение `R` (`prevGeoState.R !== nextGeoState.R`) при обновлении baseline и фиксации изменений.
- **`src/components/CanvasStage.tsx`:** добавлена защита `safePropR` в `findRemovableObjectAtScreen` и `CanvasStage`, null-безопасный `renderGeometryState` с корректным масштабированием радиуса наложения при отличии `geomState.R` и пунктирной опорной окружностью, а также визуализация вырожденного состояния (`#E11D48`, `#centerStatusBadge`).

### Категория E — Исключение Node `fs` из браузерной сборки
- **`src/kernel/research/researchFindingPersistence.ts` и `src/kernel/research/researchFindingPersistence.browser.ts`:** разделена Node-реализация атомарного JSONL-хранения и браузерная заглушка без импорта `fs`.
- **`src/kernel/research/researchFindingStore.ts`:** переведён с динамического `await import('fs')` на `./researchFindingPersistence`.
- **`vite.config.ts`:** настроен alias `/^.*researchFindingPersistence(\.ts)?$/` → `src/kernel/research/researchFindingPersistence.browser.ts`, полностью удаливший `__vite-browser-external:fs` из `dist/assets/`.

### Категория F — Изоляция Plane 1 / Plane 2, по-плоскостной Undo и защита `FIXED`
- **`src/engines/research/standSessionController.ts`:** исправлена передача `nextGeoState` (в `withActivePlaneUpdate`) и `currentGeoState` (в `commitStandDrag`) в `pushHistoryState(...)` вместо `prevGeoState`. Подтверждена работа Undo на Plane 1 и Plane 2, изоляция их `pointsU`, конструкций и радиусов `R`, а также блокировка изменений и Undo при `plane2Lifecycle === 'FIXED'`.

---

## 4. Список изменённых и добавленных файлов

### Изменённые файлы
- `package.json` (добавлены `test:cp51` и включение в `test:all`)
- `vite.config.ts`
- `src/App.tsx`
- `src/types.ts`
- `src/engines/geometryIntersections.ts`
- `src/engines/constructionCore.ts`
- `src/engines/geometryState.ts`
- `src/engines/classicalEngine.ts`
- `src/engines/matrixEngine.ts`
- `src/engines/temporalObserver.ts`
- `src/engines/invariants.ts`
- `src/engines/configuration/semanticRelation.ts`
- `src/engines/research/derivedRelations.ts`
- `src/engines/research/standSessionController.ts`
- `src/engines/semantic/semanticCommandExecutor.ts`
- `src/components/school/reference/schoolFactExtractor.ts`
- `src/components/CanvasStage.tsx`
- `src/components/TopologicalClassCard.tsx`
- `src/components/TriangleStateTable.tsx`
- `src/components/RelationMap.tsx`
- `src/components/ArcChordTable.tsx`
- `src/components/FreezeCard.tsx`
- `src/components/EngineBenchmarkPanel.tsx`
- `src/components/InteractiveTextbook.tsx`
- `src/i18n/ru.ts`
- `src/i18n/en.ts`
- `src/i18n/uk.ts`
- `src/kernel/research/researchFindingStore.ts`

### Добавленные файлы
- `src/kernel/research/researchFindingPersistence.ts`
- `src/kernel/research/researchFindingPersistence.browser.ts`
- `src/engines/tests/testCp51Regression.ts`
- `CP5_1_FINAL_REPAIR_REPORT.md`

---

## 5. Результаты регрессионного набора CP-5.1 (`npm run test:cp51`)

Все **13/13** сценариев в `src/engines/tests/testCp51Regression.ts` пройдены:

1. **Scenario 1 PASS:** Точка вблизи окружности (вне допуска) не получает ложный `onCircle: true`.
2. **Scenario 2 PASS:** Привязка и определение `onCircle` на нецентральной окружности (центр вне `(0, 0)`).
3. **Scenario 3 PASS:** Выбор ближайшей окружности среди нескольких окружностей с разными центрами и радиусами.
4. **Scenario 4 PASS:** При пустом `state.circles = {}` отсутствует fallback на фантомную окружность `(0, 0) / state.R`.
5. **Scenario 5 PASS:** Явный ложный `onCircle: true` отклоняется (`onCircle = false`, `u = undefined`).
6. **Scenario 6 PASS:** Явный `onCircle: false` сохраняется даже для точки на границе окружности.
7. **Scenario 7 PASS:** Совпадающие вершины и `NaN`/`±Infinity` входы корректно дают `'degenerate'` без `NaN` и без ложных `right`-классификаций.
8. **Scenario 8 PASS:** Нулевые и микросегменты не вызывают деления на ноль в проекциях и пересечениях.
9. **Scenario 9 PASS:** Численная стабильность на микро- (`R = 1e-8 .. 1e-6`) и макромасштабах (`R = 1e8 .. 1e10`).
10. **Scenario 10 PASS:** Полная изоляция Plane 1 и Plane 2, включая различные значения радиуса `R` (`100` vs `240`).
11. **Scenario 11 PASS:** По-плоскостной Undo, коммит перетаскивания (`commitStandDrag`) и блокировка записи/Undo в режиме `FIXED`.
12. **Scenario 12 PASS:** Корректное распространение активного `R != 100` (`R = 250 -> 320`) в `SYNC_BASE_POINTS`, `ClassicalEngine` и `MatrixEngine`.
13. **Scenario 13 PASS:** Браузерная заглушка `researchFindingPersistence.browser.ts` и собранный `dist/assets/` не содержат импортов и externalized-ссылок на `fs`.

---

## 6. Результаты обязательной верификации

| Команда | Результат | Подтверждённый вывод |
| :--- | :--- | :--- |
| `npm run test:kernel` | **PASS** (exit 0) | Phase 1–3C (включая `researchFindingStore.test.ts`) + **74/74** Autonomous Kernel Tests |
| `npm run test:env` | **PASS** (exit 0) | **18/18** Verification Stand Contract Tests |
| `npm run test:cp51` | **PASS** (exit 0) | **13/13** CP-5.1 Regression Scenarios |
| `npm run test:all` | **PASS** (exit 0) | Все **33** тест-скрипта проекта пройдены подряд без единого сбоя |
| `npm run lint` | **PASS** (exit 0) | `tsc --noEmit` без ошибок |
| `npm run build` | **PASS** (exit 0) | `vite build` (1759 модулей) успешен; в `dist/assets/` только `index-C_n3ravV.js` и `index-Dxwv4Vmf.css` (0 чанков `*browser-external*` / `*_fs*`) |

---

## 7. Ограничения и элементы вне рамок CP-5.1

- Предупреждение Vite о размере основного JS-чанка (`> 500 kB`) относится к неразделённому бандлу приложения и не связано с утечками Node-зависимостей; разбивка чанков не входила в рамки CP-5.1.
- Функциональность следующего этапа **CP-6** (`SIMILAR_TO`, `RATIO_EQUAL`, динамические пересечения как объекты графа) намеренно не затрагивалась.
