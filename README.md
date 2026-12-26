# MaskGate

A proof-by-exploit security gate for AI-generated code. Static tools guess whether a hole is real. MaskGate attacks it,
applies the patch, and attacks again.

Built for ForgeHacks December 2026, AI + Cybersecurity track.

**Live demo:** [maskgate.vercel.app](https://maskgate.vercel.app)

> The lab attacks only MaskGate's own demo app, VibeInvoices, with made-up customers and invoices.

## How it works

1. **Mask.** A deterministic scanner finds secrets and replaces them with placeholders before any AI sees the code.
   It also checks packages against npm and PyPI, and looks for weak RLS policies and SQL built from user input.
2. **Plan.** Gemini reads the masked code and suggests one cross-tenant attack and a patch. Without a key, or when the
   free quota runs out, a template planner answers instead.
3. **Gate.** The Live Exploit Lab sends Bob's request for Alice's invoice, shows the response, and repeats the same
   request after the patch.

Code decides the facts and the `SHIP` or `BLOCK` verdict. The model never does.

## Architecture

```mermaid
flowchart LR
  UI["Next.js UI<br/>Live Exploit Lab · Repo & Code Gate"] --> API["/api routes<br/>64 KB body limit, rate limit"]
  CLI["maskgate scan &lt;dir&gt;"] --> SC
  API --> GH["github_ingest<br/>owner/repo only, no redirects"]
  GH --> SC["scanner<br/>mask secrets, npm/PyPI check, RLS/SQL lint"]
  API --> SC
  SC -- "masked files + findings" --> AI["ai_auditor<br/>Gemini or template fallback"]
  API --> LAB["exploit_lab<br/>VibeInvoices demo app"]
  LAB -- "one real HTTP request" --> SB["/api/sandbox/invoices/[id]"]
  SC --> GATE["SHIP / BLOCK<br/>decided by code"]
  LAB --> GATE
```

The code is a modular monolith. Each module in `src/modules/` exposes one `index.ts`; its `core/` folder is pure
functions with no network, clock or randomness, and `adapters/` hold the network calls. `dependency-cruiser` enforces
these boundaries in `npm run check`.

- **scanner** finds secrets and replaces them with `[REDACTED_SECRET_n]`, checks every dependency against npm and PyPI,
  and lints SQL migrations and routes. Only masked code leaves it.
- **ai_auditor** asks Gemini for one attack hypothesis and a patch. A second secret check runs before the call. The reply
  is validated with Zod, and any word about the verdict is thrown away. Without a key or on errors, a template answers.
- **github_ingest** takes only the owner and repo from a URL and builds every request address itself.
- **exploit_lab** is a tiny invoice app with made-up tenants. The runner sends Bob's request for Alice's invoice, then
  the same request against the patched route, and reports exactly what the server answered.

## How it was built

Three AI agents worked on separate folders and branches, handing work over with written briefs
(`docs/adr/0004`, `0006`):

| Agent | Role | Wrote |
|---|---|---|
| Gemini (Antigravity) | research, spec, final audit | `docs/research/`, `docs/specs/`, `docs/audits/` |
| Claude (Claude Code) | lead developer | `src/`, `tests/`, configs, `docs/adr/`, `docs/ui/` |
| ChatGPT (Codex) | planned engine author | declined the exploit engine, so Claude took it over (`docs/adr/0005`) |

Every change passed the same gate: `npm run check` (format, strict lint with security rules, strict types, module
boundaries, file size, 105 tests, dependency audit). The independent audit is in `docs/audits/0001-maskgate-mvp.md`.

![Exploit proven](docs/ui/0001/02-lab-exploit-proven-1440.png)
![Patch verified](docs/ui/0001/03-lab-patch-verified-1440.png)

## Run it

```bash
npm install
npm run dev                   # http://localhost:3000
npm run cli -- scan <dir>     # exit code 0 SHIP, 1 BLOCK, 2 error; add --json for JSON
npm run check                 # format, lint, types, module boundaries, file size, tests, audit
```

Optional settings are listed in `.env.example`. The app works without any of them.

## Limits

- Web checks read up to 20 files and 200 KB from a public GitHub repository, or 64 KB of pasted code.
- Submitted code is not stored and is never executed.
- Package checks send one `HEAD` request per package to npm or PyPI. When a registry does not answer, the package is
  reported as unchecked, never as invented.
