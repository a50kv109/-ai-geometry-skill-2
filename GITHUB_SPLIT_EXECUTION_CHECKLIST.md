# GITHUB SPLIT EXECUTION CHECKLIST
## Пошаговый чек-лист физического разделения репозиториев (готово к выполнению по разрешению)

**Дата:** 2026-12-12  
**Статус:** Ожидание отдельного разрешения пользователя.

---

## Чек-лист по шагам

- [x] **Шаг 1. Предмиграционный ремонт и аудит:**
  - Завершены STG-1 – STG-5 и CP-5.1.
  - Исправлены дефекты `DEF-01`..`DEF-04c`.
  - Проведены статические проверки типов и полный прогон тестов (`39/39` PASS).
- [x] **Шаг 2. Развязка утечек и упаковка контрактов:**
  - `ResearchObservationPanel` переведён на `SharedResearchFindingPort`.
  - Удалён regex-алиас из `vite.config.ts`.
  - Создан `tsconfig.build.json` и настроены экспортные точки `dist/contracts/` и `dist/headless/` в `package.json`.
- [x] **Шаг 3. Верификация независимости:**
  - Проведена проверка установки в изолированном временном каталоге с внешней ссылкой на Skill.
  - Подтверждено отсутствие локальных `paths`-зависимостей при внешнем разрешении `ai-geometry-skill/contracts`.
- [ ] **Шаг 4. Создание GitHub-репозитория `geometry-reasoning-stand` (по разрешению):**
  - Инициализировать новый пустой репозиторий на GitHub.
  - Скопировать файлы Категории B (Stand) в новый репозиторий.
  - Обновить `package.json` Stand для использования GitHub-зависимости `"ai-geometry-skill": "github:a50kv109/-ai-geometry-skill-2#contracts-v1.0.0"`.
- [ ] **Шаг 5. Очистка репозитория `ai-geometry-skill` (по разрешению):**
  - Удалить UI-компоненты стенда из репозитория Skill.
  - Оставить в `ai-geometry-skill` только `src/kernel/`, `src/headless/`, `src/environment/`, `src/contracts/`, `src/engines/` (без viewport/UI), `src/adapters/`, `src/tools/`, `src/utils/`, `src/experimental/`, теги и документацию.
- [ ] **Шаг 6. Финальный CI-прогон в обоих репозиториях:**
  - Запуск тестов и сборки в репозитории Skill.
  - Запуск `npm install && npm run build` в репозитории Stand.
