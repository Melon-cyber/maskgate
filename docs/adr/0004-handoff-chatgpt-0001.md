# 0004. Передача ChatGPT: scanner и exploit_lab

- Дата: 2026-12-20
- Статус: принято

## Контекст
Каркас, контракты, API-роуты, CLI и UI готовы в ветке `agent/claude/0001-maskgate`. Движки — заглушки: вердикт всегда `BLOCK`,
атака не выполняется. Подключать ничего не нужно: после замены двух `index.ts` роуты, CLI и UI работают с настоящими движками.

## Передача
- Кому: ChatGPT (Астра 6.3)
- Задача: 0001 MaskGate — движки `scanner` и `exploit_lab`, размер L
- Ветка: `agent/chatgpt/0001-maskgate-core` от `agent/claude/0001-maskgate` (коммит 868d464), в отдельном `git worktree`, чтобы не мешать Claude
- Прочитать: `AGENTS.md`, `docs/specs/0001-maskgate-mvp.md` (разделы 3–5), `docs/adr/0003-engine-contracts.md`,
  `src/shared/contracts/*` (начать с `engines.ts`), `src/shared/presets/index.ts`, `src/app/api/_lib/lab.ts`
- Сделать:
  1. **`src/modules/scanner/`** — заменить заглушку, экспорт `scanner: Scanner` с `engine: "live"`.
     - `core/secrets.ts`: секреты AC-1 (JWT и `service_role`, `AKIA…`, `sk_live_…`, `AIza…`) → `[REDACTED_SECRET_n]`. Одинаковый секрет
       маскируется во всех файлах. Исходного значения нет ни в `maskedFiles`, ни в `evidence`, ни в `title`.
     - `core/manifests.ts` и `adapters/slopsquatting.ts`: npm (включая `@scope/name`) и PyPI только через `deps.fetch`, хосты фиксированы,
       с таймаутом и лимитом параллельных запросов. 404 → `SLOPSQUATTING_RISK` и находка `CRITICAL`; сетевая ошибка, 429 и 5xx →
       `UNVERIFIED_NETWORK` без `CRITICAL` (AC-2).
     - `core/rls_sql.ts`: `USING (true)`, таблица без `ENABLE ROW LEVEL SECURITY`, SQL из шаблонной строки, N+1; файл, строка и OWASP (AC-3).
     - `core/scoring.ts`: `BLOCK` при любой `CRITICAL`, причины понятными английскими фразами — их показывает UI.
     - Весь скан укладывается в 5 секунд: на аудит репозитория по AC-7 есть 15, из них до 5 уходит на GitHub и до 8 на одну попытку Gemini.
  2. **`src/modules/exploit_lab/`** — заменить заглушку, экспорт `exploitLab: ExploitLab` с `engine: "live"`.
     - `handleInvoice`: 401 без токена; Bob к `inv_alice_01` — 200 с данными Alice в `vulnerable` и 403 в `patched`; Alice к своему — 200 в обоих.
     - `attack` и `verifyPatch` шлют один и тот же запрос через `deps.send`; отличается только `?lab=patched`. Статус берётся из настоящего
       ответа: `EXPLOIT_PROVEN` — 200 и в теле данные Alice, `PATCH_VERIFIED` — 403, иначе `NOT_PROVEN`.
     - `curl` работает против `origin`; `vitestTest` падает на уязвимом коде и проходит на исправленном.
     - `scenario`: `patchDiff` и исходники `files.vulnerable` / `files.patched`. В уязвимых — все 4 бага, в исправленных ни одного, иначе
       гейт не станет `SHIP`. Токены и ключи вымышленные; похожие на настоящие собирать из частей.
  3. **`tests/`** — сценарии AC-1…AC-8 на настоящих движках, ответы `scanner.scan`, `/api/scan/*` и `/api/lab/*` проходят через Zod-схемы.
     Ожидания примеров: Vibe-coded SaaS и Slopsquatted app — `BLOCK`, Clean app — `SHIP`. Реестры в тестах подменять, живую сеть — один ручной прогон.
  4. Нужна правка `src/shared/`, `src/app/` или `src/cli/` — не менять самому: баг-репорт в `docs/qa/bugs/` и «Передача» Claude.
- Готово, когда: `npm run check` и `npm run build` зелёные, в двух `index.ts` нет строки `// STUB`, «Launch AI Attack» даёт
  `EXPLOIT_PROVEN` и `BLOCK`, «Apply Patch & Re-Attack» — `PATCH_VERIFIED` и `SHIP`; в конце блок «Передача» для Claude.
