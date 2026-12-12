# INDEPENDENT BUILD VALIDATION REPORT
## Независимая проверка сборки, типизации и регрессий Skill ↔ Stand

**Дата:** 2026-12-12  
**Репозиторий:** `/app/applet` (Pre-Migration Hardening Baseline; исходные файлы не удалялись и не перемещались).

---

## 1. Независимая проверка типов (`tsc --noEmit`)

| Контур | Команда | `tsconfig` профиль | Среда / ограничения | Результат |
|---|---|---|---|---|
| Полный проект | `npm run lint` | `tsconfig.json` | Полный workspace | **PASS (0 ошибок)** |
| **Contracts (`Shared`)** | `npm run lint:contracts` | `tsconfig.contracts.json` | `"lib": ["ES2022"]`, `"types": []` (**0 DOM, 0 React, 0 Node**) | **PASS (0 ошибок)** |
| **AI Geometry Skill** | `npm run lint:skill` | `tsconfig.skill.json` | `"lib": ["ES2022"]`, `"types": ["node"]` (**0 DOM, 0 React, 0 Vite, 0 UI**) | **PASS (0 ошибок)** |
| **Geometry Stand** | `npm run lint:stand` | `tsconfig.stand.json` | `"lib": ["ES2022", "DOM", "DOM.Iterable"]`, `exclude: src/kernel/**, src/headless/**, src/environment/**, src/engines/giem/**` | **PASS (0 ошибок)** |

Вывод: оба будущих продукта и общий слой `ai-geometry-skill/contracts` полностью самодостаточны на уровне системы типов без дублирования математического ядра.

---

## 2. Независимые сборки бандлов (`vite build` + `esbuild`)

| Артефакт | Команда | Результат | Контрольные метрики |
|---|---|---|---|
| **Stand Client Bundle** | `npm run build` (`vite build`) | **PASS** | `dist/assets/index-C1BOIAmN.js` (`1.5M`); `grep` по `node:fs\|fs/promises\|readFileSync\|researchFindingPersistence\|__vite-browser-external\|src/kernel` = **0** совпадений. |
| **Shared Contracts Bundle** | `npx esbuild src/contracts/index.ts --bundle --format=esm --platform=neutral` | **PASS** | `307.3kb` (93ms), без DOM, React и Node `fs`. *(Временный файл удалён после проверки).* |
| **Skill Headless Bundle** | `npx esbuild src/headless/index.ts --bundle --format=esm --platform=node --packages=external` | **PASS** | `318.9kb` (97ms), без React, DOM и Vite. *(Временный файл удалён после проверки).* |

---

## 3. Прогон всех обязательных тестовых наборов

| Тест-скрипт / Набор | Команда | Результат |
|---|---|---|
| Полная тестовая матрица (`39` скриптов) | `npm run test:all` | **PASS (39/39)** |
| Kernel Autonomous Tests | `npm run test:kernel` | **PASS (74/74)** |
| Environment Contract Tests | `npm run test:env` | **PASS (18/18)** |
| CP-5.1 Hardening Regressions | `npm run test:cp51` | **PASS (13/13)** |
| STG-1 Viewport Infrastructure | `npm run test:viewport` | **PASS (9/9)** |
| STG-2 Cartesian Grid | `npm run test:grid` | **PASS (9/9)** |
| STG-3 Semantic Layers | `npm run test:layers` | **PASS (4/4)** |
| STG-4 Circular Grid (+ `DEF-01`) | `npm run test:circular-grid` | **PASS (6/6)** |
| STG-5 Semantic Identity (+ `DEF-03`, `DEF-04a`, `DEF-04c`) | `npm run test:identity` | **PASS (11/11)** |
| Public Contracts & Isolation | `npm run test:contracts` | **PASS (3/3 блока)** |
| GIEM Level C (Stage A/B) | `npx tsx src/engines/giem/tests/giem_staged.test.ts` | **PASS** |
| GIEM Level C (Circumcenter) | `npx tsx src/engines/giem/tests/circumcenter.test.ts` | **PASS** |
| GIEM Level C (Area Ratio) | `npx tsx src/engines/giem/tests/areaRatio.test.ts` | **PASS** |

---

## 4. Ограничения проверки и готовность

- **Браузерный E2E (Stage 4):** в контейнере отсутствуют Chromium/Playwright; интерактивный DOM/canvas E2E-прогон не выполнялся и остаётся обязательным шагом перед публичным релизом `geometry-reasoning-stand` v1.0.
- **Статус границ:** `git push`, создание GitHub-репозиториев, удаление/перенос исходников и `CP-6` не выполнялись. Репозиторий готов к следующему шагу после отдельного разрешения.
