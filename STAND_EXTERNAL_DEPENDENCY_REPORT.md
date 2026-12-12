# STAND EXTERNAL DEPENDENCY REPORT
## Отчёт о переводе импортов Geometry Stand на внешнюю зависимость `ai-geometry-skill/contracts`

**Дата:** 2026-12-12  
**Цель:** Подготовка карты импортов для репозитория `geometry-reasoning-stand`.

---

## 1. Архитектурный принцип разделения импортов

После физического разделения репозиториев:
1. **Что остаётся в `geometry-reasoning-stand` (локально):**
   - Точки входа (`index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `vite.config.ts`, `metadata.json`).
   - Все UI-компоненты (`src/components/**`, вкл. таблицы, учебник, инспектор, панели).
   - Графический контур STG-1 – STG-5 (`src/engines/viewport/*`, `classicalEngine.ts`, `matrixEngine.ts`, `geometryHistory.ts`).
   - Контроллеры стенда и локальный адаптер наблюдений (`src/engines/research/standSessionController.ts`, `researchFindingBrowserAdapter.ts`, etc.).
   - Локализация (`src/i18n/*`), образовательные карточки (`src/presentation/*`) и утилиты интерфейса (`src/utils/units.ts`).
2. **Что импортируется из внешней зависимости `ai-geometry-skill/contracts`:**
   - Базовые геометрические типы и контракты (`VertexId`, `VertexPoint`, `ActiveHighlight`, `ScaleMode`, `EngineResult`, etc.).
   - Авторитетный SSOT геометрического состояния и команды (`FullGeometryState`, `createDefaultGeometryState`, `dispatchGeometryCommand`, `GeometryCommand`).
   - Аналитические солверы и пересечения (`computeGeometryBase`, `geometryIntersections`, `dependencyRecomputer`, перпендикуляры, биссектрисы, `parametricAngleSolver`, `temporalObserver`).
   - Протокол обмена PGS-2D (`PGS2DPassport`, `projectStateToPgsPassport`, `verifyPgsPassportAsReceiver`, `importPgsPassport`, etc.).
   - Проектор конфигурации GCM-01 и исследовательские ядра (`buildConfigurationView`, `clonePlane1ToPlane2`, канонические правила, граф исследований).

---

## 2. Карта переключения импортов в Stand

При инициализации репозитория `geometry-reasoning-stand` импорты общих модулей в коде Stand должны разрешаться через пакет `ai-geometry-skill/contracts`:

| Что импортируется | Старый путь (монорепозиторий) | Новый путь (`geometry-reasoning-stand`) |
|---|---|---|
| `FullGeometryState`, `GeometryCommand`, `createDefaultGeometryState`, `dispatchGeometryCommand` | `'../engines/constructionCore'` | `'ai-geometry-skill/contracts'` |
| `computeGeometryBase`, `normalizeU`, `formatCircleFraction` | `'../engines/geometryState'` | `'ai-geometry-skill/contracts'` |
| `GEOMETRY_MIN_ABSOLUTE_TOLERANCE`, пересечения | `'../engines/geometryIntersections'` | `'ai-geometry-skill/contracts'` |
| PGS-2D паспорта и проекторы | `'../engines/pgs/...'` | `'ai-geometry-skill/contracts'` |
| GCM-01 конфигурация и `buildConfigurationView` | `'../engines/configuration/...'` | `'ai-geometry-skill/contracts'` |
| Клонирование плоскостей (`clonePlane1ToPlane2`) | `'../engines/research/planeClone'` | `'ai-geometry-skill/contracts'` |
| Исследовательские модели и правила | `'../engines/research/...'` | `'ai-geometry-skill/contracts'` |

---

## 3. Проверка независимой установки

Проведена тестовая сборка Stand во временном каталоге с установкой Skill как file/git-зависимости (`file:/app/applet`), подтвердившая:
- Успешное выполнение `npm install` (44 пакета разрешены без ошибок).
- Корректное разрешение subpath-экспорта `ai-geometry-skill/contracts`.
- Работоспособность импортов контрактов без локальных `paths`-алиасов.
