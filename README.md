# MaskGate

A proof-by-exploit security gate for AI-generated code. Static tools guess whether a hole is real. MaskGate attacks it,
applies the patch, and attacks again.

Built for ForgeHacks December 2026, AI + Cybersecurity track.

> The lab attacks only MaskGate's own demo app, VibeInvoices, with made-up customers and invoices.

## How it works

1. **Mask.** A deterministic scanner finds secrets and replaces them with placeholders before any AI sees the code.
   It also checks packages against npm and PyPI, and looks for weak RLS policies and SQL built from user input.
2. **Plan.** Gemini reads the masked code and suggests one cross-tenant attack and a patch. Without a key, or when the
   free quota runs out, a template planner answers instead.
3. **Gate.** The Live Exploit Lab sends Bob's request for Alice's invoice, shows the response, and repeats the same
   request after the patch.

Code decides the facts and the `SHIP` or `BLOCK` verdict. The model never does.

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
