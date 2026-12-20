# 0002. Next.js App Router; модули с core/ и adapters/

- Дата: 2026-12-20 (подход перенесён из MaPact, ADR 0002)
- Статус: принято

## Контекст
Базовый TS-шаблон рассчитан на Node без сборки и SQLite. Спека 0001 требует Next.js, Vercel Hobby и CLI, а БД в MVP нет.

## Решение
- Next.js 16, React 19, Tailwind v4, TypeScript 6; алиас `@/` → `src/`.
- Модуль = `index.ts` + `core/` (чистое ядро) + `adapters/` (сеть). Две независимые оболочки: `app/` и `cli/`.
- `dependency-cruiser` дополнительно запрещает импорты между `app/` и `cli/`, а также из модулей и `shared/` в них.
- `security/detect-object-injection` выключено для `src/`: правило не видит типов и помечает каждый доступ по union-ключу.
- `check` из 7 этапов: prettier, eslint, tsc, dependency-cruiser, размер файлов, vitest, `npm audit --omit=dev`.
- CLI запускается через `tsx` (dev-зависимость): Node не понимает алиас `@/`.
- 5 заголовков безопасности: CSP, Permissions-Policy, X-Content-Type-Options, Referrer-Policy, X-Frame-Options.

## Последствия
- `npm run build` в `check` не входит (долго): запускать перед слиянием.
- В CSP остаётся `script-src 'unsafe-inline'`: встроенные скрипты Next.js на статической странице без nonce иначе не работают.
- Лимит запросов хранится в памяти экземпляра, на Vercel он мягкий.
