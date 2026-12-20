---
name: add-slice
description: Добавить новый вертикальный срез (фичу) в модуль TypeScript-проекта — schema, core, repo, handler и тест в одной папке, экспорт через index.ts модуля. Используй, когда нужно добавить эндпоинт, команду или операцию.
---

# Новый срез

1. Имя — `глагол-существительное` (`archive-note`). Папка: `src/modules/<модуль>/features/<срез>/`.
2. `schema.ts` — Zod: `z.strictObject({...}).readonly()` для входа и выхода; тип — `z.infer`.
3. `core.ts` — чистые функции, типы `Readonly<{...}>` / `ReadonlyArray`. Без `let`, мутаций, `new Date()`,
   `Date.now()`, `Math.random()`, `process`, импортов `node:*` и npm-пакетов — время и случайность аргументами.
4. `repo.ts` — SQL только к таблицам своего модуля (`<модуль>_*`); новые таблицы — в `db.ts` модуля.
5. `handler.ts` — `Schema.parse(input) → core → repo`, зависимости — объектом `deps: Readonly<{...}>`.
6. `<срез>.test.ts` — тесты ядра без моков + тест оболочки на `new DatabaseSync(":memory:")`.
7. Если срез нужен соседям или `main.ts` — экспортировать из `index.ts` модуля.
8. `npm run check` — зелёный. Файл > 300 строк — разделить.
