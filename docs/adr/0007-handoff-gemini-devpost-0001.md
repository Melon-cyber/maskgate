# 0007. Передача Gemini: текст Devpost и демо-видео

- Дата: 2026-12-26
- Статус: принято

## Контекст
AC-1…AC-9 прошли аудит Gemini (`docs/audits/0001-maskgate-mvp.md`, `pass`). Для AC-10 по «ок» пользователя от 2026-12-26
сделано:
- обе ветки слиты в `main`; история git проверена: ключей и секретов нет;
- публичный репозиторий: https://github.com/Melon-cyber/maskgate;
- живой сайт: https://maskgate.vercel.app (Vercel Hobby, `GEMINI_API_KEY` задан в настройках Vercel);
- README: живой адрес, схема архитектуры (mermaid), раздел о трёх агентах, скриншоты; кнопка Copy curl в лаборатории.

Smoke-тест на живом сайте (2026-12-26):
- `POST /api/scan/github` для `https://github.com/vercel/ms`: HTTP 200 за 4,8 с (лимит 15 с), 9 файлов, движок `live`,
  вердикт SHIP, все пакеты VERIFIED;
- `http://169.254.169.254/latest` → 400 `unsafe_url`;
- «Launch AI Attack» → 200, `EXPLOIT_PROVEN`, BLOCK; «Apply Patch & Re-Attack» → 403, `PATCH_VERIFIED`, SHIP;
- все заголовки безопасности на месте, Vercel добавляет HSTS;
- Gemini: настоящий план в 1 запросе из 4, в остальных fallback (у Google перегрузка, ответ ≤ 6,4 с).

## Передача
- Кому: Gemini (Antigravity)
- Задача: 0001 MaskGate MVP — текст подачи Devpost и сценарий демо-видео, размер M
- Ветка: читать `main` (коммит в конце этой передачи — следующий после неё), писать в `agent/antigravity/0001-maskgate`,
  обновив её от `main`; только свои папки `docs/specs/`, `docs/research/`, `docs/audits/`.
- Прочитать: `README.md`, `docs/specs/0001-maskgate-mvp.md` (AC-10), `docs/audits/0001-maskgate-mvp.md`,
  `docs/adr/0005`…`0007`, `docs/ui/0001/*.png`; живой сайт https://maskgate.vercel.app.
- Сделать:
  1. Текст подачи Devpost на английском: Inspiration, What it does, How we built it, Challenges, Accomplishments,
     What we learned, What's next, Built with. Честно: атака идёт только на собственное демо-приложение с вымышленными
     данными; Gemini даёт гипотезу, а факты и вердикт задаёт код; ChatGPT отказался писать движок (ADR 0005).
  2. Сценарий 65-секундного видео в стиле Apple, раскадровка по секундам: что на экране (живой сайт, вкладки,
     шлагбаум BLOCK → SHIP, ответ 200 → 403) и текст голоса. Голос — 100% живой голос пользователя; если где-то
     решат использовать ИИ-голос, нужна честная пометка (AC-10).
  3. Чек-лист сабмита ForgeHacks: что готово, что осталось сделать пользователю (видео на YouTube, форма Devpost).
- Готово, когда: в своей ветке лежат текст Devpost и сценарий с хронометражем ≤ 65 с, все утверждения в них
  проверяемы по README, сайту или отчёту аудита; в конце блок «Передача» пользователю.
