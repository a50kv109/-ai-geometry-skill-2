# GEOMETRY STAND REPOSITORY ARCHITECTURE
## Архитектура двух репозиториев (`ai-geometry-skill` & `geometry-reasoning-stand`)

**Цель:** Разделить единый репозиторий на два самостоятельных GitHub-продукта с независимыми точками сборки и тестирования, **без создания третьего GitHub-репозитория** и **без дублирования математического ядра**.

---

## 1. Целевая топология репозиториев

```
┌─────────────────────────────────────────────────────────────────────────┐
│ Репозиторий 1: ai-geometry-skill                                        │
│ Назначение: Детерминированный headless-инструмент проверки для ИИ       │
│ Точки входа:                                                            │
│   • ai-geometry-skill           -> src/headless/HeadlessGeometrySession │
│   • ai-geometry-skill/contracts -> Shared Geometry Contracts (33 файла) │
│ Состав: src/kernel/, src/headless/, src/environment/, src/adapters/,    │
│         src/engines/giem/ (Level C), src/tools/, scripts/, examples/,   │
│         SKILL.md, skill.manifest.json, shared contracts                 │
│ Зависимости runtime: 0 (чистый TS / Node.js)                            │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                 Импорт только subpath `ai-geometry-skill/contracts`
                 (через pinned Git tag / npm package, Zero-Copy SSOT)
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Репозиторий 2: geometry-reasoning-stand (Circle Triangle Stand GUI)     │
│ Назначение: Интерактивная 2D геометрическая лаборатория и учебный стенд │
│ Точка входа: index.html + src/main.tsx (Vite + React 19 SPA)            │
│ Состав: src/App.tsx, src/components/**, src/engines/viewport/ (STG-1..5)│
│         classicalEngine, matrixEngine, geometryHistory,                 │
│         standSessionController, projectSerializer, presentation, i18n   │
│ Зависимости runtime: react, react-dom, lucide-react,                    │
│                      ai-geometry-skill (contracts subpath only)         │
│ Запрет: 0 файлов src/kernel/, 0 Node `fs`, 0 копий constructionCore     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Границы ответственности и правила изоляции

### 2.1 Репозиторий 1: `ai-geometry-skill`
- **Владеет математической истиной и доказательством:** `src/kernel/` (`canonicalPaths`, `navigator`, `consistencyEngine`, `exploration/runner`), `HeadlessGeometrySession`, `GeometryEnvironment`, `GIEM v0.1` (`Level C`), `verifierService`, `observationAdapter`.
- **Публикует два чётких экспорта в `package.json` (`"exports"`):**
  1. `"."` — `HeadlessGeometrySession` (для ИИ-агентов и Node.js-интеграций);
  2. `"./contracts"` — `Shared Geometry Contracts` (чистый браузеро-совместимый TS без Node `fs` и без `src/kernel/` internals).
- **Не содержит:** React, `react-dom`, Vite, Tailwind, `lucide-react`, DOM-компоненты, CSS, компоненты `STG-1..STG-5`.

### 2.2 Репозиторий 2: `geometry-reasoning-stand`
- **Владеет визуализацией, UX и интерактивным исследованием:** `CanvasStage`, `ViewportTransform` (`STG-1`), `CartesianGrid` (`STG-2`), `SemanticLayers` (`STG-3`), `CircularGrid` (`STG-4`), `SemanticIdentity` + `EntityInspectorCard` (`STG-5`), таблицами, учебником, School Mode, локальным проектом `.aigeom`, Plane 1/2 Workbench & Overlay Lens.
- **Не содержит второго ядра:** не копирует `constructionCore`, `geometryIntersections`, `pgsReceiverVerifier`, `configurationProjector` или `src/kernel/`. Импортирует математическую модель и солверы **только** из `ai-geometry-skill/contracts`.
- **Устраняет хак сборки:** после развязки `ResearchObservationPanel` (через `SharedResearchFindingPort`, см. `SHARED_GEOMETRY_CONTRACTS.md §3`) в `vite.config.ts` удаляется regex-алиас на `researchFindingPersistence.browser.ts`, а `vite build` собирает чистый браузерный бандл без каких-либо ссылок на `src/kernel/`.

---

## 3. Сравнение вариантов подключения общего кода (Shared)

| Критерий | 1. Отдельный 3-й репозиторий / npm-пакет (`@ai-geometry/contracts`) | 2. **Subpath `ai-geometry-skill/contracts` через Git-зависимость (теги `#contracts-vX.Y.Z`)** *(Рекомендуемый старт)* | 3. Subpath `ai-geometry-skill/contracts` через npm-реестр (`npm publish`) | 4. Временный Monorepo / npm Workspaces (внутри `ai-geometry-skill`) |
|---|---|---|---|---|
| **Число GitHub-репозиториев** | 3 репозитория (нарушает требование «без 3-го репо сейчас») | **2 репозитория** | **2 репозитория** | 1 репозиторий (промежуточный шаг перед split) |
| **Риск математического расхождения** | Минимальный | **Минимальный** (один SSOT в Skill) | **Минимальный** (один SSOT в Skill) | Нулевой (в одном дереве), но не разделены продукты |
| **Сложность сопровождения** | Высокая (3 CI, 3 релизных цикла, sync версий) | **Низкая/Средняя** (достаточно build-артефакта `dist-contracts/` или TS-сборки по `prepare`) | Средняя (требует npm-токена и реестра) | Низкая локально, но смешивает issue-трекеры |
| **Независимость релизов Stand и Skill** | Полная | **Полная** (Stand пинит стабильный SemVer-тег Skill и обновляется по PR) | **Полная** (SemVer в npm) | Низкая (один git log и релизный цикл) |
| **Совместимость с Vite / TS / GitHub** | Отличная | **Хорошая** при наличии скомпилированного `dist/` или TS `exports` + `tsc` | **Идеальная** (готовый `.js` + `.d.ts`) | Отличная на этапе подготовки |

### Рекомендуемая стратегия без 3-го репозитория
1. **Промежуточный шаг (внутри ветки подготовки):** выделить 33 общих файла в явную папку/точку входа `src/contracts/` (или `packages/contracts` в workspace) внутри `ai-geometry-skill`, разорвать импорты в `src/kernel/` и проверить оба проекта в едином TS-контуре.
2. **Целевой шаг (2 отдельных репозитория):**
   - `ai-geometry-skill` собирает пакет `contracts` (`dist/contracts/*.js` + `*.d.ts`, без React/DOM/Node `fs`) и публикует его через `"exports": { "./contracts": ... }` (либо через GitHub release/tag с собранным `contracts` в ветке релиза / npm package, когда проект выйдет в npm).
   - `geometry-reasoning-stand` устанавливает `"ai-geometry-skill": "github:a50kv109/ai-geometry-skill#v1.x.x"` (или npm-пакет) и **никогда** не хранит копии исходников ядра у себя.
   - При наличии чистого `exports["./contracts"]` переход от Git-зависимости к npm-пакету (или в будущем к 3-му пакету `@ai-geometry/contracts`) сводится к одной замене строки в `package.json` без правки импортов.

---

## 4. Независимые точки сборки и тестирования

### 4.1 `ai-geometry-skill` (Repo 1)
- **Сборка:** `tsc -p tsconfig.build.json` → генерирует `dist/headless/` и `dist/contracts/` (`*.js` + `*.d.ts`). **Vite полностью удалён.**
- **Typecheck:** `npm run lint` (`tsc --noEmit` без DOM/JSX-зависимостей).
- **Тестовый контур (15 скриптов + 3 GIEM):**
  - `test:kernel` (74/74), `test:audit`, `test:env` (18/18), `test:tool`
  - `test:headless`, `test:contract-guards`, `test:canonical`, `test:canonical-integration`
  - `test:schematic-observation`, `test:spectral`
  - Контрактные тесты Shared: `test:pgs`, `test:s03`, `test:s01s02`, `test:gcm01`, `test:research`, `test:graph`, `test:temporal`
  - `test:giem` (`giem_staged`, `circumcenter`, `areaRatio` — вне `test:all` для Level C или отдельным job в CI).

### 4.2 `geometry-reasoning-stand` (Repo 2)
- **Сборка:** `npm run build` (`vite build`) → чистый статический SPA-бандл `dist/`, нулевые упоминания `src/kernel/` и `fs`.
- **Dev-сервер:** `npm run dev` (`vite`, порт 3000).
- **Typecheck:** `npm run lint` (`tsc --noEmit`).
- **Тестовый контур (Stand-тесты):**
  - STG-1..STG-5: `test:viewport` (9/9), `test:grid` (9/9), `test:layers` (4/4), `test:circular-grid` (6/6), `test:identity` (10/10)
  - Интеграция стенда: `test:cp51` (13/13), `test:session` (14/14), `test:overlay`, `test:ux01`, `test:ev01`, `test:project`
  - Школьный режим и угловой ввод: `test:school`, `test:parallel-preview`, `test:parametric`, `test:bisector`, `test:angle-input`, `test:packet1`, `test:packet2`, `test:experiment`
  - AAM / Visual-Semantic: `test:aam`, `test:agent-semantic`, `test:visual`
  - **Новый обязательный E2E-контур (добавить до релиза v1.0):** `test:e2e:browser` (Playwright/Chromium — Canvas render, pointer drag, wheel zoom, pinch, ResizeObserver, синхронизация кликов).

---

## 5. Готовность к будущему уровню: Geometry Reasoning Interface (`GRI`)

Выделенная архитектура естественным образом формирует трёхслойную систему:
1. **`ai-geometry-skill`** — формальный оракул и верификатор (Truth Engine).
2. **`Shared Geometry Contracts`** — общий язык конфигураций (`FullGeometryState`, `PGS-2D`, `SemanticQuantity/Relation`).
3. **`geometry-reasoning-stand`** — визуальный клиент и среда формулировки гипотез.

Следующий архитектурный шаг после стабилизации обоих репозиториев — подключение `GRI`-клиента на стенде (HTTP/MCP/Worker-мост к `HeadlessGeometrySession`), который превращает связку в полноценный цикл **«исследование на Stand → гипотеза → доказательство в Skill → объяснение на Stand»**.
