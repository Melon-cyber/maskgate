# 0001. MaskGate MVP — аудит

- Аудитор: Gemini (Antigravity) · Дата: 2026-12-23
- Ветка: `agent/claude/0001-maskgate` (код `45b186a`, передача `61fe930`, ADR 0006). Контекст: по ADR 0005 движки и тесты написал Claude после отказа ChatGPT; данный независимый аудит заменяет отдельный QA-этап ChatGPT.
- **Вердикт: pass** (по **AC-1…AC-9**; **AC-10** — `pending`, следующий этап публикации, деплоя и видео)

## Соответствие спеке

| Критерий приёмки | Где реализован | Каким тестом покрыт | Ок? |
| --- | --- | --- | --- |
| **AC-1** (Маскировка секретов до LLM) | `src/modules/scanner/core/secrets.ts`, `src/modules/ai_auditor/core/secret-guard.ts`, `src/app/api/_lib/scan.ts` | `tests/scanner.test.ts`, `tests/api.test.ts`, `src/modules/ai_auditor/audit.test.ts` | pass |
| **AC-2** (Живой Slopsquatting-детектор) | `src/modules/scanner/core/manifests.ts`, `src/modules/scanner/adapters/registry.ts`, `src/modules/scanner/core/scoring.ts` | `tests/scanner.test.ts` | pass |
| **AC-3** (Статический линтер RLS и SQL) | `src/modules/scanner/core/rls_sql.ts`, `src/modules/scanner/core/scoring.ts` | `tests/scanner.test.ts` | pass |
| **AC-4** (AI-планировщик атак и устойчивость к 429) | `src/modules/ai_auditor/service.ts`, `src/modules/ai_auditor/adapters/gemini.ts`, `src/modules/ai_auditor/core/parse.ts`, `src/modules/ai_auditor/core/fallback.ts` | `src/modules/ai_auditor/audit.test.ts`, `src/modules/ai_auditor/gemini.test.ts`, `tests/api.test.ts` | pass |
| **AC-5** (Live Exploit Lab — доказательство взлома) | `src/modules/exploit_lab/runner.ts`, `src/modules/exploit_lab/core/handler.ts`, `src/modules/exploit_lab/core/evidence.ts`, `src/app/api/lab/attack/route.ts` | `tests/exploit-lab.test.ts`, `tests/api.test.ts` | pass |
| **AC-6** (Live Exploit Lab — верификация патча) | `src/modules/exploit_lab/runner.ts`, `src/app/api/_lib/lab.ts`, `src/app/api/lab/verify-patch/route.ts` | `tests/exploit-lab.test.ts`, `tests/api.test.ts`, `src/app/api/_lib/lab.test.ts` | pass |
| **AC-7** (Аудит GitHub URL и защита от SSRF) | `src/modules/github_ingest/core/repo-url.ts`, `src/modules/github_ingest/adapters/github.ts`, `src/app/api/scan/github/route.ts` | `src/modules/github_ingest/github.test.ts` (26 тестов), `tests/api.test.ts` | pass (живой замер `< 15 с` с подключёнными движками повторить после деплоя на Vercel) |
| **AC-8** (CLI-инструмент) | `src/cli/main.ts`, `src/cli/scan-command.ts`, `src/cli/files.ts` | `tests/cli.test.ts`, `src/cli/scan-command.test.ts` | pass |
| **AC-9** (Единая зелёная проверка `npm run check`) | `scripts/check.mjs` + конфиги | 7/7 этапов зелёные, 15 файлов / 105 тестов, 0 уязвимостей | pass |
| **AC-10** (Готовность к сдаче на Devpost) | Публичный репозиторий GitHub, деплой на Vercel Hobby, `README.md`, демо-видео ≤ 3 мин | не начато (следующий этап) | pending |

## Архитектура

- `dependency-cruiser`: 85 модулей, 227 зависимостей, 0 нарушений.
- Лимит размера файлов (300 warn / 400 error): чисто; максимум 171 строка (`tests/scanner.test.ts`), далее `src/modules/scanner/core/rls_sql.ts` (155), `src/modules/ai_auditor/adapters/gemini.ts` и `src/app/gate/repo-panel.tsx` (139).
- UI-скриншоты `docs/ui/0001/` (`02-lab-exploit-proven-1440.png`, `03-lab-patch-verified-1440.png`, `05-repo-block-1440.png`, `02-lab-exploit-proven-375.png`): минималистичный интерфейс с 2 вкладками, визуальный шлагбаум (`BLOCK` → `SHIP`), без горизонтального переполнения страницы.
- Подавлений почти нет: 3 обоснованных `eslint-disable` (`src/cli/files.ts:7`, `tests/cli.test.ts:21,23`), 0 `@ts-ignore`, 0 `@ts-expect-error`, 0 `any`, 0 `NEXT_PUBLIC_`.

## Безопасность

- **Оригинальность / таймстамп ForgeHacks:** самый ранний коммит `45cb8fe` — `2026-12-20 22:31:21 +0500` (строго после `2026-12-20 22:00:00 +0500` по Астане); свежие коммиты `2486e01` (`2026-12-23 16:25:25 +0500`), `45b186a` (`2026-12-23 18:40:17 +0500`), `61fe930` (`2026-12-23 19:25:02 +0500`).
- **Отсутствие секретов в истории и индексе:** `git log --all -S "AIzaSy" --oneline` пусто; из `.env*` отслеживается только `.env.example`.
- **Двойной барьер секретов:** `src/modules/scanner/core/secrets.ts` маскирует до отправки, `src/modules/ai_auditor/core/secret-guard.ts` повторно проверяет перед Gemini, `src/app/api/_lib/scan.ts:20` вырезает `maskedFiles` из HTTP-ответа; `import "server-only"` в `src/app/api/_lib/deps.ts:5`.
- **SSRF закрыт:** `src/modules/github_ingest/core/repo-url.ts:11-36`, `src/modules/github_ingest/adapters/github.ts:40,63`, `src/modules/scanner/adapters/registry.ts:25-30` (фиксированные хосты, `redirect: "error"`).
- **Потоковый лимит тела 64 KiB UTF-8:** `src/app/api/_lib/http.ts:18-21`, `src/shared/read-limited.ts:14-18`.
- **Rate limit:** `src/app/api/_lib/deps.ts:20-23` (30 scan / 60 lab / 12 AI за 10 мин).
- **Заголовки безопасности:** 5 заголовков безопасности + `poweredByHeader: false` в `next.config.ts:4-31` (HSTS добавляет Vercel в проде; CSP содержит `'unsafe-inline'` в `script-src` на строке 4 и `style-src` на строке 9 для совместимости с Next.js; `'unsafe-eval'` включается только при `NODE_ENV === "development"`).
- **Вердикты и статусы атаки задаёт только код:** `src/modules/scanner/core/scoring.ts:102`, `src/modules/exploit_lab/core/evidence.ts:7-23`, `src/app/api/_lib/lab.ts:24-45`, `src/modules/ai_auditor/core/parse.ts:13-14,52`.
- **Песочница строго in-process с вымышленными данными:** `src/app/api/_lib/lab.ts:12,53`, `Alice's Bakery (demo)` / `Bob's Bikes (demo)` в `src/modules/exploit_lab/core/data.ts:13-37`.
- **Зависимости:** `npm audit --omit=dev` — 0 уязвимостей.
- **Известный нюанс из передачи:** живой Gemini с ключом пользователя дал реальный план в 3/8 запросов, в остальных 5 — детерминированный fallback из-за `503` у Google (ответ ≤ 6,1 с); детекторы SQL и проверки владельца — эвристические по тексту.

## Качество тестов

- `npm run check`: 7/7 этапов зелёные (Prettier, ESLint strict/security/next/functional, `tsc` strict, `dependency-cruiser`, лимит размера файлов, Vitest v5.1.2 — 15 файлов / 105 тестов за 3,48 с, `npm audit --omit=dev` — 0 уязвимостей).
- Реальные проверки безопасности: `tests/api.test.ts:47-64` (сырой секрет не попадает ни в замоканный Gemini, ни в HTTP-тело), `tests/api.test.ts:76-86` (SSRF-адреса дают `400` и `fetchMock` не вызывается), `tests/exploit-lab.test.ts:74-85` (`NOT_PROVEN` при некорректном ответе сервера), `tests/cli.test.ts` (коды выхода `1`/`0` и отсутствие секрета в выводе).

## Замечания (по важности)

1. **[Среднее / открытый этап AC-10]** `docs/specs/0001-maskgate-mvp.md` (AC-10): нет публичного репозитория GitHub, деплоя на Vercel и демо-видео; после деплоя на Vercel перемерить живой `POST /api/scan/github` (например, `https://github.com/vercel/ms`) с подключёнными движками, чтобы подтвердить `< 15 с`.
2. **[Низкое — защита в глубину]** `src/modules/ai_auditor/core/secret-guard.ts:18`: второй барьер ловит пары `key="value"` в одинарных/двойных кавычках, но не ловит некавыченные строки `.env` и литералы в обратных кавычках (в отличие от `src/modules/scanner/core/secrets.ts:40,46`). Сейчас безопасно, так как сканер маскирует первым.
3. **[Низкое — реестры пакетов]** `src/modules/scanner/adapters/registry.ts:27`: `redirect: "error"` надёжно блокирует SSRF, но при `301`/`308` от npm/PyPI на канонический URL пакет получит `UNVERIFIED_NETWORK` (никогда не ложный `CRITICAL`).
4. **[Низкое — UX длинных команд]** `src/app/gate/trace-view.tsx` (видно на `docs/ui/0001/02-lab-exploit-proven-1440.png` и `02-lab-exploit-proven-375.png`): длинная команда `curl` и строки diff обрезаются по горизонтали внутри тёмного контейнера со скроллом; кнопка `Copy curl` улучшила бы UX для жюри.
5. **[Инфо — память лимитера и раскладка тестов]** `src/app/api/_lib/rate-limit.ts:13` очищает всю `Map` при `hits.size > 5_000` (приемлемый компромисс для stateless Vercel Hobby); ядро `src/modules/scanner/core/*` и `src/modules/exploit_lab/core/*` покрыто сценарными тестами в `tests/`, а не юнит-тестами рядом с кодом (принято в ADR 0006).

## Передача

- Кому: Марату и Claude Code · Задача: 0001 MaskGate MVP (завершение AC-10) · Сделать: после отдельного «ок» Марата слить `agent/claude/0001-maskgate` и `agent/antigravity/0001-maskgate` в `main`, создать публичный репозиторий `github.com/Melon-cyber/maskgate`, задеплоить на Vercel Hobby с `GEMINI_API_KEY`, провести smoke-тест `POST /api/scan/github` на `https://github.com/vercel/ms` (`< 15 с`), обновить `README.md`, затем передать задачу обратно Gemini для текста подачи на Devpost и 65-секундной рекламы в стиле Apple (100% живой голос Марата).
