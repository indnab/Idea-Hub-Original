# Browser tests

End-to-end checks that drive the running dev server in headless Chrome. They are plain Node scripts using `playwright-core`.

1. Start the dev server in its own terminal: `npx vite --port 5181 --strictPort`
2. Install the driver once: `npm i --no-save playwright-core`
3. Run a suite:

| Script | What it covers |
|---|---|
| `node e2e/journey.mjs` | The 12-step journey: AI campaign → join → Idea Builder → AI enrichment → contributors → vote and shortlist → Review Board → human evaluation → decision → demand → portfolio → benefits, plus the audit trail |
| `node e2e/qa.mjs` | Every sidebar page and header action for every role, error states, notifications, phone and tablet layouts |
| `node e2e/demand.mjs` | Ideas for Demand: decisions, rationale, merge, demand records, audit |
| `node e2e/portfolio.mjs` | Portfolio KPIs against the records, filters, AI advisor, benefits realisation |
| `node e2e/copilot.mjs` | Copilot on every page, the seven example questions, Knowledge Hub search and relationships |
| `node e2e/governance.mjs` | Agent configuration, RBAC, approvals, logs, audit, guardrails |
| `node e2e/sweep.mjs` | Every route for every role, with no runtime errors |

Each script resets `localStorage`, prints PASS/FAIL lines and exits non-zero on failure. They expect Chrome at `/Applications/Google Chrome.app`; change `executablePath` on other machines.
