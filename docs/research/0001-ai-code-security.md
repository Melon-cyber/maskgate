---
type: knowledge
created: 2026-12-04
updated: 2026-12-04
tags:
  - knowledge
  - cybersecurity
  - ai
  - devtools
aliases:
  - Безопасность AI-кода и рынок аудиторов
---

# Безопасность AI-кода: факты, слепые зоны конкурентов и бесплатный стек

## Суть
- **Slopsquatting (галлюцинации пакетов)** — доказанная угроза цепочки поставок: по исследованию USENIX Security (576 000 примеров кода от 16 LLM), **19,7%** рекомендованных пакетов не существовали (21,7% у open-source моделей, 5,2% у коммерческих; 205 474 уникальных выдуманных имени).
- **Broken Access Control (OWASP A01 — IDOR и сломанный RLS)** остаётся главной уязвимостью веба и системным слабым местом AI-генерации кода: код успешно компилируется и проходит юнит-тесты, но забывает проверку владения ресурсом (`session.user.id == record.owner_id`) или оставляет открытые политики RLS (`USING (true)`).
- Существующие инструменты (Supabase Security Advisor, Semgrep, Snyk, CodeRabbit Secure) работают **статически** на разных слоях и не доказывают эксплуатируемость IDOR/RLS живой межтенантной атакой.
- Полноценный AI-аудитор можно собрать за **\$0**: бесплатный tier **Google Gemini API** (`gemini-3-flash` / `gemini-3.8-flash` / `gemini-3.5-flash-lite` через AI Studio), бесплатные публичные реестры `registry.npmjs.org` и `pypi.org/pypi/<pkg>/json`, плюс хостинг **Vercel Hobby** (Next.js + до 2 ГБ RAM / 300 с таймаут без 50-секундного засыпания, как на Render Free).

## Подробности

### 1. Подтверждённые факты по уязвимостям AI-кода (проверено 2026-12-04)
- **Slopsquatting:** статья USENIX Security *«We Have a Package for You! A Comprehensive Analysis of Package Hallucinations by Code Generating LLMs»* (UT San Antonio, U. Oklahoma, Virginia Tech; подтверждено USENIX и Cloud Security Alliance) — 576 000 образцов Python/JS, 19,7% несуществующих пакетов, 205 474 уникальных галлюцинированных имени. Термин *slopsquatting* введён исследователем безопасности Сетом Ларсоном (Seth Larson).
- **Broken Access Control / IDOR / RLS:** в OWASP Top 10 (2025/2026) категория **A01: Broken Access Control** сохраняет 1-е место (в неё также включён SSRF). Эмпирические замеры 2025–2026 годов показывают разрыв между синтаксической корректностью AI-кода (~95%) и прохождением проверок безопасности (~55%), особенно по отсутствию проверок владения объектом (IDOR) и слишком широким политикам RLS.

### 2. Слепые зоны конкурентов
| Инструмент | Что ловит хорошо | Главная слепая зона |
|---|---|---|
| **Supabase Security Advisor** | Отключённый RLS, `USING (true)`, открытые `auth.users`, `SECURITY DEFINER` | Не видит код приложения (API-роуты, middleware) и бизнес-логику тенантов |
| **Semgrep** | Быстрые AST-паттерны, инъекции, секреты; Pro добавляет AI-анализ | Высокий шум на бизнес-логике, не видит состояние БД/RLS, нет живого запуска атак |
| **Snyk** | Известные CVE в зависимостях (SCA), IaC, taint-flow SAST | Слабо ловит *отсутствующую* проверку авторизации (IDOR) и галлюцинированные пакеты без CVE |
| **CodeRabbit Secure** | Семантический статический граф, находит логические баги и IDOR в PR | Остаётся **статическим анализом** — не запускает реальный кросс-тенантный эксплойт для доказательства дыры |

**Ниша для дифференциации:** гибрид **детерминированного сканера** (секреты + живой slopsquatting через npm/PyPI + SQL/RLS-линтер) + **AI-планировщика атак** + **живой песочницы Proof-by-Exploit** (реальный запрос от Tenant B к данным Tenant A → подтверждение `200 OK` → автогенерация теста и патча → повторная атака `403 Forbidden`).

### 3. Бесплатная инфраструктура за \$0 (проверено 2026-12-04)
- **Google Gemini API Free Tier** (`ai.google.dev`): без привязки карты; доступны быстрые модели (`Gemini 3.8 Flash`, `Gemini 3 Flash`, `Gemini 3.5 Flash-Lite`, `Gemini 4 Hydrogen`, `Gemma 4`). Ограничения: лимиты RPM/TPM/RPD на проект (жёсткий `429` без списаний); на бесплатном тарифе Google может использовать промпты для обучения — **не отправлять реальные секреты пользователей в LLM** (секреты маскируются детерминированным слоем до вызова LLM!).
- **Живые реестры пакетов:** `https://registry.npmjs.org/<pkg>` и `https://pypi.org/pypi/<pkg>/json` — бесплатны, без ключей.
- **Хостинг:** **Vercel Hobby (\$0)** предпочтительнее Render Free для демо-приложения, т. к. даёт нативный Next.js, до 2 ГБ RAM и до 300 с на запрос без 15-минутного засыпания с 50-секундным холодным стартом (как у Render Free).

## Источники
- [USENIX Security — We Have a Package for You!](https://www.usenix.org/) и [Cloud Security Alliance — Slopsquatting](https://cloudsecurityalliance.org/) (проверено 2026-12-04)
- [OWASP Top 10 — A01 Broken Access Control](https://owasp.org/) и обзоры безопасности AI-кода 2025–2026 (проверено 2026-12-04)
- Документация [Supabase Security Advisor](https://supabase.com/), [Semgrep](https://semgrep.dev/), [CodeRabbit](https://coderabbit.ai/) (проверено 2026-12-04)
- Документация [Google AI Studio / Gemini API](https://ai.google.dev/), [Vercel](https://vercel.com/), [Render](https://render.com/) (проверено 2026-12-04)

## Связи
- Применялось: [[forgehacks-2026-strategy]] · [[startup-hackathon-ideas]]
- Проекты: [[forgehacks-2026]]
- Похожие знания: [[agent-team]]
- Навигация: [[MOC]] · [[knowledge-index]] · [[AGENTS]]
