# ClauseCraft AI — Contracts that understand your context

An adaptive, explainable contract drafting MVP with a **spatial (glass / depth) UI**.

- **Adaptive AI interview** — follow-up questions only when answers need them, each with a "why am I being asked this?"
- **Clause assembly** — 4 templates: Freelance, Service, NDA, Rental (Leave & License), India-first wording
- **Clause-level Risk Radar** — every clause: risk level, reason, exact triggering text, recommended fix (one-click "add suggested wording")
- **Contract Health Report** — completeness %, status, issue counts, missing clauses, AI recommended action
- **Consistency engine** — conflicting payment deadlines, notice periods, forum vs governing law, milestone sums
- **Legal translator** — "What this means for you" / "What could go wrong"
- **Negotiation copilot** — balanced / protective / mutual wording; nothing changes until you click "Use this wording"
- **Review an existing contract** — paste/upload `.txt`, same analysis
- **Key Terms card** — the deal in 30 seconds (fee, advance, due days, notice, ownership, forum), red when missing
- **What-If simulator** — "client pays 45 days late", "contract ends at 40%", "client wants 5 more changes", calculated from the contract's own numbers
- **Fairness meter** — who carries the duties, mutual vs one-sided wording
- **Hindi explanations** and **voice input** (Chrome/Edge)
- **Editable contract**, undo, **PDF + DOCX export**, saved contracts with **version history + compare**

> Drafting aid only. Not legal advice. A qualified lawyer should review important agreements. Legal references are pointers, not a compliance guarantee.

## Quick start

Requires Node 18+.

```bash
npm run install:all     # installs root, server and client
npm run dev             # API on :5174, web app on http://localhost:5173
```

Production-style (single server on :5174 serving the built client):

```bash
npm start
```

Run the backend tests: `npm test --prefix server`

## It works without any API key

The risk radar, consistency engine, interview and templates are **deterministic and rule-based**, so the demo is reliable offline.
To add LLM-written explanations and negotiation wording, copy `server/.env.example` to `server/.env` and set:

```
LLM_PROVIDER=gemini        # or openai
GEMINI_API_KEY=...         # or OPENAI_API_KEY=...
```

The UI then shows "Explain with AI" and the negotiation tab returns AI alternatives (falling back to presets on any error).

## Project structure

```
clausecraft-ai/
├─ client/                    React + Vite
│  └─ src/
│     ├─ App.jsx              view switching, toasts, session state
│     ├─ styles/spatial.css   the whole spatial theme (design tokens at the top)
│     ├─ pages/               Home, Interview, Workspace, Review, Saved
│     ├─ components/          HealthReport, Inspector, ClauseEditor, Tilt, Dock, Background
│     └─ lib/                 api.js, storage.js (localStorage), diff.js
└─ server/                    Node + Express (ESM)
   └─ src/
      ├─ index.js             REST API
      ├─ templates/           one file per contract type (questions + clause builder)
      ├─ engine/
      │   ├─ analysis.js      risk rules, consistency engine, health report
      │   ├─ knowledge.js     categories, explanations, fix wording, legal references
      │   ├─ negotiation.js   preset alternative wordings
      │   └─ review.js        splits pasted contract text into clauses
      ├─ llm.js               optional Gemini / OpenAI adapter
      ├─ export.js            PDF (pdfkit) and DOCX (docx)
      └─ test.js              smoke tests
```

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/templates` | list contract types |
| POST | `/api/interview/next` | `{type, answers, skipped}` → next question, progress, live warnings |
| POST | `/api/generate` | build contract + analysis |
| POST | `/api/analyze` | re-run risk/consistency/health after edits |
| POST | `/api/review` | paste text → clauses + analysis |
| POST | `/api/explain` | legal translator (AI if configured) |
| POST | `/api/negotiate` | alternative wordings |
| POST | `/api/export/pdf` · `/docx` | download |

## How to extend

**Add a contract type** — copy `server/src/templates/nda.js`, define `questions` (with `when(answers)` for follow-ups and `why` text), a `check(answers)` for live warnings, and `build(answers)` returning clauses `{id,title,category,text}`. Register it in `templates/index.js` and add a `REQUIRED` entry in `engine/knowledge.js`.

**Add a risk rule** — add a block in `clauseFindings()` in `engine/analysis.js`; return `level`, `title`, `reason`, `action`, optional `fix`, `legalRef`, `evidence`.

**Add a fix / missing clause** — `FIX` and `MISSING_CLAUSE` in `engine/knowledge.js`.

**Re-skin** — change the CSS variables at the top of `client/src/styles/spatial.css`.

**Persistence** — saved contracts use `localStorage` (`client/src/lib/storage.js`, four functions). Swap them for Supabase/Postgres calls when you add accounts.

## Roadmap mapping

- Phase 1 (this MVP): adaptive interview, 4 templates, clause generation, missing-info detection, risk labels, explanations, editable preview, PDF/DOCX
- Phase 2 (started): paste-review, clause highlighting, alternatives, contradiction detection, version compare. Next: PDF/DOCX upload parsing
- Phase 3: curated, dated legal source database (RAG) for citations; fairness analysis
- Phase 4: e-sign, reminders, dashboard, teams, audit trail, secure storage (Supabase)

## Notes & honest limits

- Findings are regex/rule-based and can miss or over-flag. Each finding shows its "confidence: rule-based" and the matched text so users can judge.
- Legal references (Indian Contract Act 1872 s.27 / s.74, Copyright Act 1957 s.19, MSMED Act 2006 ss.15–16, Registration Act 1908 s.17, Arbitration and Conciliation Act 1996, DPDP Act 2023) are short pointers — verify against current official text before relying on them.
- Google Fonts (Inter, Source Serif 4) load from the web; the UI falls back to system fonts offline.
