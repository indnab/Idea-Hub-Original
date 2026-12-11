# Original Idea Hub

AI-powered innovation management prototype. React 19, TypeScript, Vite, Tailwind CSS 4, Zustand and Recharts (the same stack as the QA Activity Tracker). Mock data only; no backend.

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm run lint     # oxlint
```

## Where things live

| Path | Contents |
|---|---|
| `docs/product-specification.md` | Product requirements |
| `src/styles/tokens.css` | Design tokens (colours, type, spacing, radius, shadows, component tokens) |
| `src/components/` | Design system components (`index.ts` barrel), AI identity (`ai/AiMark.tsx`), page layouts (`layout/Page.tsx`) |
| `src/app/navigation.ts` | Single source for navigation: sidebar, routes, search and route guard all read it |
| `src/app/roles.ts`, `src/app/permissions.ts` | Prototype roles and capabilities (spec §2.3) |
| `src/shell/` | App shell: sidebar, top bar, global search, notifications, profile, role switcher, Copilot panel, route guard |
| `src/pages/` | Shared pages: Copilot, profile, notifications, not found, filtered idea lists |
| `src/store/` | Zustand stores, persisted under `innovation-hub-*` keys (separate from the QA Tracker) |

## Built modules

| Module | Route | Code |
|---|---|---|
| Innovation Workspace (dashboard) | `/` | `src/features/workspace`, metrics in `src/domain/metrics.ts`, insights in `src/services/ai/workspaceInsights.ts` |
| Discover Opportunities | `/discover`, `/discover/:id` | `src/features/discover` |
| My IdeaHubs + AI Campaign Designer | `/ideahubs`, `/ideahubs/new`, `/ideahubs/:id/edit` | `src/features/ideahubs`, AI in `src/services/ai/campaignDesigner.ts` |
| My Ideas + Conversational AI Idea Builder | `/ideas`, `/ideas/new`, `/ideas/:id/build` | `src/features/ideas`, AI in `src/services/ai/ideaAssistant.ts` and `ideaActions.ts` |
| Idea Workspace (Overview, AI Enrichment, Collaboration, Attachments, Version History) | `/ideas/:id?tab=…`, `/studio/:id` | `src/features/ideas/workspace`, AI facilitator and devil's advocate in `src/services/ai/ideaCritique.ts` |
| Collaboration Studio | `/studio` | `src/features/studio` |
| Voting | `/voting?tab=my\|voted\|all\|results` | `src/features/voting`, rules in `src/domain/voting.ts` |
| Evaluation Studio + AI Multi-Agent Review Board | `/evaluations?tab=assigned\|progress\|completed\|all\|criteria`, `/evaluations/:id`, idea tab `?tab=review` | `src/features/evaluations`, `src/features/review`, agents in `src/services/ai/review` |
| Ideas for Demand (decisions, demand records, audit trail) | `/demand?tab=decision\|info\|parked\|accepted\|closed\|demands\|audit`, `/demand/:id`, `/demand/:id/new` | `src/features/demand`, rules in `src/domain/decision.ts`, store in `src/store/decisionStore.ts`, AI in `src/services/ai/decisionAdvisor.ts` |
| Innovation Portfolio (executive dashboard, AI Portfolio Advisor, benefits realisation, accepted ideas and demands) | `/portfolio?tab=overview\|advisor\|benefits\|demands`, filters `period`, `theme`, `fn`, `hub`, `stage`, drill-down `?idea=IDEA-nnnn` | `src/features/portfolio`, rules in `src/domain/benefits.ts`, store in `src/store/benefitStore.ts`, AI in `src/services/ai/portfolioAdvisor.ts` |
| Global AI Copilot (panel on every page, full page) | Ask Copilot or Ctrl/⌘ + J anywhere, `/copilot` | `src/features/copilot`, panel in `src/shell/CopilotPanel.tsx`, skills in `src/services/ai/copilot`, conversation in `src/store/copilotStore.ts` |
| Innovation Knowledge Hub | `/knowledge?q=&kind=&fn=&tech=&theme=`, `/knowledge?tab=relationships`, `/knowledge/:id` | `src/features/knowledge`, authored content in `src/mock/knowledge.ts`, repository in `src/domain/knowledge.ts` |
| AI Agent Administration & Governance | `/admin?tab=dashboard\|agents\|approvals\|logs\|audit\|policy`, `/admin/agents/:key` | `src/features/admin`, registry and policy in `src/services/ai/governance`, store in `src/store/agentStore.ts`, mock history in `src/mock/agentRuns.ts` |

AI review architecture: `orchestrator.ts` runs the six agents through the `ReviewProvider` interface (`provider.ts`). The prototype uses `simulatedProvider`; setting `VITE_AI_REVIEW_ENDPOINT` switches to `llmProvider`, which posts `buildAgentPrompt()` and `AGENT_OUTPUT_SCHEMA` to a server-side endpoint (keys never in the browser). Runs and the audit log are stored append-only in `src/store/reviewStore.ts`; human overrides are a separate, attributed layer.

Attachments: real in-browser processing in `src/services/docs/processDocument.ts` (image size, PDF pages and metadata, PPTX slide titles from the zip). Files are kept in IndexedDB (`innovation-hub-docs`). AI summaries of documents are simulated and labelled as such.

Decisions: only the Business Decision Maker role can accept, reject, park, merge or request information, never on their own ideas. Every decision needs a rationale and records the AI recommendation it agreed with or overrode. `decisionStore` re-checks permission and validation itself and logs denied attempts to the audit trail. Accepted ideas become eligible for one demand record, which the simulated AI drafts and the user reviews; creating it puts the idea in the Innovation Portfolio.

Portfolio values: potential value is the accepted idea's `potentialCr` and realised value its `realizedCr`, the same fields the Innovation Workspace uses. Recording actual benefits (Decision Maker or Administrator, ideas in delivery only, evidence required) updates `realizedCr`, so every KPI moves together. Baseline and target KPIs come from the idea's first numeric success metric, or a category template. Benefit status compares realisation with the share of the demand timeline elapsed.

Shared AI service layer (`src/services/ai/platform`): `types.ts` defines the `Retriever` and `CopilotProvider` contracts with citations; `snapshot.ts` gives every AI feature the same records, filtered to what the current user may open; `semantic.ts` is the simulated semantic search (TF-IDF plus a business-concept lexicon); `gateway.ts` picks the implementation. Without `VITE_AI_GATEWAY_URL` everything is simulated in the browser. With it, retrieval posts to `{url}/rag/search` and the Copilot posts `buildCopilotPrompt()`, `COPILOT_TOOLS` and `COPILOT_ANSWER_SCHEMA` to `{url}/copilot/chat`; keys and permissions stay on the server. The AI layer is loaded on first use, so it is not in the initial bundle.

Knowledge Hub content: 30 authored items (lessons learned, business cases, best practices, technology trends, documented initiatives and rejected ideas) plus items generated from the idea records: completed initiatives (implemented ideas, with realised value), rejected ideas (with the decision rationale) and historical ideas from closed IdeaHubs. Global search, the Idea Builder's knowledge suggestions and the Copilot use the same repository and index.

AI governance: 18 agents are registered with purpose, tools, data scopes, allowed roles, approval mode and a confidence threshold. Administrators change them (with a reason, audited); Moderators and Decision Makers see the module read-only and act on approvals assigned to them. Agents cannot hold consequential tools (change idea status, record decisions, submit evaluations, raise demands, record benefits); the policy blocks and logs any attempt, and those actions check the person's role in their own stores. Agent writes (comments, action items, reminders) wait for human approval; decision recommendations are recorded only as advice. The Copilot, the Review Board, the Decision Advisor and the Portfolio Advisor honour enable/disable and role settings and log their runs.

## Stakeholder demo

- Presenter script: `docs/demo-script.md` (about 20 minutes, problem to measurable value).
- **Idea journey** (`/ideas/:id?tab=journey`): one idea's whole story on one page, from the employee's first words through the AI draft, vote, Review Board, human evaluation, decision and demand to validated value. Each step links to its record; evaluator scores and AI decision advice appear only for roles that can open those modules.
- **Showcase idea** IDEA-0029, “Energy-aware production scheduling for the Pune plant”: a complete, consistent story seeded across every store (conversation, versions, review run, three evaluations, decision with AI advice, demand DMD-0002, six months of validated benefits). Profile menu → *Showcase idea journey*.
- **Reset demo data** (profile menu) clears every `innovation-hub-*` store and uploaded files, keeping the current role. Store migrations add new seed records without discarding user data.

## Browser tests

See `e2e/README.md`: the 12-step journey test, a cross-cutting QA pass and module suites, run against the dev server.

## Demo data

- 22 IdeaHubs (`src/mock/ideahubs.ts`), 600 ideas (`src/mock/ideas.ts`, generated deterministically to match each IdeaHub's idea count and phase), 18 opportunities.
- Each role is played by a person, so own-idea and conflict-of-interest rules apply: Moderator = Ishaan Malhotra, Voter = Pooja Joshi, Evaluator = Lakshmi Krishnan, Business Decision Maker = Arvind Menon; Ideator, Contributor and Administrator = Nabajyoti (`src/store/sessionStore.ts`).
- Seeded ideas that were decided before the prototype get a decision history, and those in delivery get demand records (`DMD-0001`…), generated in `src/store/decisionStore.ts`.
- "Today" is fixed at 8 Dec 2026 (`src/domain/dates.ts`) so statuses and dates stay stable.
- Anything you create is saved in this browser under `innovation-hub-*` keys. Clear them in the browser's site data to reset.

## Shortcuts

- `⌘K` / `Ctrl K` or `/`: global search
- `⌘J` / `Ctrl J`: AI Copilot
