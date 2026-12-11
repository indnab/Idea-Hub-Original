# IdeaHub AI: user manual

A plain-language guide to what the application does, who uses it, and how each part works. It describes the prototype as it runs today at `http://localhost:5176/` (start it with `npm run dev` in the `innovation-hub` folder).

---

## 1. What IdeaHub AI is

IdeaHub AI helps an organisation turn employees' everyday business problems into approved initiatives that deliver measurable value. It also shows the value that was delivered.

Every idea follows the same path. Each step is done by a person, with AI helping along the way:

```
Business problem → Structured idea → Community vote → AI review → Human evaluation
      → Business decision → Demand (approved initiative) → Delivery → Measured value
```

All modules work on the **same records**. The idea an employee writes in the Idea Builder is the one voters rate, evaluators score, the Decision Maker accepts and the Portfolio tracks. Nothing is copied between modules.

**Prototype notes**
- Data is stored in your browser. Nothing is sent to a server.
- All AI is **simulated**: rule-based, deterministic, and labelled "simulated" or "advisory" on screen.
- "Today" is fixed at **8 December 2026**, so dates and statuses stay stable for demos.

---

## 2. Roles and the people who play them

Switch role with **Viewing as** in the top bar. On a phone, use the profile menu. Each role is a named person, so rules like "you can't vote on your own idea" behave realistically.

| Role | Person | What they do |
|---|---|---|
| **Moderator** | Ishaan Malhotra | Runs IdeaHub campaigns, shortlists ideas, starts and closes evaluations |
| **Ideator** (employee) | Nabajyoti | Submits and improves ideas, invites contributors |
| **Contributor** | Nabajyoti | Helps on ideas they were invited to |
| **Voter** | Pooja Joshi | Rates ideas in campaigns |
| **Evaluator** | Lakshmi Krishnan | Scores shortlisted ideas against weighted criteria |
| **Business Decision Maker** | Arvind Menon | Accepts, rejects, parks or merges ideas; raises demands; records value |
| **Administrator** | Nabajyoti | Configures AI agents and reviews governance |

The sidebar only shows modules your role can use. If you open a link your role can't use, the page says so and offers to switch role.

---

## 3. Finding your way around

| Element | Where | What it does |
|---|---|---|
| **Sidebar** | Left | Modules for your role. *Collapse* shrinks it to icons. |
| **Search** | Top bar, or ⌘/Ctrl + K | Finds IdeaHubs, ideas, knowledge items and pages |
| **Main action** | Top bar, blue button | Your role's most common action, e.g. *Submit idea* or *Review decisions* |
| **Ask Copilot** | Top bar, or ⌘/Ctrl + J | Opens the AI Copilot on any page |
| **Notifications** | Bell icon | Updates relevant to your role |
| **Profile menu** | Your name, top right | Profile, notifications, **Showcase idea journey**, **Reset demo data** |

Most lists and dashboards keep their filters in the web address, so you can bookmark or share a filtered view. Numbers on dashboards are clickable and open the records behind them.

---

## 4. The modules

### 4.1 Overview (Innovation Workspace)
**Who:** everyone. **What:** a dashboard of the programme.

- KPIs: active IdeaHubs, ideas submitted, under evaluation, accepted, potential and realised value.
- The innovation pipeline, from opportunity to realised value, with conversion between stages.
- Charts by business function, theme, value versus feasibility, and portfolio status. Click a bar or segment to filter.
- AI insights, recent activity, and **your pending tasks**, which differ for each role.

### 4.2 Discover Opportunities
**Who:** everyone. Browse IdeaHub campaigns by status (live, scheduled, closed) and open opportunities. Open a campaign to see its objective, goals, schedule and criteria. From there you can **Join IdeaHub** and **Submit an idea**.

### 4.3 My IdeaHubs and the AI Campaign Designer
**Who:** Moderator, Administrator. Create and manage campaigns.

- **Draft with AI:** describe the challenge in a sentence, then select **Generate campaign**. The AI drafts the objective, theme, goals, metrics, schedule, participants, criteria and evaluators.
- **Five steps:** Information → Schedule → Community → Evaluators → Review and launch.
- **Readiness check:** blocking issues (such as weights that don't total 100%) and suggestions (such as overlapping campaigns or overloaded evaluators).
- **Human approval:** each AI-drafted section must be **approved** individually before launch. There is no bulk approval.

### 4.4 My Ideas and the Conversational AI Idea Builder
**Who:** Ideator and other submitting roles. Create an idea by talking to the AI Idea Assistant.

1. Describe the problem in plain words, e.g. "Our electricity bill keeps going up…".
2. The assistant asks follow-up questions, with suggested replies you can click.
3. On the left, the **ten idea fields** fill in as you talk: title, problem, challenges, root cause, solution, benefits, function, category, success metrics and considerations. Each field shows *AI-drafted* or *Edited by you*.
4. Use the AI actions to strengthen it: improve, find similar ideas, alternatives, challenge assumptions, impact estimate, executive summary.
5. **Review and Submit.** A readiness checklist shows what is missing. You must tick that you reviewed the AI-drafted content. If a very similar idea exists, confirm yours is different or link to it.

The idea gets a number (IDEA-nnnn) and status *Submitted*.

### 4.5 The idea page (Idea Workspace)
Every idea has one page with these tabs:

| Tab | What it shows |
|---|---|
| **Overview** | All fields, lifecycle progress, key numbers |
| **Journey** | The idea's whole story from problem to value (see section 5) |
| **AI Enrichment** | AI actions, plus the *Brainstorming Facilitator* and *Devil's Advocate* |
| **Collaboration** | Discussions with @mentions, action items, contributors (*Can comment* or *Can edit*), activity history |
| **Attachments** | PDFs, presentations and images, read in the browser |
| **Version History** | Every saved version, what changed, who changed it, whether AI helped; compare and restore |
| **AI Review Board** | The multi-agent assessment (section 4.8) |

Ideas can be edited until they are shortlisted, and again if the Decision Maker requests more information.

### 4.6 Collaboration Studio
**Who:** Ideator, Contributor, Moderator, Administrator. A single place for ideas you own or contribute to, with open discussions and action items.

### 4.7 Voting
**Who:** Ideator, Contributor, Voter, Moderator, Administrator.

- **My Voting:** ideas waiting for your vote. Each card has an AI one-line summary and value indicators. Rate 1–5 stars and add an optional comment.
- **Limits:** 10 votes per IdeaHub. You can change or withdraw a vote while voting is open.
- **Rules:** you can't vote on ideas you wrote or contribute to, and moderators don't vote in their own campaign.
- **Vote counts** stay hidden until voting ends, so early votes don't sway later ones.
- **Shortlisting results** (Moderator): a ranked list with AI duplicate flags. Select ideas to **Shortlist**, or **Close shortlist** with a reason for the rest.

### 4.8 AI Multi-Agent Review Board
On the idea's *AI Review Board* tab. The Moderator, Evaluator or Administrator selects **Run AI assessment**.

- **Six agents** run in parallel: Strategy, Finance, Technology, Operations, Risk and Customer Impact. Each gives a score, confidence, findings with evidence, risks and recommendations.
- **The Synthesis agent** combines them into an overall score, strengths, weaknesses, conflicts between agents, missing information and an **advisory** recommendation (Proceed / Refine / Do not proceed).
- **Overrides:** people can override any score or the recommendation, with a reason. Every run and override is kept in an audit history.
- **Failures:** if an agent fails, it is reported as missing and can be retried. Nothing is decided automatically.

### 4.9 Evaluation Studio
**Who:** Evaluator, Moderator, Administrator.

1. The Moderator selects **Start evaluation** on a shortlisted idea. Evaluators are assigned automatically, skipping anyone with a conflict of interest.
2. The evaluator opens **Assigned** and selects **Start evaluation**. They see the **AI Evaluation Brief** and an AI-suggested score for each criterion.
3. **Scoring:** score every weighted criterion 1–5, accepting or overriding the AI.
4. **Comments** are required for low scores and for large differences from the AI. Then write an overall comment and declare no conflict of interest.
5. **Submit.** The evaluation locks, and the weighted score is calculated automatically.
6. **Closing:** the Moderator selects **Close evaluation**, or it closes once enough evaluations are in. The idea gets a **net score** and moves to *For decision*.

Moderators can change a campaign's criteria in the *Criteria* tab until the first evaluation is submitted.

### 4.10 Ideas for Demand (business decisions)
**Who:** Business Decision Maker. Administrators can view only.

- **Workspace tabs:** For decision, Information requested, Parked, Accepted, Rejected and merged, Demands, Audit trail.
- **Decision pack** for each idea: net score, potential value and payback, feasibility, risks, the Review Board summary, human evaluations, and an **advisory AI recommendation**.
- **Decisions:** Accept, Request information, Park (with a review date), Merge (into a similar idea) or Reject. **A written rationale is always required.**
- **Recording:** the decision history records who decided, why, and whether they agreed with the AI.
- **Create demand:** for accepted ideas, the AI drafts the demand record. It has a title, business case, expected benefits, strategic objective, sponsor, priority and a phased timeline. You review and change it, then create it.

### 4.11 Innovation Portfolio
**Who:** Decision Maker, Moderator, Administrator (whole portfolio). Ideator, Contributor and Evaluator see only ideas they are involved in.

| Tab | Contents |
|---|---|
| **Overview** | KPIs (total ideas, approved, potential value, realised value, under implementation, conversion rate) and charts (value vs feasibility, lifecycle stage, business function, theme, potential vs realised) |
| **AI Portfolio Advisor** | Quick wins, strategic investments, high-risk initiatives, overlapping ideas, resource constraints and scaling opportunities, each linked to the ideas behind it |
| **Benefits realisation** | For each initiative: business case, baseline / target / actual KPI, expected and actual savings, realisation %, and status (On track, At risk, Behind, Achieved) |
| **Accepted ideas and demands** | Every accepted idea and its demand record |

Click any idea to open the side panel. From there you can **Start delivery**, **Mark as delivered** and **Record actuals**; evidence is required. Recording actuals updates the realised value everywhere.

### 4.12 Knowledge Hub
**Who:** everyone. A searchable library of historical ideas, completed initiatives, rejected ideas, lessons learned, business cases, best practices and technology trends.

- **Semantic search** finds items by meaning. For example, "lower what we pay vendors" finds procurement material. Each result shows a relevance score and what matched.
- **Filters:** content type, business function, technology, theme.
- **Item page:** linked ideas, related content, and a **relationship map** of functions, technologies, ideas and initiatives.
- **Relationships tab:** a grid of technologies against business functions. Click a cell to see the matching items.

### 4.13 AI Copilot
**Who:** everyone, from any page (**Ask Copilot** or ⌘/Ctrl + J), or as a full page.

- **Suggested prompts** change with the page and the record you have open.
- **Example questions:** "Find ideas related to procurement cost reduction", "Show the five highest-value ideas", "Identify overlapping ideas", "Summarize pending business decisions", "Recommend new innovation campaigns", "Identify stalled evaluations", "Prepare an executive innovation report".
- **Answers** include findings, links to records, sources, a confidence indicator and follow-up questions. The executive report can be downloaded.
- **Limits:** it only reads records you can open, and it never changes data.

### 4.14 Administration: AI Agent Governance
**Who:** Administrator manages. Moderator and Decision Maker can view, and act on approvals assigned to them.

| Tab | Contents |
|---|---|
| **Activity dashboard** | Runs, success rate, failures, blocked actions, approvals waiting, confidence, human overrides; charts by day and agent |
| **Agents** | All 18 AI agents: purpose, on/off, permissions, tools, approval mode, 30-day history. Open one to configure it (a reason is required) |
| **Human approvals** | Actions agents propose (comments, action items, reminders, decision advice) waiting for a person |
| **Execution logs** | Every agent run with sources, confidence, duration and error handling |
| **Audit trail** | Configuration changes, approvals, rejections, blocked attempts, human overrides of AI |
| **Policies & access** | The six guardrails, who decides each consequential action, roles per agent, and a guardrail test |

---

## 5. The Idea Journey: the whole story on one page

Open any idea's **Journey** tab, or **Profile menu → Showcase idea journey**. It shows eight steps, each marked *done*, *now* or *upcoming* and linked to its record:

1. **An employee's business problem:** their own words, and the AI conversation.
2. **Structured into an idea with AI:** versions, AI-drafted versus human-edited fields, value estimate, contributors.
3. **Community vote and shortlist.**
4. **Multi-Agent Review Board:** overall score, recommendation, six agent scores.
5. **Human evaluation:** net score, and each evaluator's score if your role may see them.
6. **Business decision:** decision, rationale and the AI's advice.
7. **Approved business initiative:** the demand record and plan.
8. **Measurable business value:** business case versus realised value, KPI movement, validated value by month.

The **showcase idea** is IDEA-0029, "Energy-aware production scheduling for the Pune plant". It has a complete story, ending at 88% of its business case realised.

---

## 6. Walkthrough: from problem to value

The full presenter version is in `docs/demo-script.md`.

| Step | Role | Action |
|---|---|---|
| 1 | Moderator | My IdeaHubs → **Draft with AI** → describe the challenge → **Generate campaign** → approve each section → **Launch** |
| 2 | Ideator | Discover → find the campaign → **Join IdeaHub** → **Submit an idea** |
| 3 | Ideator | Talk to the Idea Assistant until the fields are complete → confirm AI review → **Submit idea** |
| 4 | Ideator | Idea → AI Enrichment → **Estimate Business Impact** → **Save estimate to idea** |
| 5 | Ideator | Idea → Collaboration → invite a colleague with edit access |
| 6 | Voter, Moderator | Voting → rate the idea; then Shortlisting results → **Shortlist selected** |
| 7 | Moderator | Idea → AI Review Board → **Run AI assessment** |
| 8 | Moderator, Evaluator | **Start evaluation** → evaluator scores and submits → **Close evaluation** |
| 9 | Decision Maker | Ideas for Demand → decision pack → **Accept** with a rationale |
| 10 | Decision Maker | **Create demand** → review the AI draft → create |
| 11 | Decision Maker | Innovation Portfolio → find the idea |
| 12 | Decision Maker | Portfolio drill-down → **Start delivery** → **Record actuals** → open **Idea journey** |

---

## 7. How AI is used, and where people stay in control

| AI feature | What it does | Human control |
|---|---|---|
| Campaign Designer | Drafts campaign sections | Moderator approves each section |
| Idea Assistant | Drafts idea fields from conversation | Ideator confirms they reviewed the AI content |
| Enrichment, Facilitator, Devil's Advocate | Suggest improvements, estimates, challenges | Applied only when the person selects them |
| Vote summaries | One-line summary per idea | Information only |
| Review Board (6 agents + synthesis) | Scores and recommendation | Advisory; people can override any score |
| Evaluation Brief | Suggested criterion scores | The evaluator scores every criterion |
| Decision Advisor | Recommends a decision | The Decision Maker decides, with a rationale |
| Demand Drafter | Drafts the demand record | The Decision Maker edits and creates it |
| Portfolio Advisor | Finds quick wins, risks, overlaps | Information only |
| Copilot and Knowledge search | Answers with sources | Read-only |

**Guardrails.** Agents can never take these actions:
- approve, reject, shortlist, park or merge an idea;
- record or change a business decision;
- submit an evaluation;
- raise a demand;
- record realised value.

Any attempt is blocked and logged. Agent writes such as comments and reminders wait for a person to approve them. Every AI output shows its sources and a confidence level. Outputs below the agent's threshold are flagged for checking.

---

## 8. Statuses you will see

| Idea status | Meaning |
|---|---|
| Draft | Being written; only the author sees it |
| Submitted | In a campaign, open for votes |
| Shortlisted / Not shortlisted | The moderator's outcome after voting |
| In evaluation | Evaluators are scoring it |
| For decision | Evaluation closed; waiting for the Decision Maker |
| More info requested | The ideator must update and resubmit |
| Accepted / Rejected / Parked / Merged | Business decision |
| In implementation | Demand in delivery; benefits being tracked |
| Implemented | Delivered; value validated |

**Demand statuses:** Raised → In delivery → Delivered.

**Benefit statuses:** Not started, On track, At risk, Behind, Achieved. The status compares realised value with how much of the timeline has passed.

---

## 9. Demo tips and troubleshooting

- **Start fresh:** profile menu → **Reset demo data**. It clears everything created in this browser and keeps your role.
- **"Not available to your role":** use the **Switch to …** button on that page.
- **A button is disabled:** hover over it, or look nearby for the reason. Usually a required field or approval is missing.
- **Numbers on screen:** values are in **₹ crore a year**. "₹0.6 Cr" means ₹60 lakh.
- **Automated checks:** the browser tests in `e2e/` replay the whole journey. See `e2e/README.md`.

---

## 10. Glossary

| Term | Meaning |
|---|---|
| **IdeaHub** | A time-boxed campaign that collects ideas on one challenge |
| **Net score** | The average of the human evaluators' weighted scores (1–5) |
| **Weighted criteria** | A campaign's evaluation criteria, with weights totalling 100% |
| **Demand** | An approved initiative with a business case, sponsor, priority and plan |
| **Potential value** | Expected value of an accepted idea, ₹ crore a year |
| **Realised value** | Validated value delivered so far, ₹ crore a year |
| **Benefit realisation** | Realised value ÷ potential value |
| **Advisory** | AI output that informs a person but never decides |
| **Simulated** | The prototype's AI runs on rules in the browser, not a real language model |

---

## 11. What is not real yet

- **Data storage:** no server or sign-in. Data lives in your browser.
- **AI:** simulated. The code is ready to connect to an enterprise AI gateway through the `VITE_AI_GATEWAY_URL` and `VITE_AI_REVIEW_ENDPOINT` settings.
- **Notifications:** a fixed list.
- **Administration:** no user or role management, and knowledge items can't be added in the app.
