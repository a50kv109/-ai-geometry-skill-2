# GEOMETRY STAND EXTRACTION AUDIT
## AI Geometry Skill (`ai-geometry-skill`) → Independent Geometry Stand (`geometry-reasoning-stand`)

**Дата аудита:** 2026-12-12  
**Режим:** Read-Only Architectural Preparation Audit (исходный код, файлы, `src/kernel/`, `CP-4`, `CP-5.1`, `S1–S4`, `GIEM Level C` не изменялись; репозитории не создавались; `CP-6` не начинался).  
**Базовый снимок:** 334 файла в рабочей директории (208 модулей `.ts`/`.tsx`/`.js`), 38/38 проходящих тест-скриптов `npm run test:all`, `tsc --noEmit` = 0 ошибок, `vite build` = OK, статус `POST-STG-5` = **CONDITIONAL PASS** (5 открытых дефектов `DEF-01`..`DEF-05`, браузерная проверка в контейнере не проводилась).

---

## 1. Вывод аудита и выявленная двойственность

Текущий репозиторий `ai-geometry-skill` фактически содержит **два самостоятельных программных продукта** с разной аудиторией и жизненным циклом:

1. **`AI Geometry Skill`** — headless-инструмент детерминированной геометрической верификации для ИИ-агентов (`HeadlessGeometrySession`, `src/kernel/`, `src/environment/`, `GSA/PGS-2D`, `GIEM Level C`, `SKILL.md`, `skill.manifest.json`). На уровне зависимостей **не содержит ни одного импорта React, Vite, Tailwind или DOM** (`0` внешних UI-зависимостей).
2. **`Geometry Stand` (`Circle Triangle Stand`)** — интерактивная React/Canvas-лаборатория для человека (`src/App.tsx`, `CanvasStage`, `STG-1..STG-5` Viewport/Grid/Layers/CircularGrid/SemanticIdentity/EntityInspector, таблицы, School Mode, Plane 1/Plane 2).

Механическое копирование (Remix) недопустимо: статический анализ реальных импортов показывает, что **41 файл** в проекте (около **32–33 общих геометрических и проекционных модулей** плюс **8 файлов утечки в `src/kernel/`**) используются обеими системами одновременно. При простом копировании математические модели, допуски `ε = 10^-4`, солверы и верификатор `PGS-2D` начнут расходиться.

---

## 2. Инвентаризация проекта по реальным границам использования

Классификация выполнена не по именам директорий, а по **реальному графу достижимости импортов** от точек входа:
- Точка входа Stand UI: `src/main.tsx` → достигает **108 файлов**.
- Точки входа Skill Core: `src/headless/HeadlessGeometrySession.ts`, `src/headless/index.ts`, `src/environment/GeometryEnvironment.ts`, `src/kernel/*` (non-test), `src/adapters/schematic-reasoning/observationAdapter.ts`, `src/tools/verifyTransition.ts` → достигают **56 файлов** (+ 6 модулей `GIEM Level C` + 6 модулей `experimental/spectral`).
- Фактическое пересечение (`standReach ∩ skillCoreReach`): **41 файл**.

### 2.1 Категория A — AI Geometry Skill (принадлежит `ai-geometry-skill`)

| Подсистема | Файлы и пути | Назначение и зависимости |
|---|---|---|
| **Headless Runtime (Canonical API)** | `src/headless/HeadlessGeometrySession.ts`, `src/headless/types.ts`, `src/headless/index.ts` | Каноническая точка входа ИИ-агентов. Зависит только от Category C (`Shared`) и Pure Node/TS. `0` UI-зависимостей. |
| **Geometry Kernel (Ядро доказательств)** | `src/kernel/canonicalPaths.ts`, `navigator.ts`, `consistencyEngine.ts`, `factIdentity.ts`, `hostAdapter.ts`, `types.ts`, `exploration/runner.ts` | Детерминированный вывод и проверка маршрутов теорем. Запрещено изменять/копировать в Stand. |
| **Kernel Research Ledger & Graph** *(см. §3.2 о развязке!)* | `src/kernel/research/researchFinding.ts`, `researchFindingManager.ts`, `researchFindingStore.ts`, `researchFindingPersistence.ts` (`fs`), `researchFindingPersistence.browser.ts`, `researchAttention.ts`, `researchSurface.ts`, `src/kernel/geometryGraph/geometryGraphCore.ts`, `researchPipeline.ts` | Исследовательский реестр находок и политик внимания. Использует Node `fs` в `researchFindingPersistence.ts`. |
| **Legacy Verification Environment** | `src/environment/GeometryEnvironment.ts`, `src/environment/types.ts` | Исторический фасад для контрактных тестов `test:env` (`18/18`). |
| **Verification Tools & Adapters** | `src/tools/verifyTransition.ts`, `src/adapters/schematic-reasoning/observationAdapter.ts`, `adapters/generic/README.md`, `src/engines/verifierService.ts`, `src/utils/canonicalCoordinates.ts` | Гомографический адаптер наблюдений, верификация переходов и макросов, канонические координаты Layer A/B/C. |
| **GIEM v0.1 (Level C Isolation)** | `src/engines/giem/bridges/BigIntNumberBridge.ts`, `contracts/types.ts`, `generators/PythagoreanTripleGenerator.ts`, `invariants/RightTriangleCircumcenter.ts`, `invariants/TriangleAreaInvariant.ts`, `utils/gcd.ts`, `tests/*` (3 теста) | Алгебраическая генерация и аудит инвариантов. Строгая изоляция Level C. |
| **Experimental Spectral (Headless)** | `src/experimental/spectral/Fourier.ts`, `FourierV2.ts`, `cli_research.ts`, `run_experiment.ts`, `verify_fourier.ts`, `test_fourier_v2.ts`, `task.json`, `task_circle.json` | Автономные спектральные эксперименты (без TSX UI). |
| **Манифесты, схемы, скрипты, примеры** | `SKILL.md`, `skill.manifest.json`, `schemas/skill.manifest.schema.json`, `API.md`, `AI_TRAINING_AND_RESEARCH_PERMISSION.md`, `SECURITY.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `RELEASE_NOTES_v1.0.0.md`, `LICENSE`, `scripts/*` (4 файла), `examples/*` (3 файла), `tests/fixtures/triangle-basic.pgs.json` | Контракты, аудит возможностей (`capability-audit.ts`), примеры для агентов. |
| **Документация Skill** | `README.md`, `AGENTS.md`, `ARCHITECTURE.md`, `docs/*` (вкл. `docs/verification/*`, `docs/patterns/*`, `docs/experimental/*`, `docs/archive/*`) | Спецификации `SKILL_CONTRACT`, `GSA_SPECIFICATION`, `GIEM_V01_SPECIFICATION`, `CANONICAL_GEOMETRY_COORDINATES_AND_INVARIANTS`. |
| **Тесты Skill** | `src/kernel/tests/*` (9 файлов), `src/environment/tests/runEnvironmentContractTests.ts`, `src/headless/tests/*` (4 файла), `src/tools/tests/testVerifyTransition.ts`, `src/utils/tests/canonicalCoordinates.test.ts`, `src/adapters/schematic-reasoning/observationAdapter.test.ts` | Тесты ядра (`74/74`), контрактов среды (`18/18`), headless guards (`48 checks`), гомографии (`19 checks`). |

### 2.2 Категория B — Geometry Stand (подлежит выделению в `geometry-reasoning-stand`)

| Подсистема | Файлы и пути | Назначение и статус |
|---|---|---|
| **Точка входа и оболочка GUI** | `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `vite.config.ts`, `.env.example` *(общий шаблон)* | React 19 SPA, split-рабочая область, управление режимами `research`/`school`. |
| **UI-компоненты (`src/components/`)** | `CanvasStage.tsx`, `EntityInspectorCard.tsx`, `TriangleStateTable.tsx`, `ArcChordTable.tsx`, `RelationMap.tsx`, `TopologicalClassCard.tsx`, `EngineBenchmarkPanel.tsx`, `FreezeCard.tsx`, `InteractiveTextbook.tsx`, `LearningGuide.tsx`, `SimilarityReferenceSection.tsx`, `ErrorBoundary.tsx`, `LanguageSwitcher.tsx`, `aam/AAMGatewayPanel.tsx`, `configuration/GeometryConfigurationPanel.tsx`, `configuration/PgsPassportView.tsx`, `layout/WorkspaceSplitter.tsx`, `project/ProjectMenu.tsx`, `research/*` (4 файла), `school/*` (9 файлов) | Итого **29 UI-компонентов**. Импортируются только внутри Stand. |
| **STG-1 – STG-5 Viewport & Views Engine** | `src/engines/viewport/viewportTransform.ts`, `pointerGesture.ts`, `cartesianGrid.ts`, `semanticLayers.ts`, `circularGrid.ts`, `semanticIdentity.ts`, плюс 5 тестов в `src/engines/viewport/tests/` | Проекции экрана, сетки, слои, единая идентичность `SemanticId`, инспектор. **100% Stand-специфично.** |
| **Stand Engines & Dual Solvers** | `src/engines/classicalEngine.ts`, `src/engines/matrixEngine.ts`, `src/engines/geometryHistory.ts` | Классический/матричный солверы вписанного треугольника и стек Undo (не используются в `HeadlessGeometrySession` или `kernel`). |
| **Stand Multi-Plane Session & Snapshot** | `src/engines/research/standSessionController.ts`, `sessionDispatcher.ts`, `pgsPlane2Adapter.ts`, `dynamicExperiment.ts`, `researchSnapshot.ts`, `src/engines/research/index.ts` | Контроллер Plane 1/2, Overlay Lens, динамический UI-эксперимент. |
| **Project Save/Load & Serializers** | `src/engines/project/projectSerializer.ts`, `types.ts`, `index.ts`, `src/engines/configuration/serializers/jsonSerializer.ts`, `excelSerializer.ts` | Сериализация `.aigeom` проектов Stand и UI-экспорт JSON/CSV. |
| **AAM & Visual-Semantic Adapters** | `src/engines/semantic/*` (9 файлов: `aamGateway.ts`, `semanticCommandExecutor.ts`, `naturalLanguageAdapter.ts`, `semanticGuard.ts`, `visualIdentityResolver.ts`, `visualSemanticTypes.ts`, `aamVisualIntegration.ts`, `types.ts`, `index.ts`) | Управление командами Stand от AAM UI-панели и тесты визуально-семантического языка. *(Примечание: потенциальный мост к будущему Geometry Reasoning Interface).* |
| **Локализация, утилиты и шаблоны** | `src/i18n/*` (5 файлов: `ru.ts`, `en.ts`, `uk.ts`, `types.ts`, `index.tsx`), `src/utils/units.ts`, `src/presentation/*` (5 файлов: `EducationalCardView.tsx`, `thalesCardTemplate.ts`, `educationalTypes.ts`, `index.ts`, `testEducationalFoundationEV01.ts`) | Локализация RU/EN/UK, единицы мм/px и образовательные карточки. |
| **Тесты и отчёты Stand** | `src/engines/tests/*` (23 файла: `testCp51Regression`, `pgsIntegration`, `twoPlaneSession`, `planeOverlay`, `testGeometryUndoLayoutUX01`, `testParametric*`, `testPacket1/2`, `testAAM*`, `testVisualSemanticLanguage`, `testSchoolConstruction`, `testGeometryProjectSerialization`, `testTemporalObserver`), `src/engines/viewport/tests/*` (5 файлов), `src/engines/configuration/tests/testConfigurationViewGCM01.ts`, `src/engines/research/tests/testExperimentPacket5.ts`, отчёты `CP5_1_*`, `POST_CP5_1_*`, `STG_1_*`..`STG_5_*`, `POST_STG5_*`, `public/assets/aistudio/*` | Автотесты графического стенда, UX, PGS-интеграции и отчётная история STG-1..STG-5. |

### 2.3 Категория C — Shared (`shared-geometry-contracts` — 33 канонических файла)

Пересечение модулей, от которых зависят **и** `HeadlessGeometrySession` (Skill), **и** `CanvasStage`/`App` (Stand):

| Группа Shared | Файлы | Обратные потребители |
|---|---|---|
| **Базовые типы** | `src/types.ts` *(после удаления неиспользуемого re-export 4 типов из `./kernel/types`)* | Stand (`App`, `CanvasStage`, таблицы, `classicalEngine`, `matrixEngine`, `semanticIdentity`) и `temporalObserver` (входящий в `HeadlessGeometrySession`). |
| **Единый источник геометрической правды (`SSOT`) и конструктивные солверы** | `src/engines/constructionCore.ts`, `geometryState.ts`, `geometryIntersections.ts`, `dependencyRecomputer.ts`, `angleBisector.ts`, `perpendicularBisector.ts`, `perpendicularLine.ts`, `parallelLine.ts`, `parametricAngleSolver.ts`, `invariants.ts`, `temporalObserver.ts` | Используются и в `HeadlessGeometrySession`, и в `Stand` (School constructions, `viewportTransform`, `semanticIdentity`, `standSessionController`, `semanticCommandExecutor`). |
| **Протокол PGS-2D (Zero-Trust Interchange)** | `src/engines/pgs/types.ts`, `pgsValidator.ts`, `pgsJsonCodec.ts`, `pgsProjector.ts`, `pgsReceiverVerifier.ts`, `pgsImporter.ts` *(плюс `pgs/index.ts` как barrel)* | Используются в `HeadlessGeometrySession.exportSolutionArtifact/importSolutionArtifact` И в `pgsPlane2Adapter` / `PgsPassportView`. |
| **Семантический проектор конфигурации (`GCM-01`, `S1–S4`)** | `src/engines/configuration/types.ts`, `semanticQuantity.ts`, `semanticRelation.ts`, `configurationProjector.ts` *(плюс `configuration/index.ts`)* | Используются в `HeadlessGeometrySession.observe()` И в `GeometryConfigurationPanel` / `semanticCommandExecutor`. |
| **Исследовательские контракты, трассировка и граф** | `src/engines/research/types.ts`, `researchTypes.ts`, `experimentTypes.ts`, `researchGraphTypes.ts`, `canonicalRules.ts`, `constructionTrace.ts`, `derivedRelations.ts`, `observationModel.ts`, `researchGraph.ts`, `planeClone.ts`, `crossExperimentAnalyzer.ts` | Используются транзитивно через `configurationProjector` & `planeClone` в `HeadlessGeometrySession`, а также в Stand UI и `ResearchObservationPanel`. |

### 2.4 Аномалии и «сироты» инвентаризации (требуют решения до/во время миграции)

| Артефакт | Фактическое состояние | Рекомендация |
|---|---|---|
| `src/experimental/spectral/TriangleSpectralLab.tsx` | Неимпортируемый React-компонент (`revDeps = 0`), ссылающийся на `src/kernel/hostAdapter.ts` и `src/experimental/spectral/Fourier.ts`. | Оставить в архиве Skill/experimental либо удалить при очистке (не включать в прод-бандл Stand). |
| `ai-geometry-skill-PAT28-pattern-ontology-final.zip`, `ai-geometry-skill-PAT30-pattern-ontology-final.zip` (~1.59 MB) | Архивные ZIP-снапшоты в корне репозитория. | Не переносить в `geometry-reasoning-stand`; очистить или переместить за пределы рабочего корня. |
| `app/applet/CP5_GRAPHICAL_STAND_REPAIR_REPORT.md` | Дублирующаяся вложенная директория `app/applet/` с отчётом CP-5. | Не переносить в новый репозиторий; нормализовать при чистке baseline. |
| Неиспользуемые npm-зависимости в `package.json` | `@google/genai`, `express`, `dotenv`, `motion` **нигде не импортируются** в 208 TS/TSX-файлах. | Удалить из `package.json` обоих разделённых проектов. |
| Неиспользуемый реэкспорт в `src/types.ts:173-178` | Экспортирует `MinorCentralAngle`, `OrientedCentralAngle`, `ReflexArc`, `RadialDistance` из `./kernel/types`, но ни один модуль Stand их не импортирует. | Удалить эти 4 строки из Shared-контракта `src/types.ts` при выделении, чтобы оборвать статическую связь `types.ts -> kernel/types.ts`. |

---

## 3. Карта реальных зависимостей и критические точки сцепления

### 3.1 Межслойная матрица зависимостей

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Geometry Stand (Cat B, 75 files)                     │
│  App.tsx · CanvasStage · Viewport/STG-1..5 · Tables · Inspector · School │
└─────────────────────────┬──────────────────────────┬────────────────────┘
                          │ (Чистая связь)           │ (ПРОБЛЕМНАЯ УТЕЧКА!)
                          ▼                          ▼
┌────────────────────────────────────────┐  ┌─────────────────────────────┐
│ Shared Contracts (Cat C, 33 files)     │  │ src/kernel/research/* (4+4) │
│ constructionCore · geometryState · PGS │  │ src/kernel/geometryGraph/*  │
│ configurationProjector · researchCore  │  │ (тянет Node `fs` -> требует │
└─────────────────────────▲──────────────┘  │  alias в vite.config.ts!)   │
                          │                 └──────────────▲──────────────┘
┌─────────────────────────┴────────────────────────────────┴──────────────┐
│                 AI Geometry Skill (Cat A, Pure Headless)                │
│  HeadlessGeometrySession · src/kernel/* · GeometryEnvironment · GIEM    │
└─────────────────────────────────────────────────────────────────────────┘
```

- **Skill → Stand:** **0 зависимостей**. Удаление UI полностью безопасно для Skill.
- **Stand → Shared:** **33 модуля** (чистые вычисления, состояния, солверы, PGS-2D, проектор конфигурации; 0 зависимостей от Node `fs`, 0 зависимостей от React).

### 3.2 Два подтверждённых сцепления Stand → `src/kernel/` (блокируют чистое отделение без развязки)

1. **`src/components/research/ResearchObservationPanel.tsx` (строки 12–15) → `src/kernel/`:**
   - Напрямую импортирует 4 файла ядра:
     - `../../kernel/research/researchFindingStore` (который тянет `researchFinding.ts` и `researchFindingPersistence.ts` с **`import fs from 'fs'`**),
     - `../../kernel/research/researchAttention`,
     - `../../kernel/research/researchSurface`,
     - `../../kernel/geometryGraph/researchPipeline` (который тянет `geometryGraphCore.ts`).
   - Именно из-за этой единственной UI-панели сборщик Vite вынужден держать костыльный regex-алиас в `vite.config.ts:12-18`, подменяющий `researchFindingPersistence.ts` на `researchFindingPersistence.browser.ts` (`localStorage`).
   - **Как отделить без копирования:** выделить чистый браузеро-независимый адаптер/DTO-контракт наблюдений (или интерфейс хранения `FindingStorePort`) в `Shared`, чтобы `ResearchObservationPanel` не импортировал `src/kernel/*`, а `vite.config.ts` больше не знал о `src/kernel/research/`.
2. **`src/types.ts` (строки 173–178) → `src/kernel/types.ts`:**
   - Единственная причина, по которой `src/types.ts` зависит от `src/kernel/`. Поиск по всей папке `src/` подтвердил, что эти 4 типа нигде за пределами `src/kernel/` не используются. Удаление реэкспорта полностью изолирует `src/types.ts` от `src/kernel/`.

### 3.3 Внешние npm-зависимости по продуктам

| Пакет в `package.json` | Использует Skill (Cat A) | Использует Stand (Cat B) | Использует Shared (Cat C) | Статус при разделении |
|---|---|---|---|---|
| `react`, `react-dom`, `lucide-react` | Нет | **Да** | Нет | Только `geometry-reasoning-stand` |
| `@vitejs/plugin-react`, `@tailwindcss/vite`, `tailwindcss`, `vite` | Нет | **Да** | Нет | Только `geometry-reasoning-stand` |
| `@types/react`, `@types/react-dom` | Нет | **Да** | Нет | Только `geometry-reasoning-stand` |
| `typescript`, `tsx`, `@types/node` | **Да** | **Да** | **Да** (`devDependencies`) | Оба репозитория |
| `@google/genai`, `express`, `dotenv`, `motion` | **Не используется** | **Не используется** | **Не используется** | Удалить из обоих `package.json` |

---

## 4. Сохранение математической строгости и замороженных границ

При выделении `geometry-reasoning-stand` должны оставаться незыблемыми следующие гарантии:
1. **`HeadlessGeometrySession` и `src/kernel/` остаются исключительно в `ai-geometry-skill`.** Stand не имеет права создавать второй `navigator`, `canonicalPaths` или `consistencyEngine`.
2. **`GeometryState` (`FullGeometryState`) — единственный источник истины (SSOT),** определённый в Shared-слое (`constructionCore.ts`). Все проекции Stand (`ViewportTransform`, `CartesianGrid`, `CircularGrid`, `SemanticIdentity`, `EntityInspectorCard`, `GeometryConfigurationPanel`) остаются чистыми read-only функциями.
3. **Замороженные инварианты сохраняются без изменений в Shared и Skill:**
   - `GUARD-CANON-01` (строгое несмешивание полярного угла $\theta$, внутреннего угла $\angle V$ и дуги);
   - `CP-4` (Plane 1 / Plane 2 / `pgsPlane2Adapter` / `planeClone`) и `CP-5.1` (scale-aware допуски окружностей, `degenerate`, синхронизация `R`);
   - Контракты `S1–S4` и `GCM-01`;
   - Изоляция `GIEM Level C` (`src/engines/giem/*` остаётся только в `ai-geometry-skill`, без экспорта в Shared или `HeadlessGeometrySession`).

---

## 5. Известные дефекты `Geometry Stand` (`STG-1`–`STG-5`), подлежащие включению в план

Согласно `POST_STG5_INTEGRATION_VALIDATION_REPORT.md` и `POST_STG5_REGRESSION_MATRIX.md`, выделяемый стенд содержит следующие подтверждённые открытые дефекты (не скрываются при миграции и обязательны к закрытию до первого стабильного публичного релиза `geometry-reasoning-stand`):

| Приоритет | ID | Дефект и файл | Влияние | Этап устранения |
|---|---|---|---|---|
| **P0** | `DEF-01` | `src/engines/viewport/circularGrid.ts:161-177` — двойной поворот `p2` на `2 * rotationRad` при `rotationDeg != 0` | При повороте на `30°` радиальный луч рисуется под `60°`, расходясь с подписью на `30°` | **До релиза `geometry-reasoning-stand` (Pre-Release Gate)** |
| **P0** | `DEF-02` | `src/components/CanvasStage.tsx:496, 694` — не проверяется `effectiveLayerState.coordinateSystem` | Скрытие слоя «Координатная система» и пресеты `BASIC`/`CONSTRUCTION` не убирают декартову сетку и оси | **До релиза `geometry-reasoning-stand` (Pre-Release Gate)** |
| **P1** | `DEF-03` | `src/components/CanvasStage.tsx:2640-2648` — `midU` для Floating Arc Pills берётся по `startId→endId` вместо `geo.sorted` | При инверсии порядка вершин (напр. `A=0.6, B=0.1, C=0.8`) бейдж дуги `AB` рисуется на противоположной дуге (`0.85` вместо `0.35`) | **До релиза `geometry-reasoning-stand` (Pre-Release Gate)** |
| **P1** | `DEF-04a` | `src/App.tsx:256-264` — `handleHoverHighlight` жёстко задаёт `sourceView: 'canvas'` | Потеря истинного источника hover-событий из таблиц и `RelationMap` | **До релиза `geometry-reasoning-stand`** |
| **P1** | `DEF-04c` | `src/components/CanvasStage.tsx:438-440, 627-682` — отсутствие ореола выделения неактивной плоскости в режиме Overlay | В Overlay-режиме баннер чужой плоскости скрывается, но выделенный объект второй плоскости визуально не подсвечен | **До релиза `geometry-reasoning-stand`** |
| **P2** | `DEF-04b` | `InteractiveTextbook.tsx`, `ResearchObservationPanel.tsx`, `PgsPassportView.tsx` | Неполная интеграция с `SemanticId` `SelectionState` | После выделения репозитория (v1.x Stand) |
| **P2** | `DEF-05` | `src/engines/geometryHistory.ts`, `App.tsx` | Отсутствует стек Redo (`future`), поддерживается только Undo (`past`) | После выделения репозитория (не блокирует split) |
| **QA** | `ENV-01` | Отсутствие браузерного/DOM-раннера в текущем контейнере | `<canvas>` рендер, drag, wheel-zoom, 2-finger pinch и layout не проверены в реальном браузере | Обязательный E2E-прогон (Playwright/Chromium) до релиза v1.0 |
