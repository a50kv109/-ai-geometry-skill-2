# PUBLIC CONTRACTS VALIDATION REPORT
## Контрактный слой `ai-geometry-skill/contracts` (`v1.0.0`)

**Дата:** 2026-12-12  
**Точка входа контрактов:** `src/contracts/index.ts` (экспорт `ai-geometry-skill/contracts` в `package.json`).

---

## 1. Конфигурация публичного subpath-экспорта и SemVer

1. **`package.json` `"exports"`:**
   - `"."` → `./src/headless/index.ts` (публичный runtime для ИИ-агентов)
   - `"./contracts"` → `./src/contracts/index.ts` (единый Shared-слой контрактов)
2. **Алиасы разрешения в едином pre-migration репозитории:**
   - `tsconfig.json`, `tsconfig.contracts.json`, `tsconfig.skill.json`, `tsconfig.stand.json`: `"paths": { "ai-geometry-skill/contracts": ["./src/contracts/index.ts"] }`
   - `vite.config.ts`: `{ find: 'ai-geometry-skill/contracts', replacement: path.resolve(__dirname, 'src/contracts/index.ts') }`
3. **Версионирование (`src/contracts/version.ts`):**
   - `CONTRACTS_PACKAGE_NAME = 'ai-geometry-skill/contracts'`
   - `CONTRACTS_VERSION = '1.0.0'`
   - `CONTRACTS_MAJOR = 1`, `CONTRACTS_MINOR = 0`, `CONTRACTS_PATCH = 0`
   - `STAND_SUPPORTED_CONTRACTS_RANGE = '^1.0.0'`
   - Детерминированная проверка совместимости: `isContractVersionCompatible(actualVersion, requiredRange)`.

---

## 2. Состав экспортируемых контрактов

`src/contracts/index.ts` экспортирует строго:
- `src/contracts/version.ts` — метаданные SemVer и `isContractVersionCompatible`;
- `src/contracts/researchPort.ts` — `SharedResearchFindingPort`, `SharedResearchFindingRecord`, `SharedResearchAttentionItem`, `SharedACPSignal`, `SharedACPPolicyInput`, `ACP_CONTRACT_STATUS`;
- **33 канонических Shared-модуля (Категория C)**:
  - **C1:** `src/types.ts` (без `src/kernel/types` реэкспорта)
  - **C2:** `constructionCore.ts`, `geometryState.ts`, `geometryIntersections.ts`, `dependencyRecomputer.ts`, `perpendicularLine.ts`, `parallelLine.ts`, `angleBisector.ts`, `perpendicularBisector.ts`, `parametricAngleSolver.ts`, `invariants.ts`, `temporalObserver.ts`
  - **C3 (PGS-2D):** `pgs/types.ts`, `pgsValidator.ts`, `pgsJsonCodec.ts`, `pgsProjector.ts`, `pgsReceiverVerifier.ts`, `pgsImporter.ts`
  - **C4 (GCM-01 & Research Core):** `configuration/types.ts`, `semanticQuantity.ts`, `semanticRelation.ts`, `configurationProjector.ts`, `research/types.ts`, `planeClone.ts`, `researchTypes.ts`, `experimentTypes.ts`, `researchGraphTypes.ts`, `canonicalRules.ts`, `constructionTrace.ts`, `derivedRelations.ts`, `observationModel.ts`, `researchGraph.ts`, `crossExperimentAnalyzer.ts`

В `ai-geometry-skill/contracts` **не экспортируются**: `src/kernel/*`, `src/engines/giem/*`, `src/headless/*`, `src/environment/*`, UI-компоненты и модули `src/engines/viewport/*`.

---

## 3. Результаты проверки графа зависимостей и совместимости (`npm run test:contracts`)

Выполнена команда `npm run test:contracts` (`tsx src/contracts/tests/testPublicContracts.ts`) — **PASS**:

1. **Test 1 (Subpath & SemVer):**
   - Резолв `import * as Contracts from 'ai-geometry-skill/contracts'` успешен;
   - `CONTRACTS_VERSION === '1.0.0'`, `CONTRACTS_MAJOR === 1`, `STAND_SUPPORTED_CONTRACTS_RANGE === '^1.0.0'`;
   - `^1.0.0` принимает `1.0.0` и `1.3.2`, отклоняет `2.0.0` и `0.9.0`; `~1.0.0` отклоняет `1.1.0`.
2. **Test 2 (Функциональная совместимость через `ai-geometry-skill/contracts`):**
   - `createDefaultGeometryState` + `dispatchGeometryCommand` (`ADD_POINT`);
   - `projectStateToPgsPassport` → `verifyPgsPassportAsReceiver` (`verified === true`) → `importPgsPassport` (`success === true`);
   - `buildConfigurationView` (`GCM-01`);
   - `clonePlane1ToPlane2` (строгая изоляция ссылок);
   - `BrowserResearchFindingPort` (фильтрация `ARCHIVED`, сортировка приоритета, `0` Node `fs` и `0` `src/kernel/`) + `evaluateUiAcpSignal`.
3. **Test 3 (Статический аудит графа достижимости):**
   - Достижимых файлов от `src/contracts/index.ts`: **36** (`index.ts`, `version.ts`, `researchPort.ts` + 33 Shared-модуля).
   - Утечки из `src/kernel/`, `src/engines/giem/`, `src/components/`, `src/engines/viewport/`, `src/headless/`, `src/environment/` в `src/contracts/`: **0**.
   - Внешние UI/Vite/Node-`fs` зависимости в `src/contracts/`: **0**.
   - Циклические зависимости, затрагивающие `src/contracts/*` или связывающие `src/contracts/` со Skill/Stand: **0**. *(Примечание: внутри существующего C2-слоя сохраняется исторический взаимный импорт типа/дистанции между `constructionCore.ts` и `dependencyRecomputer.ts`, не затрагивающий границы `src/contracts/` и не изменённый ради сохранности замороженного SSOT).*
   - Достижимых файлов от `src/main.tsx` (Stand): **104**, утечек `src/kernel/` / `src/engines/giem/` / `src/headless/` / `src/environment/`: **0**, импортов Node `fs`: **0**.
   - Достижимых файлов от точек входа Skill (`src/headless/index.ts`, `GeometryEnvironment.ts`, `canonicalPaths.ts`, `navigator.ts`): **42**, импортов UI-модулей и пакетов (`react`, `react-dom`, `vite`, `lucide-react`, `tailwindcss`): **0**.
   - Проверка `vite.config.ts` (нет regex-алиаса `researchFindingPersistence`) и `src/types.ts` (нет импорта `./kernel/types`) — **PASS**.
