# POST-HARDENING REGRESSION MATRIX
## Сводная матрица состояний дефектов, исправления и проверки после Pre-Migration Hardening

**Дата:** 2026-12-12  
**Статус:** Pre-Migration Hardening завершён. Все P0/P1 дефекты закрыты, публичные контракты собраны в `dist/`, независимость подтверждена.

---

## 1. Регрессионная матрица дефектов (`STG-1` – `STG-5`)

| ID | Описание дефекта | Модуль / Файл | Статус до hardening | Статус после hardening | Как проверено |
|---|---|---|---|---|---|
| `DEF-01` | Двойной поворот радиальных лучей | `src/engines/viewport/circularGrid.ts` | Открыт (P0) | **Исправлен** | `npm run test:circular-grid` (`T5.4`, `T5.5` — угловое расхождение 0°) |
| `DEF-02` | Декартова сетка не зависела от слоя `coordinateSystem` | `src/components/CanvasStage.tsx` | Открыт (P0) | **Исправлен** | `npm run test:layers`, `npm run build` |
| `DEF-03` | Ошибочный расчет `midU` для Floating Arc Pills при перестановке вершин | `src/engines/viewport/semanticIdentity.ts` | Открыт (P1) | **Исправлен** | `npm run test:identity` (`T11.1–T11.6` для циклически пермутированных вершин) |
| `DEF-04a` | Жесткий `sourceView: 'canvas'` для всех hover-событий | `src/App.tsx`, таблицы, RelationMap, Textbook | Открыт (P1) | **Исправлен** | `npm run test:identity` (`T11.7–T11.8` для всех источников) |
| `DEF-04c` | Отсутствие ореола выделения неактивной плоскости в Overlay-режиме | `src/components/CanvasStage.tsx` | Открыт (P1) | **Исправлен** | `npm run test:identity` (`T11.9–T11.11`) |
| `DEF-04b` | Неполная интеграция клик-селекции с текстовым учебником и паспортом | `InteractiveTextbook.tsx`, `PgsPassportView.tsx` | Открыт (P2) | **Зафиксирован (P2)** | Отложен до v1.x Stand (не блокирует split) |
| `DEF-05` | Отсутствие стека Redo (поддерживается только Undo) | `src/engines/geometryHistory.ts`, `App.tsx` | Открыт (P2) | **Зафиксирован (P2)** | Отложен до v1.x Stand |
| `ENV-01` | Отсутствие браузерного/DOM-раннера в текущем контейнере | Контейнер выполнения | Открыт (QA) | **NOT VERIFIED (в контейнере)** | Требует Playwright/Chromium в целевом CI/CD |

---

## 2. Состояние публичных контрактов и пакетов

- **Пакет `ai-geometry-skill/contracts`:**
  - Полностью собран в `dist/contracts/` (`index.js` + `index.d.ts` + source maps).
  - Спецификация `package.json` `"exports"` указывает на скомпилированные файлы (`dist/contracts/index.js` / `.d.ts`).
  - Проверена совместимость по СеМверу (`^1.0.0`) через `testPublicContracts.ts`.
- **Headless Skill Runtime:**
  - Собран в `dist/headless/` (`index.js` + `index.d.ts`).
  - `private: true` сохраняет защиту от публичной npm-публикации при поддержке GitHub-зависимостей и локальных file-ссылок.

---

## 3. Состояние независимых сборок

- **AI Geometry Skill (Skill-контур):**
  - Изолирован от UI, React, DOM, Vite.
  - Компилируется независимо через `tsconfig.skill.json` и `tsconfig.build.json`.
- **Geometry Stand (Stand-контур):**
  - Потребляет Shared-контракты как внешнюю зависимость.
  - Проверен во временном каталоге (`/tmp/geometry-stand-test`) с использованием `file:/app/applet` без локальных paths-алиасов монорепозитория. Установка и `vite build` завершились успешно.
