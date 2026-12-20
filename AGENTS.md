# maskgate — инструкция для агентов

Коротко и по делу. Полный свод правил — `knowledge/dev-principles.md` в базе Claude-Workspace.
Спека MVP — `docs/specs/0001-maskgate-mvp.md`, исследование — `docs/research/0001-ai-code-security.md`.

## Назначение
MaskGate — шлюз безопасности для AI-кода: сканер маскирует секреты и находит дыры, Gemini предлагает план атаки
по маскированному коду, а лаборатория настоящим запросом доказывает взлом и затем проверяет патч.
ForgeHacks December 2026, трек AI + Cybersecurity.

## Стек
Node.js 24+, TypeScript 6 strict, Next.js 16 (App Router), React 19, Tailwind CSS v4, Zod v4, Vitest 5; деплой — Vercel Hobby.
БД и логина нет, отправленный код не хранится. CLI запускается через `tsx`.

## Карта папок
```
src/
  app/                         Next.js: страница, UI (gate/), роуты api/** (тонкая оболочка)
    api/_lib/                  deps (env → клиенты, server-only), http (readJson, 64 КиБ), rate-limit, scan, lab
  cli/                         maskgate scan <dir> [--json]
  shared/                      общее без бизнес-логики; модули, app и cli НЕ импортирует
    contracts/                 Zod-контракты; engines.ts — сигнатуры движков ChatGPT (ADR 0003)
    presets/                   3 примера: Vibe-coded SaaS, Slopsquatted app, Clean app
    file-selection.ts          какие файлы проверять (одни правила для GitHub и CLI)
  modules/<модуль>/            index.ts — ЕДИНСТВЕННЫЙ вход; core/ — чистое ядро; adapters/ — сеть
    scanner/                   маскировка, детекторы, реестры, вердикт (ChatGPT; сейчас // STUB)
    exploit_lab/               VibeInvoices и Exploit Runner (ChatGPT; сейчас // STUB)
    ai_auditor/                план атаки: Gemini или fallback (Claude)
    github_ingest/             чтение публичного репозитория, защита от SSRF (Claude)
tests/                         сценарные, регрессионные и security-тесты (ChatGPT); юнит-тесты — рядом с кодом
docs/                          specs, research, adr, qa, audits, ui
```
Импорты — через алиас `@/` без расширения; `enum` и `namespace` запрещены.

## Команды
```powershell
npm install                  # зависимости по package-lock.json
npm run check                # ЕДИНАЯ проверка, 7 этапов (Definition of Done)
npm run check:fix            # сначала prettier --write и eslint --fix
npm run dev                  # http://localhost:3000, ключи из .env.local (он в .gitignore)
npm run build                # продакшен-сборка, как на Vercel
npm run cli -- scan . --json # код выхода: 0 SHIP, 1 BLOCK, 2 ошибка
```
`package.json → overrides` закрывает уязвимость `deepmerge-ts` в `eslint-plugin-functional`; убрать, когда плагин обновит зависимость.

## Архитектура (обязательно)
- Модули видят друг друга, а `app/` и `cli/` видят модули **только** через `index.ts`.
- **Ядро** (`core/`): без IO, сети, `process`, времени, случайности, `let` и мутаций. Из npm — только `zod`.
- **Секреты:** в `ai_auditor` идут только `ScanReport.maskedFiles`. Перед вызовом Gemini работает независимая проверка
  `core/secret-guard.ts`. Исходное значение секрета не попадает в ответы API, логи и находки.
- **Вердикт SHIP/BLOCK и факты задаёт только код.** Ответ модели проходит Zod и `core/parse.ts`; слова о вердикте отбрасываются.
- **SSRF:** из URL берём только owner и repo, адреса запросов строит код, редиректы запрещены.
- **Роуты** тонкие: лимит запросов → `readJson(request, Schema)` → функция модуля → JSON. Ключи — только в `deps.ts`.
- Лаборатория не хранит состояние на сервере: режим задаёт параметр `?lab=patched`.

## Definition of Done
1. `npm run check` зелёный.
2. У функций ядра — юнит-тесты, у адаптеров — тесты с подменённым `fetch`.
3. UI-изменение — скриншоты 375 / 768 / 1440 в `docs/ui/0001/`, без горизонтального скролла.
4. Архитектурное решение → ADR в `docs/adr/`.
5. Файл не длиннее 300 строк (с 400 — ошибка). В диффе нет секретов и `.env*`.

## Команда агентов (задача 0001, спека — раздел 5)
| Агент | Роль | Пишет ТОЛЬКО в | Ветка |
|---|---|---|---|
| Claude (Claude Code) | главный разработчик, UI-инженер | `AGENTS.md`, конфиги, `scripts/`, `src/shared/`, `src/modules/ai_auditor/`, `src/modules/github_ingest/`, `src/cli/`, `src/app/`, `docs/ui/`, `docs/adr/`, `README.md` | `agent/claude/0001-maskgate` |
| ChatGPT (Codex) | алгоритмист, дебаггер, QA-лид | `src/modules/scanner/`, `src/modules/exploit_lab/`, `tests/`, `docs/qa/` | `agent/chatgpt/0001-maskgate-core`, `agent/chatgpt/qa-0001` |
| Gemini (Antigravity) | стратег, ресерчер, аудитор | `docs/research/`, `docs/specs/`, `docs/audits/` | `agent/antigravity/0001-maskgate` |

- Читать можно всё; чужие файлы не править — замечание в свой артефакт. В `main` не коммитить; пушить — только по просьбе пользователя.
- Исключение: Claude создал заглушки `index.ts` в `scanner/` и `exploit_lab/` (первая строка `// STUB`); ChatGPT заменяет их целиком.
- Контракты (`src/shared/contracts/*`) меняет только Claude; нужна правка — баг-репорт в `docs/qa/bugs/` и «Передача».
- **Этапы (L):** ресёрч и спека → каркас Claude → движки ChatGPT → QA → аудит Gemini → слияние в `main` делает Claude
  после `pass` и «ок» пользователя. `rework` — возврат на этап; больше двух кругов — решает пользователь.
- **Баг:** сначала падающий тест в `tests/` и диагноз (`docs/qa/bugs/`). Логика движков — ChatGPT; UI и архитектура — Claude.
- Шаблоны артефактов — `0000-template.md` в каждой папке `docs/*/`.
- **Передача:** каждый этап заканчивается блоком (в чате и в конце артефакта):
  ```
  ## Передача
  - Кому: <Gemini | Claude | ChatGPT | пользователю>
  - Задача: NNNN <название>, размер S/M/L
  - Ветка: agent/<имя>/<задача> (коммит <hash>)
  - Прочитать: <файлы>
  - Сделать: <1–3 пункта>
  - Готово, когда: <проверяемый критерий>
  ```

## Процедуры (локальные скиллы)
- Новая операция в модуле — `.claude/skills/add-slice/SKILL.md`.
- Новый модуль — `.claude/skills/add-module/SKILL.md`.

## Чего НЕ делать
- Не импортировать внутренности чужого модуля — только его `index.ts`.
- Не выдавать `SHIP`, `EXPLOIT_PROVEN` или `PATCH_VERIFIED` без настоящей проверки: заглушки всегда дают `BLOCK`.
- Не писать в код ничего похожего на настоящий ключ одной строкой: примеры собирать из частей.
- Не снимать лимиты тела, частоты запросов и объёма файлов у `/api/*`.
- Не ослаблять строгость (`any`, `@ts-expect-error`, `eslint-disable`) без комментария «почему».
- Не отключать и не обходить проверки `check`, не править их конфиги ради зелёного прогона.
<!-- Сюда — по одному короткому правилу после каждого промаха агента. -->
