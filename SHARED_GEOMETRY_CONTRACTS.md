# SHARED GEOMETRY CONTRACTS
## Спецификация общего архитектурного слоя (`ai-geometry-skill` ↔ `geometry-reasoning-stand`)

**Статус:** Архитектурная спецификация для подготовки выделения `geometry-reasoning-stand`.  
**Принцип:** **Физически — два репозитория; архитектурно — один общий контрактный слой (`ai-geometry-skill/contracts`), без создания третьего GitHub-репозитория.**

---

## 1. Назначение Shared-слоя

Общий контрактный слой гарантирует, что `ai-geometry-skill` (верификатор и headless-среда ИИ) и `geometry-reasoning-stand` (интерактивная графическая лаборатория) используют **единую математическую истину** без дублирования формул, допусков и форматов обмена:

- **Единый `FullGeometryState` (`SSOT`)** и команды его трансформации;
- **Единые аналитические солверы** (пересечения, макропостроения, угловой солвер, допуск $\varepsilon = 10^{-4}$);
- **Единый Zero-Trust формат обмена `PGS-2D`** (`pgsProjector`, `pgsValidator`, `pgsReceiverVerifier`);
- **Единый семантический проектор конфигурации `GCM-01`** и правила `S1–S4`;
- **Будущий шлюз `Geometry Reasoning Interface (GRI)`**: формат передачи гипотез со стенда в Skill и возврата формально проверенных результатов.

> **Жёсткое ограничение:** Shared-слой содержит **только чистый платформо-независимый TypeScript** (`0` импортов из `react`, `vite`, `dom`, и `0` импортов Node `fs` / `process` / `path`).

---

## 2. Состав модулей Shared-слоя (33 канонических файла)

Ниже перечислены модули, фактически находящиеся на пересечении реальных импортов Skill и Stand (подтверждено статическим анализом графа зависимостей).

### Группа C1. Базовые геометрические типы и контракты (`types`)
| Модуль | Ответственность | Требуемое действие при экстракции |
|---|---|---|
| `src/types.ts` | `VertexId`, `VertexPoint`, `TriangleClass`, `ArcInfo`, `EngineResult`, `GeometrySource`, `GeometrySnapshot`, `GeometryTransition`, `StructuralInvariantStatus`, `ScaleMode`, `ActiveHighlight` | **Удалить строки 173–178** (неиспользуемый реэкспорт 4 типов из `./kernel/types`), чтобы полностью оборвать связь с `src/kernel/`. |

### Группа C2. Ядро состояния чертежа и аналитические солверы (`geometry-core`)
| Модуль | Ключевые экспортируемые контракты | Зависимости |
|---|---|---|
| `src/engines/constructionCore.ts` | `FullGeometryState`, `GeometryPoint`, `GeometrySegment`, `GeometryLine`, `GeometryCircle`, `GeometryCommand`, `createDefaultGeometryState`, `dispatchGeometryCommand` | Чистый TS (`geometryIntersections`, `dependencyRecomputer`) |
| `src/engines/geometryState.ts` | `computeGeometryBase`, `normalizeU`, `formatCircleFraction`, barrel-экспорт солверов | `types.ts`, солверы C2 |
| `src/engines/geometryIntersections.ts` | `GEOMETRY_MIN_ABSOLUTE_TOLERANCE`, `getScaleAwareTolerance`, `isPointOnCircle`, пересечения `Line×Line`, `Line×Circle`, `Circle×Circle`, `Segment×Segment` | Чистый TS |
| `src/engines/dependencyRecomputer.ts` | Топологический пересчёт зависимых макропостроений при перемещении вершин (`move`) | `constructionCore`, солверы C2 |
| `src/engines/perpendicularLine.ts` | Построение перпендикуляра к прямой/отрезку через точку | `constructionCore` |
| `src/engines/parallelLine.ts` | Построение параллельной прямой через точку | `constructionCore` |
| `src/engines/angleBisector.ts` | Построение биссектрисы угла | `constructionCore`, `geometryIntersections` |
| `src/engines/perpendicularBisector.ts` | Построение серединного перпендикуляра | `constructionCore`, `geometryIntersections` |
| `src/engines/parametricAngleSolver.ts` | `solveTargetAngle`, `solveTriangleConfiguration` (минимальное геометрическое возмущение) | `geometryState` |
| `src/engines/invariants.ts` | Определения структурных инвариантов | `types.ts` |
| `src/engines/temporalObserver.ts` | `createGeometrySnapshot`, `computeTransition` | `types.ts`, `geometryState`, `invariants` |

### Группа C3. Протокол обмена PGS-2D (`pgs`)
| Модуль | Ключевые экспортируемые контракты | Гарантии |
|---|---|---|
| `src/engines/pgs/types.ts` | `PGS2DPassport`, `PGSImportResult`, `PGSVerificationReport` | Zero-Trust схема PGS v1.0 |
| `src/engines/pgs/pgsValidator.ts` | `validatePGSPassport` | Структурная и численная валидация JSON |
| `src/engines/pgs/pgsJsonCodec.ts` | `serializePGSPassport`, `parsePGSPassport` | Каноническая сериализация |
| `src/engines/pgs/pgsProjector.ts` | `projectGeometryToPGS` | Проекция `FullGeometryState` → `PGS2DPassport` |
| `src/engines/pgs/pgsReceiverVerifier.ts` | `verifyPGSOnReceiver` | Независимая перепроверка на стороне получателя |
| `src/engines/pgs/pgsImporter.ts` | `importPGSIntoState` | Импорт с сохранением `portableId` и откатом при опровержении |

### Группа C4. Проектор конфигурации и исследовательские модели (`configuration` + `research-core`)
| Модуль | Ключевые экспортируемые контракты | Назначение |
|---|---|---|
| `src/engines/configuration/types.ts` | `GeometryConfigurationView`, `ConfigurationRecord`, `ConfigurationViewOptions` | Типы паспорта конфигурации `GCM-01` |
| `src/engines/configuration/semanticQuantity.ts` | `extractSemanticQuantities`, `SemanticQuantity` (`S-03`) | Семантические величины и инварианты |
| `src/engines/configuration/semanticRelation.ts` | `extractSemanticConstructions`, `extractSemanticRelations` (`S-01`, `S-02`) | Отношения между объектами чертежа |
| `src/engines/configuration/configurationProjector.ts` | `buildConfigurationView` | Единый детерминированный проектор для `HeadlessGeometrySession.observe()` и `GeometryConfigurationPanel` |
| `src/engines/research/types.ts` | `PlaneId`, `Plane2WorkspaceState`, `TriangleResearchSession`, `PlaneOverlayState` | Контракты Plane 1 / Plane 2 / Overlay |
| `src/engines/research/planeClone.ts` | `clonePlane1ToPlane2`, глубокое клонирование `FullGeometryState` + реестр `portableId` | Используется в `HeadlessGeometrySession` и `standSessionController` |
| `src/engines/research/researchTypes.ts`, `experimentTypes.ts`, `researchGraphTypes.ts` | Типы наблюдений, гипотез, теорем и графа | Единый словарь исследовательского слоя |
| `src/engines/research/canonicalRules.ts`, `constructionTrace.ts`, `derivedRelations.ts`, `observationModel.ts`, `researchGraph.ts`, `crossExperimentAnalyzer.ts` | Чистые функции трассировки, вывода связей хорда↔дуга, оценки гипотез | Не имеют зависимостей от UI и Node `fs` |

---

## 3. Новый развязывающий контракт для `ResearchObservationPanel` (ликвидация утечки из `src/kernel/`)

Во время аудита выявлено, что `src/components/research/ResearchObservationPanel.tsx` напрямую импортирует:
- `src/kernel/research/researchFindingStore.ts` (который тянет `researchFindingPersistence.ts` с Node `fs`),
- `src/kernel/research/researchAttention.ts`,
- `src/kernel/research/researchSurface.ts`,
- `src/kernel/geometryGraph/researchPipeline.ts`.

Чтобы `geometry-reasoning-stand` **не импортировал `src/kernel/`** и не использовал regex-алиасы в `vite.config.ts`, в Shared-слой должен быть добавлен чистый контрактный порт (без реализации `fs`):

```typescript
// Контракт Shared (пример интерфейса без привязки к fs / kernel internals)
export interface SharedResearchFindingRecord {
  readonly id: string;
  readonly summary: string;
  readonly status: 'VERIFIED' | 'CANDIDATE' | 'REFUTED';
  readonly timestamp?: number;
}

export interface SharedResearchFindingPort {
  listFindings(): readonly SharedResearchFindingRecord[];
  saveFinding(record: SharedResearchFindingRecord): void;
  clear(): void;
}
```

- **`ai-geometry-skill`** реализует `SharedResearchFindingPort` поверх Node-файловой системы (`researchFindingStore` / `researchFindingPersistence.ts`) и `geometryGraph/researchPipeline`.
- **`geometry-reasoning-stand`** реализует `SharedResearchFindingPort` поверх `localStorage` / памяти браузера и переносит UI-агрегацию внимания/шаблонов в свой локальный адаптер без импорта `src/kernel/`.

---

## 4. Перспективный протокол: Geometry Reasoning Interface (`GRI v0.1` — задел на будущее)

Разделение на два репозитория через `Shared Geometry Contracts` закладывает чистый канал взаимодействия **«Исследование → Гипотеза → Проверка → Объяснение»**:

1. **Stand → Skill (`VerificationRequest`):** Пользователь на стенде выделяет сущность (`SemanticId`) или формулирует утверждение на базе текущей конфигурации (`PGS2DPassport` / `FullGeometryState`) и предикатов (`PERPENDICULAR_TO`, `PARALLEL_TO`, `EQUAL_LENGTH`, `POINT_ON_CIRCLE` и будущих теорем).
2. **Skill (`VerificationResponse`):** `ai-geometry-skill` разворачивает `PGS2DPassport` в изолированной `HeadlessGeometrySession`, выполняет проверку в `src/kernel/` с порогом $\varepsilon = 10^{-4}$ и возвращает:
   - детерминированный статус (`VERIFIED` | `FALSIFIED` | `CAPABILITY_GAP` | `MISMATCH`),
   - трассу вывода (`DerivationPath` / witness),
   - сертифицированный контейнер `GSASolutionArtifact`.
3. **Stand (`Presentation`):** `geometry-reasoning-stand` не вычисляет доказательство сам, а отображает подтверждённые/опровергнутые связи на холсте (`CanvasStage`), в `EntityInspectorCard` и `RelationMap` через `SemanticId`.

---

## 5. Общие тестовые контракты

Следующие тестовые наборы проверяют совместимость Shared-слоя и должны запускаться как при изменениях в `ai-geometry-skill`, так и в интеграционном CI `geometry-reasoning-stand`:

| Контрактный тест | Что проверяет |
|---|---|
| `src/engines/tests/pgsIntegration.test.ts` (`test:pgs`) | Проекция, валидация, сериализация и Zero-Trust верификация `PGS-2D` |
| `src/engines/configuration/tests/testSemanticQuantityS03.ts` (`test:s03`) | Извлечение семантических величин и отсутствие смешения углов (`GUARD-CANON-01`) |
| `src/engines/configuration/tests/testSemanticAdapterS01S02.ts` (`test:s01s02`) | Контракты построений и отношений `S-01`/`S-02` |
| `src/engines/configuration/tests/testConfigurationViewGCM01.ts` (`test:gcm01`) | Детерминированность `buildConfigurationView` |
| `src/engines/research/tests/testResearchPacket4.ts` (`test:research`) | Производные отношения и модель наблюдений |
| `src/engines/research/tests/testResearchGraphPacket6.ts` (`test:graph`) | Граф теорем и кросс-экспериментальный анализ |
| `src/engines/tests/testTemporalObserver.ts` (`test:temporal`) | Снимки, дельты и переходы `TemporalObserver` |
| `src/engines/tests/testCp51Regression.ts` (`test:cp51`, математическая часть) | Толерантности окружностей, `degenerate`, масштабы $10^{-8}\dots 10^{10}$, синхронизация $R$ |

---

## 6. Политика версионирования и совместимости

1. **SemVer для subpath-экспорта `ai-geometry-skill/contracts`:**
   - `PATCH` (`1.0.x`): исправление багов в солверах/допусках без изменения структур `FullGeometryState` или `PGS2DPassport`. Stand получает фиксы математических багов простым обновлением зависимости.
   - `MINOR` (`1.x.0`): добавление новых опциональных полей или новых `CanonicalRule` без ломки существующих контрактов.
   - `MAJOR` (`2.0.0`): ломающее изменение `FullGeometryState`, `GeometryCommand` или схемы `PGS-2D` / `GSA`.
2. **Правило обратной совместимости:** любая модификация Shared-слоя в `ai-geometry-skill` должна сопровождаться прохождением всех 8 контрактных тестов (§5) + `test:kernel` (74/74) + `test:env` (18/18).
