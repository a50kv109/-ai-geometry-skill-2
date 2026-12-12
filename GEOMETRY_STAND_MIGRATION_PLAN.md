# GEOMETRY STAND MIGRATION PLAN
## Пошаговый план выделения `geometry-reasoning-stand` из `ai-geometry-skill`

**Предварительное условие:** Данный документ является подготовительным планом. Файлы исходного кода не изменены, GitHub-репозитории не созданы, `git push` не выполнялся. Выполнение шагов начинается только после отдельного разрешения.

---

## Шаг 1. Фиксация текущего baseline и санитарная очистка
1. Зафиксировать исходное состояние репозитория `ai-geometry-skill` тегом / релизом `pre-stand-split-baseline` после повторного прохождения базовых проверок:
   - `npm run lint` (`0` ошибок);
   - `npm run build` (`vite build` успешен);
   - `npm run test:all` (`38/38` скриптов PASS);
   - GIEM Level C (`giem_staged.test.ts`, `circumcenter.test.ts`, `areaRatio.test.ts` — PASS).
2. Удалить мусорные / неактуальные артефакты перед разветвлением (в отдельной staging-ветке):
   - корневые архивы `ai-geometry-skill-PAT28-pattern-ontology-final.zip` и `ai-geometry-skill-PAT30-pattern-ontology-final.zip`;
   - дублирующуюся вложенную папку `app/applet/CP5_GRAPHICAL_STAND_REPAIR_REPORT.md`;
   - решить судьбу неиспользуемого прототипа `src/experimental/spectral/TriangleSpectralLab.tsx` (`revDeps = 0` — архивировать или удалить).

---

## Шаг 2. Определение файлов Stand и устранение утечек в `src/kernel/`
1. Выделить в список переноса все **75 модулей** Категории B (см. `GEOMETRY_STAND_EXTRACTION_AUDIT.md §2.2`):
   - `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `vite.config.ts`, `metadata.json` (обновить `name` и `description` под `Geometry Stand`);
   - `src/components/**` (29 файлов), `src/i18n/*`, `src/utils/units.ts`, `src/presentation/*`;
   - `src/engines/viewport/*` (`STG-1..STG-5`), `classicalEngine.ts`, `matrixEngine.ts`, `geometryHistory.ts`, `src/engines/project/*`, `src/engines/configuration/serializers/*`, `src/engines/semantic/*`;
   - контроллеры стенда из `src/engines/research/` (`standSessionController.ts`, `sessionDispatcher.ts`, `pgsPlane2Adapter.ts`, `dynamicExperiment.ts`, `researchSnapshot.ts`, `index.ts`);
   - тесты и отчёты стенда (`STG_1..STG_5`, `CP5_1`, `POST_CP5_1`, `POST_STG5`, `public/assets/aistudio/*`).
2. **Обязательная развязка 2 точек сцепления до переноса:**
   - **Точка 1 (`src/components/research/ResearchObservationPanel.tsx:12-15`):** заменить прямые импорты `src/kernel/research/*` и `src/kernel/geometryGraph/researchPipeline.ts` на `SharedResearchFindingPort` (реализованный в Stand через `localStorage` без Node `fs`) и перенести UI-агрегатор внимания в локальный слой Stand. Это позволит полностью удалить хак-алиас `researchFindingPersistence` из `vite.config.ts`.
   - **Точка 2 (`src/types.ts:173-178`):** удалить неиспользуемый type-only реэкспорт `MinorCentralAngle`, `OrientedCentralAngle`, `ReflexArc`, `RadialDistance` из `./kernel/types`.

---

## Шаг 3. Выделение Shared-контрактов в `ai-geometry-skill`
1. Собрать **33 модуля** Категории C (`SHARED_GEOMETRY_CONTRACTS.md §2`) под единой точкой экспорта `src/contracts/index.ts` (или `packages/contracts/` на промежуточном этапе) в репозитории `ai-geometry-skill`.
2. Добавить в `package.json` репозитория `ai-geometry-skill` поле `"exports"` с точками:
   - `"."` → `HeadlessGeometrySession` (с сохранением совместимости для ИИ-агентов);
   - `"./contracts"` → чистые типы, `FullGeometryState`, аналитические солверы, `PGS-2D`, `configurationProjector`, `research-core`, `SharedResearchFindingPort`.
3. Настроить `tsconfig.build.json` в `ai-geometry-skill` для компиляции `.js` + `.d.ts` без React, Vite и DOM-типов.
4. Переключить импорты в `src/App.tsx`, `src/components/*`, `src/engines/viewport/*`, `standSessionController.ts` с относительных локальных путей (`../constructionCore`, `../pgs/...`) на `ai-geometry-skill/contracts`.

---

## Шаг 4. Черновик нового `README.md` для `geometry-reasoning-stand`

Ниже зафиксирована целевая структура `README.md` нового репозитория (позиционирует продукт как интерактивную геометрическую лабораторию, а не headless CLI для агентов):

```markdown
# Geometry Reasoning Stand (Circle Triangle Stand)

Interactive 2D Euclidean geometry laboratory, analytical visualization stand, and dual-plane research workbench.

> **Mathematical Verification Core**: Powered by [`ai-geometry-skill/contracts`](https://github.com/a50kv109/ai-geometry-skill) (`FullGeometryState` SSOT, `PGS-2D`, $\varepsilon = 10^{-4}$).

## Core Capabilities
- **Isotropic Viewport (`STG-1`)**: Smooth pan, zoom-at-cursor, multi-touch pinch, rotation invariance, and AutoFit.
- **Dual Measurement Grids (`STG-2`, `STG-4`)**: Adaptive `1/2/5×10^k` Cartesian grid & Circular Polar Research Grid (degrees / π-radians).
- **Semantic Geometry Layers (`STG-3`)**: 5 independent visibility groups and presets (`BASIC`, `CONSTRUCTION`, `ANALYSIS`, `FULL`).
- **Synchronized Geometry Views & Inspector (`STG-5`)**: Unified `SemanticId` linking Canvas, `TriangleStateTable`, `ArcChordTable`, `RelationMap`, `GeometryConfigurationPanel` (`GCM-01`), `SchoolObjectInventory`, and `EntityInspectorCard` (separate Cartesian, Polar, and Triangle Angle projections).
- **Dual-Plane Research Workbench (`CP-4`)**: Independent `PLANE_1` / `PLANE_2` cloning, `FIXED` read-only protection, Overlay Lens, and `PGS-2D` Zero-Trust import/export.
- **School Construction Mode**: Compass, ruler, perpendicular/parallel lines, bisectors, and dynamic dependency cascade.

## Quick Start
\`\`\`bash
npm install
npm run dev      # http://localhost:3000
npm run lint     # TypeScript check
npm run build    # Production bundle
npm run test:all # Stand verification suites
\`\`\`
```

---

## Шаг 5. Проект `package.json` для `geometry-reasoning-stand` (и очистка `ai-geometry-skill`)

### 5.1 Целевой `package.json` для `geometry-reasoning-stand`
Удаляются неиспользуемые пакеты (`@google/genai`, `express`, `dotenv`, `motion`), а также Skill-специфичные скрипты (`test:kernel`, `test:env`, `test:headless`, `test:contract-guards`, `test:spectral`, `test:schematic-observation`):

```json
{
  "name": "geometry-reasoning-stand",
  "version": "1.0.0",
  "description": "Interactive 2D Euclidean geometry laboratory and synchronized visual reasoning stand (Circle Triangle Stand).",
  "license": "MIT",
  "private": false,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist",
    "lint": "tsc --noEmit",
    "test:viewport": "tsx src/engines/viewport/tests/viewportTransform.test.ts",
    "test:grid": "tsx src/engines/viewport/tests/cartesianGrid.test.ts",
    "test:layers": "tsx src/engines/viewport/tests/semanticLayers.test.ts",
    "test:circular-grid": "tsx src/engines/viewport/tests/circularGrid.test.ts",
    "test:identity": "tsx src/engines/viewport/tests/semanticIdentity.test.ts",
    "test:cp51": "tsx src/engines/tests/testCp51Regression.ts",
    "test:session": "tsx src/engines/tests/twoPlaneSession.test.ts",
    "test:overlay": "tsx src/engines/tests/planeOverlay.test.ts",
    "test:ux01": "tsx src/engines/tests/testGeometryUndoLayoutUX01.ts",
    "test:ev01": "tsx src/presentation/tests/testEducationalFoundationEV01.ts",
    "test:school": "tsx src/engines/tests/testSchoolConstruction.ts",
    "test:project": "tsx src/engines/tests/testGeometryProjectSerialization.ts",
    "test:parallel-preview": "tsx src/engines/tests/testParallelPreviewUX.ts",
    "test:parametric": "tsx src/engines/tests/testParametricDynamicPerpendicular.ts",
    "test:bisector": "tsx src/engines/tests/testParametricDynamicBisector.ts",
    "test:angle-input": "tsx src/engines/tests/testParametricAngleInput.ts",
    "test:packet1": "tsx src/engines/tests/testPacket1TriangleCircle.ts",
    "test:packet2": "tsx src/engines/tests/testPacket2FundamentalsPerpendiculars.ts",
    "test:experiment": "tsx src/engines/research/tests/testExperimentPacket5.ts",
    "test:aam": "tsx src/engines/tests/testAAMGatewayBenchmark.ts",
    "test:agent-semantic": "tsx src/engines/tests/testAgentSemanticInterface.ts",
    "test:visual": "tsx src/engines/tests/testVisualSemanticLanguage.ts",
    "test:all": "npm run test:viewport && npm run test:grid && npm run test:layers && npm run test:circular-grid && npm run test:identity && npm run test:cp51 && npm run test:session && npm run test:overlay && npm run test:ux01 && npm run test:ev01 && npm run test:school && npm run test:project && npm run test:parallel-preview && npm run test:parametric && npm run test:bisector && npm run test:angle-input && npm run test:packet1 && npm run test:packet2 && npm run test:experiment && npm run test:aam && npm run test:agent-semantic && npm run test:visual"
  },
  "dependencies": {
    "ai-geometry-skill": "github:a50kv109/ai-geometry-skill#contracts-v1.0.0",
    "lucide-react": "^0.546.0",
    "react": "^19.0.1",
    "react-dom": "^19.0.1"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.1.14",
    "@types/node": "^22.14.0",
    "@types/react": "^19.2.18",
    "@types/react-dom": "^19.2.7",
    "@vitejs/plugin-react": "^5.0.4",
    "tailwindcss": "^4.1.14",
    "tsx": "^4.21.0",
    "typescript": "~5.8.2",
    "vite": "^6.2.3"
  }
}
```

### 5.2 Целевая очистка `package.json` в `ai-geometry-skill` (после завершения выделения UI)
- Оставить только Skill + Shared runtime (`dependencies`: `{}` — ноль сторонних UI-пакетов!), перенести Vite/React/Tailwind из `ai-geometry-skill`, переключить `npm run build` на компиляцию `HeadlessGeometrySession` и `contracts`.

---

## Шаг 6. Разделение конфигурации сборки и тестирования
1. **`geometry-reasoning-stand`:**
   - `tsconfig.json`: добавить DOM/JSX, убрать зависимости на `src/kernel/*`.
   - `vite.config.ts`: удалить regex-алиас `researchFindingPersistence(\.ts)?` — после развязки `ResearchObservationPanel` сборка в Vite становится нативной.
   - `testCp51Regression.ts`: проверить, что `dist/assets/*.js` по-прежнему не содержит `fs` и ссылок на `kernel`.
2. **`ai-geometry-skill`:**
   - Настроить `tsconfig.build.json` (`declaration: true`, без `"DOM"` в `lib` для headless-слоя, чтобы гарантировать платформенную чистоту).
   - CI: `test:kernel` + `test:env` + `test:headless` + `test:contract-guards` + `test:canonical*` + `test:pgs` + `test:s03` + `test:s01s02` + `test:gcm01` + `test:giem` (отдельный step).

---

## Шаг 7. Проверка независимой сборки обоих проектов
1. В чистой среде без интернета/кэша проверить сборку `ai-geometry-skill`: `npm ci && npm run lint && npm run build && npm run test:all`.
2. В чистой среде проверить сборку `geometry-reasoning-stand`: `npm ci && npm run lint && npm run build && npm run test:all` (убедиться, что `ai-geometry-skill/contracts` корректно резолвится и компилируется).

---

## Шаг 8. Проверка отсутствия дублирующих математических ядер
В CI `geometry-reasoning-stand` добавить автоматический архитектурный guard-скрипт (в духе `AGENTS.md`):
1. Запрет наличия файлов `canonicalPaths`, `navigator`, `consistencyEngine`, `HeadlessGeometrySession`, `exploration/runner`, `giem/` внутри `geometry-reasoning-stand`.
2. Запрет локальных копий `constructionCore`, `geometryIntersections`, `pgsReceiverVerifier`, `configurationProjector` внутри Stand (импорт только из `ai-geometry-skill/contracts`).
3. Проверка `dist/assets/*.js`: 0 упоминаний `node:fs`, `fs/promises`, `readFileSync`.

---

## Шаг 9. Подготовка миграции Git-истории
Чтобы сохранить историю изменений STG-1..STG-5, UI-компонентов и тестов Stand (не теряя авторство):
1. Выполнить клон-зеркало `ai-geometry-skill` во временную локальную директорию.
2. Использовать `git filter-repo` с белым списком путей Категории B (`--path src/components --path src/engines/viewport --path src/App.tsx --path src/main.tsx --path src/i18n ...`), сохранив полную историю стенда в чистом виде без истории `src/kernel/` и архивных `.zip`.
3. В новом репозитории применить финальный коммит переноса: обновить `package.json`, `README.md`, `vite.config.ts`, перевести импорты на `ai-geometry-skill/contracts`.
4. В репозитории `ai-geometry-skill` **только после** подтверждённого зелёного CI в `geometry-reasoning-stand` удалить Stand-only файлы (отдельным мажорным/минорным PR с тегом).

---

## Шаг 10. Обязательный Pre-Release Gate: устранение дефектов STG-1–STG-5, браузерный QA и публикация

**Важно:** Выделение репозитория можно подготовить до исправления Redo, однако **первый стабильный публичный релиз `geometry-reasoning-stand v1.0.0` ЗАПРЕЩЁН до закрытия всех P0/P1 дефектов и прохождения браузерной проверки:**

| Порядок | Задача | Источник | Блокирует ли релиз `v1.0.0`? |
|---|---|---|---|
| **1 (P0)** | Исправить двойной поворот радиальных лучей в `circularGrid.ts:161-177` + усилить `circularGrid.test.ts` проверкой угла `p2` vs `labelPos` при `rotationRad != 0` | `POST_STG5` `DEF-01` | **ДА (Blocker)** |
| **2 (P0)** | Привязать рендер `CartesianGrid` в `CanvasStage.tsx:496` к `effectiveLayerState.coordinateSystem` (и проверить взаимодействие с транспортира/осями) | `POST_STG5` `DEF-02` | **ДА (Blocker)** |
| **3 (P1)** | Исправить расчёт `midU` для Floating Arc Pills в `CanvasStage.tsx:2640-2648` по циклическому порядку `geo.sorted` (аналогично строкам `827–843`) | `POST_STG5` `DEF-03` | **ДА (Blocker)** |
| **4 (P1)** | Исправить `sourceView` в `handleHoverHighlight` (`App.tsx:256-264`) и добавить подсветку выбранной сущности неактивной плоскости в режиме Overlay (`CanvasStage.tsx:438-440, 627-682`) | `POST_STG5` `DEF-04a`, `DEF-04c` | **ДА (Blocker)** |
| **5 (QA)** | Настроить и прогнать реальный Playwright/Chromium E2E-набор (рендер `<canvas>`, drag вершин/диска, wheel zoom у курсора, 2-finger pinch, ResizeObserver, клики таблиц ↔ Inspector ↔ GCM-01, Plane 1/2) | `POST_STG5` `ENV-01` | **ДА (Blocker)** |
| **6 (P2)** | Добавить стек Redo (`future`) в `geometryHistory.ts` + UI-кнопку Redo / `Ctrl+Shift+Z` | `POST_STG5` `DEF-05` | Нет (можно в `v1.1.0`) |
| **7 (P2)** | Расширить синхронизацию `SemanticId` (клик/выделение) на `InteractiveTextbook`, `ResearchObservationPanel` и `PgsPassportView` | `POST_STG5` `DEF-04b` | Нет (можно в `v1.1.0`) |
| **8 (Release)** | Финальная публикация `geometry-reasoning-stand`: проверить `LICENSE` (MIT), `.env.example`, метаданные `index.html`, тег `v1.0.0`, ссылку на `ai-geometry-skill` | — | Финальный шаг |
