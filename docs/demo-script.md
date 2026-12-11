# IdeaHub AI: stakeholder demo script

About 20 minutes. The story: **an employee's business problem becomes a structured idea, is assessed by AI agents and by people, becomes an approved initiative and delivers measurable value.**

Switch roles with **Viewing as** in the top bar; each role is played by a named person, so ownership and conflict-of-interest rules are real.

| Role | Person |
|---|---|
| Moderator | Ishaan Malhotra |
| Ideator (employee) | Nabajyoti |
| Voter | Pooja Joshi |
| Evaluator | Lakshmi Krishnan |
| Business Decision Maker | Arvind Menon |
| Administrator | Nabajyoti |

## Before you start

- Profile menu → **Reset demo data**. This restores the seed data and keeps your current role.
- Use a desktop browser at 1440 px or wider. Everything also works on tablet and phone.
- All AI is simulated and labelled as such. There is no network call; answers are deterministic, so rehearsals match the live demo.

## Part 1: the finished story (3 min)

Open with the end, so the audience knows where the process leads.

1. Any role → profile menu → **Showcase idea journey**. This is IDEA-0029, “Energy-aware production scheduling for the Pune plant”.
2. Walk down the eight steps:
   - The employee's own words.
   - The AI-structured idea: versions, AI-drafted fields, and what people changed.
   - The vote and shortlist.
   - The six-agent Review Board.
   - Three human evaluations (net score 4.3).
   - The Decision Maker's rationale. The AI advised Accept and the Decision Maker agreed.
   - Demand DMD-0002 and its plan.
   - Validated value by month against the business case.
3. Point out: every status change was made by a person, and every step links to the record behind it.

## Part 2: live, from problem to value (12 min)

| # | Role | Where | What to show |
|---|---|---|---|
| 1 | Moderator | My IdeaHubs → **Draft with AI** | Type a brief (e.g. “Reduce procurement cost for indirect spend using AI-driven sourcing”), **Generate campaign**. Approve each AI section; launch is blocked until you do. Set submissions to open today, then **Launch**. |
| 2 | Ideator | Discover | Search for the campaign, open it, **Join IdeaHub**, **Submit an idea**. |
| 3 | Ideator | Idea Builder | Describe the problem in plain words and follow the assistant's suggested replies. Watch the ten fields fill in on the left, each labelled AI-drafted. Confirm you reviewed the AI content, then submit. |
| 4 | Ideator | Idea → AI Enrichment | **Estimate Business Impact** → **Save estimate to idea**. The change appears in Version History as AI-assisted. |
| 5 | Ideator | Idea → Collaboration | Invite Kavita Rao with edit access and @mention her in a comment. |
| 6 | Voter, then Moderator | Voting | As Voter, rate the idea (counts stay hidden while voting is open). As Moderator, open **Shortlisting results**, select the idea and shortlist it. |
| 7 | Moderator | Idea → AI Review Board | **Run AI assessment**: six agents run in parallel, then the synthesis. Show the scorecard, conflicts and missing information. |
| 8 | Moderator, then Evaluator | Idea → **Start evaluation**; Evaluation Studio | As Evaluator, open the assignment and the AI brief, use or override the AI suggestions, comment, declare no conflict, submit. As Moderator, **Close evaluation**. |
| 9 | Decision Maker | Ideas for Demand | Open the decision pack: net score, value, feasibility, risks and the advisory AI recommendation. **Accept**; a rationale is required. |
| 10 | Decision Maker | Decision pack → **Create demand** | The AI drafts the demand record; edit anything, then create it. |
| 11 | Decision Maker | Innovation Portfolio | The idea is in the KPIs, charts and **Accepted ideas and demands**. Filter by function and open the drill-down. |
| 12 | Decision Maker | Portfolio drill-down | **Start delivery**, then **Record actuals** with evidence. Open **Idea journey**: the new idea now tells the same story as the showcase. |

## Part 3: trust and control (5 min)

- **Copilot** (any page, ⌘/Ctrl + J): “Summarize pending business decisions”, “Prepare an executive innovation report” (downloadable). Answers link to records and show confidence.
- **Knowledge Hub**: search “lower what we pay vendors” to show semantic search, then open an item and its **Relationships** map.
- **Administration** (Administrator):
  - The activity dashboard.
  - **Human approvals**, where approving an AI comment posts it as you.
  - **Policies & access** → **Simulate agent attempt**, showing that an agent trying to accept an idea is blocked and logged.
  - **Audit trail**.

## If something goes wrong

- Anything odd: profile menu → **Reset demo data**.
- A page says it isn't available for your role: use the **Switch to …** button it offers.
- The automated version of Part 2 is `e2e/journey.mjs` (see `e2e/README.md`).
