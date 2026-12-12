# CONTRACTS PACKAGE BUILD REPORT
## Отчёт о сборке и структуре публичного пакета контрактов (`ai-geometry-skill/contracts`)

**Дата:** 2026-12-12  
**Инструмент сборки:** `tsc -p tsconfig.build.json`

---

## 1. Конфигурация компиляции (`tsconfig.build.json`)

Для создания переносимого пакета контрактов и headless-ядра без зависимости от React, Vite, DOM или UI-компонентов Stand настроен специализированный профиль сборки `tsconfig.build.json`:
- Выходная директория: `./dist/`
- Генерация деклараций: `declaration: true`, `declarationMap: true`, `sourceMap: true`
- Исключённые модули: `src/engines/viewport/`, UI-компоненты (`src/components/`, `src/presentation/`, `src/i18n/`), `App.tsx`, `main.tsx`.
- Включённые модули: `src/types.ts`, `src/headless/`, `src/contracts/`, базовый SSOT-слой (`constructionCore.ts`, `geometryState.ts`, `geometryIntersections.ts`, `dependencyRecomputer.ts`, солверы построений, `pgs/`, `configuration/`, `research/`).

---

## 2. Структура сгенерированных артефактов (`dist/`)

После выполнения `npm run build:pkg` (`tsc -p tsconfig.build.json`) в корне проекта создаются:
- **`dist/contracts/index.js`** — скомпилированный ES-модуль публичных контрактов.
- **`dist/contracts/index.d.ts`** — TypeScript декларации типов контрактов.
- **`dist/contracts/index.d.ts.map`**, **`dist/contracts/index.js.map`** — карты исходного кода.
- **`dist/headless/index.js`** — скомпилированная точка входа для ИИ-агентов.
- **`dist/headless/index.d.ts`** — декларации типов headless-сессии.
- Скомпилированные вспомогательные модули Shared-слоя (`dist/engines/`, `dist/utils/`, etc.).

---

## 3. Маппинг экспортов в `package.json`

```json
  "exports": {
    ".": {
      "types": "./dist/headless/index.d.ts",
      "import": "./dist/headless/index.js",
      "default": "./dist/headless/index.js"
    },
    "./contracts": {
      "types": "./dist/contracts/index.d.ts",
      "import": "./dist/contracts/index.js",
      "default": "./dist/contracts/index.js"
    }
  }
```

Это гарантирует, что внешние потребители (включая `geometry-reasoning-stand`) получают готовые скомпилированные модули и точные типы без необходимости компилировать исходные `.ts` файлы Skill на своей стороне.
