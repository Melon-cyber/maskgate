---
type: project
status: active
created: 2026-12-04
updated: 2026-12-04
tags:
  - project
  - spec
  - hackathon
  - cybersecurity
  - maskgate
aliases:
  - Спецификация MaskGate (0001)
---

# Спецификация 0001: MaskGate — Proof-by-Exploit Security Gate for AI-Generated Code

> **Статус:** **Утверждена пользователем (2026-12-04)** — готова к переносу в `C:\dev\maskgate\docs\specs\0001-maskgate-mvp.md` после старта хакатона **20 декабря 2026, 22:00 Астана**.
> **Хакатон:** ForgeHacks December 2026 (`https://forgehacks-december-2026.devpost.com/`), трек **AI + Cybersecurity** (*«safer AI agents»*).
> **Размер задачи:** **L** (полноценный full-stack продукт + CLI + живая песочница атак + QA + аудит; дедлайн 27 дек 22:00 Астана).
> **Правило оригинальности:** НИКАКОГО кода продукта до **20 декабря 2026, 22:00 (UTC+5)**.

---

## 1. Цель и целевая аудитория

- **Проблема:** Разработчики и вайбкодеры массово пушат AI-сгенерированный код, который компилируется (~95%), но содержит критические дыры безопасности:
  - **Slopsquatting** — 19,7% пакетов, рекомендованных LLM, не существуют (USENIX Security, 576 000 примеров кода, 205 474 уникальных галлюцинированных имени).
  - **Broken Access Control (OWASP A01)** — забытые проверки владения объектом (**IDOR**) и открытые политики **Supabase/Postgres RLS** (`USING (true)`).
  - **Утечки секретов** и **небезопасные/N+1 запросы к БД**.
  - Существующие инструменты (Supabase Advisor, Semgrep, Snyk, CodeRabbit) работают **статически** и не доказывают эксплуатируемость логических дыр реальной атакой.
- **Решение (MaskGate):** Двухслойный шлюз безопасности (**Mask** + **Gate**) для AI-кода:
  1. **Mask (детерминированный слой, 0% галлюцинаций):** находит и **маскирует секреты до отправки в LLM**, проверяет пакеты в реальном времени через публичные реестры npm и PyPI (slopsquatting), прогоняет статический линтер RLS/SQL.
  2. **AI Attack Planner (Gemini Free Tier):** анализирует *маскированный* код и схему целиком, строит структурированный план кросс-тенантной атаки (IDOR/Auth) и генерирует минимальный патч.
  3. **Gate — Proof-by-Exploit (живая песочница):** реально запускает атаку от имени `Tenant B (Bob)` к данным `Tenant A (Alice)` в встроенном уязвимом мини-SaaS (*VibeInvoices*), доказывает взлом (`200 OK` → `EXPLOIT_PROVEN`), затем применяет патч и повторной атакой доказывает защиту (`403 Forbidden` → `PATCH_VERIFIED`) + выдаёт готовый тест Vitest.
- **Для кого:** Вайбкодеры, инди-разработчики, студенческие и микро-команды, использующие AI-кодеры (Cursor, Claude Code, Codex, Copilot).

---

## 2. Границы MVP (Что входит / Что НЕ входит)

### Входит в MVP (20–27 декабря)
1. **Веб-приложение MaskGate** (Next.js App Router, TypeScript strict, деплой на Vercel Hobby за **\$0**) с двумя главными вкладками:
   - **Tab 1 — Repo & Code Gate:** проверка по публичному URL GitHub-репозитория, вставке фрагментов кода или 1 из 3 встроенных пресетов («Vibe-coded SaaS», «Slopsquatted App», «Clean App»). Выдаёт итоговый вердикт **SHIP / BLOCK**, список находок по критичности, маску скрытых секретов, живой статус пакетов npm/PyPI и AI-рекомендации + diff-патч.
   - **Tab 2 — Live Exploit Lab (VibeInvoices):** встроенный мини-SaaS с 2 реальными тенантами (Alice и Bob) и 4 типичными багами AI-кода (IDOR на `/api/sandbox/invoices/[id]`, дыра RLS `USING (true)`, утёкший `service_role` ключ, галлюцинированный пакет). Кнопки **«Launch AI Attack»** (живой HTTP-трейс `200 OK`, украденный JSON, `curl`-команда, автотест Vitest) и **«Apply Patch & Re-Attack»** (`403 Forbidden` → `PATCH_VERIFIED`).
2. **CLI-утилита (`maskgate scan <path>`)** на том же чистом ядре `src/modules/scanner/` (локальный прогон по папке проекта, код выхода `1` при `BLOCK`, `0` при `SHIP`, флаг `--json`).
3. **Graceful Degradation:** если бесплатный Gemini API вернёт `429 Too Many Requests` или ключ не задан, весь детерминированный слой + встроенный шаблонный планировщик атак в Live Exploit Lab продолжают работать без падения UI (с честной пометкой `Deterministic Fallback Mode`).

### НЕ входит в MVP (сознательно отсекаем)
- Не устанавливаем GitHub App с OAuth/webhooks (судьи не будут ставить сторонний бот в свои репо за 3 минуты оценки).
- Не запускаем произвольный недоверенный код чужих GitHub-репо в Docker на хостинге (риск RCE и несовместимость с бесплатным Vercel).
- Нет пользовательских аккаунтов, биллинга и внешней платной БД (состояние песочницы *VibeInvoices* — изолированное in-memory / per-session с кнопкой `Reset Lab`).
- Нет хранения отправленного пользователем кода на сервере.

---

## 3. Архитектура (по разделу 16 `AGENTS.md` — Модульный монолит)

Стек: **TypeScript 5 (strict)**, **Next.js (App Router)**, **Tailwind CSS**, **Zod**, **Vitest**, **@google/genai** (Gemini Free Tier: `gemini-3-flash` / `gemini-3.5-flash-lite`), деплой на **Vercel Hobby (\$0)**.

```text
C:\dev\maskgate\
├── AGENTS.md                        # Локальная конституция проекта (раздел «Команда агентов»)
├── docs/
│   ├── research/0001-ai-code-security.md
│   ├── specs/0001-maskgate-mvp.md
│   ├── qa/                          # Отчёты и баг-репорты ChatGPT
│   ├── audits/0001-maskgate-mvp.md  # Финальный аудит Gemini (L)
│   └── ui/                          # UI-заметки Claude
├── src/
│   ├── shared/                      # Общие типы, Zod-схемы, ошибки (без бизнес-логики!)
│   ├── modules/
│   │   ├── scanner/                 # Детерминированный слой (публ. вход: index.ts)
│   │   │   ├── core/                # Чистое иммутабельное ядро (Readonly, 0 IO):
│   │   │   │                        #   secrets.ts (поиск + маскировка)
│   │   │   │                        #   rls_sql.ts (линтер RLS/SQL/N+1)
│   │   │   │                        #   manifests.ts (парсер package.json / requirements.txt)
│   │   │   │                        #   scoring.ts (расчёт SHIP/BLOCK Scorecard)
│   │   │   └── adapters/            # IO-оболочка: slopsquatting.ts (живые запросы npm/PyPI)
│   │   ├── ai_auditor/              # Gemini Free Tier (публ. вход: index.ts)
│   │   │   ├── core/                # Чистое формирование промпта и Zod-парсинг ответа
│   │   │   └── adapters/            # Вызов Gemini API + 429 fallback
│   │   ├── exploit_lab/             # Живая песочница VibeInvoices (публ. вход: index.ts)
│   │   │   ├── core/                # Иммутабельное состояние Alice/Bob, уязвимый и патченный
│   │   │   │                        # обработчики, генератор Vitest-теста и curl-трейса
│   │   │   └── runner.ts            # Выполнение атаки + повторная верификация после патча
│   │   └── github_ingest/           # Чтение публичного GitHub-репо (публ. вход: index.ts)
│   │                                #   SSRF-валидация URL + лимит файлов/размера
│   ├── cli/                         # CLI `maskgate scan <dir>` поверх scanner/
│   └── app/                         # Next.js App Router (UI + API routes)
└── tests/                           # Интеграционные, регрессионные и security-тесты (ChatGPT)
```

**Жёсткие инженерные правила (раздел 16):**
- Каждый модуль общается с другими **только через свой `index.ts`**.
- Все файлы `≤ 300` строк (с 400 — ошибка проверки `npm run check`).
- В `core/` — **0 IO**, 0 мутаций, только `Readonly` типы и чистые функции.
- Все внешние входы и ответы LLM валидируются **Zod**-схемами.
- Ключ `GEMINI_API_KEY` читается **только из `process.env`** на сервере (никогда в браузер!).

---

## 4. Проверяемые критерии приёмки («Дано — Когда — Тогда»)

- **AC-1 (Маскировка секретов до LLM):**
  *Дано* фрагмент кода с секретом (например, `SUPABASE_SERVICE_ROLE_KEY="eyJ..."`, `AKIA...`, `sk_live_...`, `AIza...`).
  *Когда* запускается полный аудит (сканер + AI-аудитор).
  *Тогда* детерминированный сканер помечает находку как `CRITICAL: HARDCODED_SECRET`, заменяет значение на `[REDACTED_SECRET_1]`, и в исходящий payload к Gemini API **никогда** не попадает исходная строка секрета (проверяется юнит-тестом с моком клиента Gemini).

- **AC-2 (Живой Slopsquatting-детектор):**
  *Дано* `package.json` (с существующим `zod` и выдуманным `next-vibe-auth-shield-999`) и `requirements.txt` (с `fastapi` и `py-ai-magic-guard-999`).
  *Когда* запускается проверка зависимостей.
  *Тогда* реальные пакеты получают статус `VERIFIED`, а несуществующие (HTTP `404` от `registry.npmjs.org` и `pypi.org`) получают статус `CRITICAL: SLOPSQUATTING_RISK` со ссылкой на ответ реестра. При сетевой ошибке реестра статус — `UNVERIFIED_NETWORK`, без ложного `CRITICAL`.

- **AC-3 (Статический линтер RLS и SQL):**
  *Дано* SQL-миграция с `CREATE POLICY ... USING (true)` или таблицей без `ENABLE ROW LEVEL SECURITY`, либо TS/JS-код с шаблонной строкой SQL `` `SELECT * FROM invoices WHERE id = ${req.params.id}` ``.
  *Когда* запускается сканер.
  *Тогда* возвращаются структурированные находки с файлом, номером строки, категорией OWASP (`A01` / `A03`) и рекомендацией исправления.

- **AC-4 (AI-планировщик атак и устойчивость к 429):**
  *Дано* маскированный код API-роута без проверки `ownerId` и таблица `invoices`.
  *Когда* вызывается `ai_auditor`.
  *Тогда* при доступном Gemini API возвращается валидный по Zod-схеме JSON (`AttackPlan` + `explanation` + `patchDiff`); при `429` или отсутствии ключа возвращается детерминированный fallback без падения HTTP-запроса (HTTP `200` с полем `aiMode: "fallback"`).

- **AC-5 (Live Exploit Lab — доказательство взлома):**
  *Дано* песочница *VibeInvoices* в уязвимом режиме (инвойс `inv_alice_01` принадлежит Alice).
  *Когда* пользователь нажимает **«Launch AI Attack»** (или вызывается `POST /api/lab/attack`).
  *Тогда* Exploit Runner выполняет реальный запрос с токеном Bob к ресурсу Alice, получает HTTP `200` с данными Alice, фиксирует статус **`EXPLOIT_PROVEN`**, отображает полный HTTP request/response trace, воспроизводимый `curl` и сгенерированный падающий тест Vitest.

- **AC-6 (Live Exploit Lab — верификация патча):**
  *Дано* подтверждённый эксплойт `EXPLOIT_PROVEN` в песочнице.
  *Когда* пользователь нажимает **«Apply Patch & Re-Attack»** (или `POST /api/lab/verify-patch`).
  *Тогда* включается проверка владения (`invoice.ownerId === session.userId`), выполняется **та же самая** атака от имени Bob, возвращается HTTP `403 Forbidden`, статус меняется на **`PATCH_VERIFIED`**, а итоговый Gate переходит из `BLOCK` в `SHIP` (при устранении всех критичных проблем).

- **AC-7 (Аудит GitHub URL и защита от SSRF):**
  *Дано* ссылка вида `https://github.com/<owner>/<repo>` ИЛИ небезопасный URL (`http://127.0.0.1:8080`, `http://169.254.169.254/...`, `file:///etc/passwd`).
  *Когда* вызывается `POST /api/scan/github`.
  *Тогда* небезопасный URL немедленно отклоняется с `400 Bad Request` до любого сетевого вызова, а корректный публичный GitHub-репозиторий сканируется (до 20 ключевых файлов / 200 КБ лимит) и возвращает Scorecard **SHIP / BLOCK** за `< 15` секунд.

- **AC-8 (CLI-инструмент):**
  *Дано* локальная папка с файлами проекта.
  *Когда* запускается `npm run cli -- scan <dir>`.
  *Тогда* при наличии хотя бы одной находки `CRITICAL` процесс завершается с exit code `1` (`BLOCK`), при отсутствии критических — с exit code `0` (`SHIP`); при флаге `--json` печатает валидный JSON.

- **AC-9 (Единая зелёная проверка `npm run check`):**
  *Дано* готовая ветка перед слиянием.
  *Когда* запускается `npm run check`.
  *Тогда* без ошибок и ослаблений (`eslint-disable`, `any`, `@ts-ignore` без обоснования) проходят: форматирование, линтер, `tsc --noEmit` (strict), проверка границ модулей и лимита 300/400 строк, и все тесты Vitest.

- **AC-10 (Готовность к сдаче на Devpost):**
  *Дано* 27 декабря 2026 до 22:00 (Астана).
  *Когда* проверяем чек-лист сабмита ForgeHacks.
  *Тогда* есть: 1) публичный GitHub-репозиторий с README, схемой архитектуры и скриншотами; 2) рабочая живая ссылка на Vercel Hobby; 3) публичное YouTube-видео **≤ 3 минут** на английском (с озвучкой ElevenLabs и честной пометкой об ИИ-голосе).

---

## 5. Карта владения файлами (Команда из трёх агентов — раздел 15 и 17)

| Агент | Ветка | Пишет ТОЛЬКО в | Что делает |
|---|---|---|---|
| **Gemini (Antigravity)** | `agent/antigravity/0001-maskgate` | `docs/research/`, `docs/specs/`, `docs/audits/` | Спека, ресёрч, финальный аудит (День 6–7) против AC-1..AC-10 и правил ForgeHacks |
| **Claude (Claude Code)** | `agent/claude/0001-maskgate` | `AGENTS.md`, конфиги, `check`-скрипты, `src/shared/`, `src/modules/ai_auditor/`, `src/modules/github_ingest/`, `src/cli/`, `src/app/`, `docs/ui/`, `README.md` | Разворачивает репо через `/new-dev-project`, строит API-роуты, Gemini-слой, GitHub-сканер, CLI, премиальный UI, деплоит на Vercel, сливает в `main` после `pass` |
| **ChatGPT (Codex)** | `agent/chatgpt/0001-maskgate-core` и `agent/chatgpt/qa-0001` | `src/modules/scanner/` (ядро + адаптер npm/PyPI), `src/modules/exploit_lab/` (VibeInvoices + Exploit Runner), `tests/`, `docs/qa/` | Реализует детерминированный движок детекторов/маскировки и песочницу эксплойтов; затем в ветке `qa-0001` пишет сквозные security/QA-тесты и выносит вердикт `pass` / `rework` |

*Пересечений по файлам нет! Сначала Claude поднимает каркас и `src/shared/` (День 1), после чего Claude и ChatGPT могут работать параллельно без конфликтов.*

---

## 6. План по дням на неделю хакатона (20–27 декабря, время Астаны UTC+5)

- **19 дек (сб), 22:00 — Кик-офф в Discord:** забираем перки (`#participant-perks`), убеждаемся, что нет внезапных изменений правил. Код ещё не пишем!
- **День 1 (20 дек с 22:00 — 21 дек):** Claude разворачивает `C:\dev\maskgate\` через `/new-dev-project`, переносит спеку и ресёрч в `docs/`, настраивает `npm run check` и контракты `src/shared/`.
- **День 2–3 (22–23 дек):**
  - *ChatGPT* собирает `src/modules/scanner/` (маскировка секретов, живой slopsquatting npm/PyPI, RLS/SQL-линтер, scoring) и `src/modules/exploit_lab/` (VibeInvoices + Exploit Runner + генератор Vitest-теста).
  - *Claude* собирает `src/modules/github_ingest/`, `src/modules/ai_auditor/` (Gemini Free Tier + 429 fallback), API-роуты Next.js и CLI.
- **День 4 (24 дек):** *Claude* собирает и полирует UI обеих вкладок (**Repo & Code Gate** + **Live Exploit Lab** с визуализацией HTTP-трейса, бейджами `EXPLOIT PROVEN` → `PATCH VERIFIED`, 3 пресетами) и делает первый тестовый деплой на Vercel Hobby.
- **День 5 (25 дек):** *ChatGPT* (QA-лид, ветка `agent/chatgpt/qa-0001`) прогоняет полный QA против AC-1..AC-9, проверяет SSRF, утечки секретов в моках LLM, крайние случаи, выносит `pass` / `rework`. При `rework` — точечные правки.
- **День 6 (26 дек):** *Gemini* (Аудитор) проводит полный аудит веток против спеки (`docs/audits/0001-maskgate-mvp.md`), безопасности и 5 критериев жюри ForgeHacks → `pass` → *Claude* сливает в `main`, обновляет продакшн на Vercel и `README.md` (с диаграммой архитектуры и скриншотами).
- **День 7 (27 дек, дедлайн 22:00 Астана):** записываем скринкаст (≤ 2:45), накладываем английскую озвучку ElevenLabs + субтитры, заливаем на YouTube, заполняем черновик сабмита на Devpost и **сдаём минимум за 3 часа до дедлайна (до 19:00 Астана)**!

---

## 7. Сценарий 3-минутного демо-видео (под озвучку ElevenLabs, строго ≤ 2:50)

- **0:00–0:25 — Хук (Проблема в цифрах):** «AI coding agents write code that compiles 95% of the time — yet USENIX Security showed 19.7% of AI-recommended packages don't exist, and OWASP A01 Broken Access Control is still #1. Static linters guess. **MaskGate proves.**»
- **0:25–0:55 — Архитектура (Not Just a Wrapper):** быстрая схема 3 слоёв: 1) Детерминированный слой **Mask** (секреты маскируются *до* LLM, живая проверка npm/PyPI против slopsquatting, RLS/SQL-линтер); 2) Gemini AI Attack Planner; 3) **Gate** — реальный Exploit Runner.
- **0:55–1:55 — Кульминация: Live Exploit Lab (живой скринкаст!):** открываем *VibeInvoices* → показываем 2 тенантов (Alice и Bob) → жмём **«Launch AI Attack»** → видим реальный запрос Bob к инвойсу Alice → **`200 OK` + украденные данные (`EXPLOIT PROVEN`)** → смотрим сгенерированный тест и минимальный diff-патч → жмём **«Apply Patch & Re-Attack»** → **`403 Forbidden` (`PATCH VERIFIED`)**, гейт меняется с красного `BLOCK` на зелёный `SHIP`!
- **1:55–2:30 — Repo Audit + CLI:** вставляем ссылку на тестовый GitHub-репозиторий → за секунды ловим слитый ключ (уже замаскированный!), несуществующий npm-пакет (`404` из реестра npm) и дыру `USING (true)` в SQL-миграции; показываем 5-секундный запуск `maskgate scan .` в терминале.
- **2:30–2:50 — Итог и портфолио:** бесплатный стек, открытый исходный код на GitHub, живая ссылка на Vercel для судей, призыв попробовать прямо сейчас. *(В описании видео на YouTube честно указываем: «Narration generated with ElevenLabs AI voice».)*

---

## 8. Готовый блок «Передача» для Claude Code (использовать ровно 20 декабря после 22:00 Астана)

```markdown
## Передача
- Кому: Claude
- Задача: 0001 MaskGate MVP (ForgeHacks December 2026, трек AI + Cybersecurity), размер L
- Ветка: создать проект `C:\dev\maskgate\` через `/new-dev-project`, затем ветку `agent/claude/0001-maskgate`
- Прочитать:
  - `C:\Users\super\OneDrive\Документы\Antigravity-workspace\projects\maskgate-spec-0001.md` (перенести в `docs/specs/0001-maskgate-mvp.md`)
  - `C:\Users\super\OneDrive\Документы\Antigravity-workspace\knowledge\ai-code-security-landscape.md` (использовать для `docs/research/0001-ai-code-security.md`)
- Сделать:
  1. Развернуть TypeScript (strict) + Next.js App Router + Zod + Vitest репозиторий в `C:\dev\maskgate\` с единой командой `npm run check` (лимит файлов ≤ 300/400 строк, границы модулей, типы, тесты) и заполнить раздел «Команда агентов» в `AGENTS.md` по карте владения из раздела 5 спеки.
  2. Создать общие контракты `src/shared/` (типы находок, `AttackPlan`, `ExploitTrace`, `GateScorecard`), модули `src/modules/ai_auditor/`, `src/modules/github_ingest/`, `src/cli/` и UI (`src/app/`) по AC-1..AC-10.
  3. Не редактировать файлы в зонах владения ChatGPT (`src/modules/scanner/`, `src/modules/exploit_lab/`, `tests/`) — подключить их через согласованные интерфейсы `index.ts`.
- Готово, когда: `npm run check` зелёный, UI и API-роуты готовы к подключению движков ChatGPT, и подготовлен блок «Передача» для ChatGPT на реализацию `scanner/` и `exploit_lab/`.
```

---

## Связи
- Проект: [[forgehacks-2026]]
- Сессия: [[forgehacks-2026-strategy]]
- Знания: [[ai-code-security-landscape]] · [[agent-team]]
- Навигация: [[MOC]] · [[projects-index]] · [[AGENTS]]
