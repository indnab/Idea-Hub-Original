# Original Idea Hub — Product Specification

| Item | Value |
|---|---|
| Product | Original Idea Hub (working name in the brief: "IdeaHub AI") |
| Document | Product requirements specification, version 0.1 (draft for review) |
| Date | 8 December 2026 |
| Status | Draft. Not yet implemented. |
| Inputs | Product vision (lifecycle, personas, modules) given in chat; the 12 high-fidelity wireframes "IdeaHub AI – AI-Powered Innovation Platform"; the design language of the EPMP QA Activity Tracker (`qa-activity-tracker/design-spec.md` §7) |
| Missing input | The "User Stories Original Idea Hub" spreadsheet. It arrived as unreadable binary and is not in the workspace. Rules that would come from it are marked **[A]** (assumption) and listed in §14 for confirmation. |

## How to read this document

- **Naming.** *Original Idea Hub* is the product. An *IdeaHub* is one innovation campaign inside it, which is the term the wireframes use ("Create IdeaHub", "Active IdeaHubs").
- **Source tags.** Every business rule carries a tag:
  - **[V]**: from the product vision.
  - **[WF n]**: shown in wireframe *n* (1–12) or in the end-to-end user flow strip **[WF flow]**.
  - **[A]**: an assumption that needs confirmation (see §14).
- **Wireframes are inspiration.** Layout, wording and sample numbers in the wireframes guide the design. They are not pixel specifications. The lifecycle, statuses, criteria and decision options they show are treated as business rules.
- **Requirement IDs.** These follow the pattern `FR-<MODULE>-<nn>`. Module codes are in §3.
- **Keywords.** "Must" is mandatory for release 1, "should" is expected but negotiable, and "may" is optional.

---

## 1. Product overview

### 1.1 Purpose

Original Idea Hub manages the complete enterprise innovation lifecycle in one place. It runs from spotting a business opportunity to measuring the value that an implemented idea actually delivered. AI assists at each step: it drafts, enriches, compares, reviews and summarises. **People make every decision** that changes an idea's status.

### 1.2 Innovation lifecycle (preserved from the vision and the wireframe user flow)

| # | Lifecycle stage [V] | Wireframe flow step [WF flow] | Lead persona | Module(s) |
|---|---|---|---|---|
| 1 | Discover business opportunities | — | Moderator, any employee | Discover Opportunities, Knowledge Hub |
| 2 | Create innovation campaigns (IdeaHubs) | Create IdeaHub (Moderator) | Moderator | My IdeaHubs |
| 3 | Submit ideas using conversational AI | Generate & Collaborate (Ideator + Team) | Ideator | My Ideas (Idea Builder) |
| 4 | Enrich ideas using enterprise knowledge | Generate & Collaborate | Ideator | Collaboration Studio, Knowledge Hub |
| 5 | Collaborate with contributors | Generate & Collaborate | Ideator, Contributor | Collaboration Studio |
| 6 | Vote and shortlist ideas | Vote / Shortlist (Voters) | Voter, Moderator | Voting |
| 7 | Evaluate with human evaluators and AI specialist agents | Evaluate (AI Agents + Evaluators) | Evaluator | Evaluation Studio (incl. Multi-Agent Review Board) |
| 8 | Make business acceptance decisions | Business Decision (Decision Maker) | Business Decision Maker | Ideas for Demand |
| 9 | Convert accepted ideas into demand records | — | Business Decision Maker | Ideas for Demand |
| 10 | Track implementation and realised business value | Track Value (Portfolio & Benefits) | Business Decision Maker, Administrator | Innovation Portfolio |

These modules run across every stage: Innovation Workspace (the dashboard), AI Copilot and Agent Administration.

### 1.3 Goals

- **G1.** Give leadership one view of innovation performance: pipeline, value, portfolio and AI insights [WF 1].
- **G2.** Cut the effort to create a well-formed campaign or idea through AI-guided drafting [WF 2, 4].
- **G3.** Improve idea quality before evaluation through enrichment and collaboration [WF 5].
- **G4.** Make evaluation consistent and explainable through weighted criteria and AI specialist agents [WF 6, 8].
- **G5.** Link accepted ideas to demand and to realised value, so the programme can prove its return [V, WF 10].

### 1.4 Out of scope for release 1 [A]

- Project execution tooling such as task boards and Gantt charts. Implementation is tracked through demand milestones and value only.
- Native mobile apps. The web app must be responsive (§12).
- Payments, rewards or gamification points.
- A public (external) innovation portal. Release 1 is for employees only.

---

## 2. Personas, roles and permissions

### 2.1 Personas

| Persona | Who | Primary goals |
|---|---|---|
| **Moderator** | Innovation manager or campaign owner | Spot opportunities, create and run IdeaHubs, invite the community and evaluators, shortlist ideas |
| **Ideator** | Any employee who submits an idea | Submit and improve ideas, track their progress |
| **Contributor** | Employee invited to co-develop an idea | Comment on, edit and add attachments to ideas they are invited to |
| **Voter** | Community member of an IdeaHub | Review, rate and vote on ideas |
| **Evaluator** | Subject-matter expert assigned to an IdeaHub | Score ideas against weighted criteria, informed by AI agent findings |
| **Business Decision Maker** | Business head or budget owner | Accept, reject, park or request more information; own demand and value |
| **Administrator** | Platform owner | Users and roles, criteria templates, AI agents, knowledge sources, audit |

### 2.2 Role model

- **Platform roles** are assigned by an Administrator: Moderator, Business Decision Maker and Administrator.
- **Campaign roles** apply inside one IdeaHub:
  - Voter: an IdeaHub community member.
  - Evaluator: assigned in campaign step 4 [WF 2].
- **Idea roles** apply inside one idea:
  - Ideator: the idea's author.
  - Contributor: invited by the Ideator or the Moderator.
- One user can hold several roles. A user's effective permissions are the union of their roles, minus the conflict-of-interest rules in BR-EVL-06 and BR-VOT-03.
- Every authenticated employee is an Ideator by default [A].

### 2.3 Permission matrix

Key: **C** create, **R** read, **U** update, **D** delete or withdraw, **X** execute the action, **—** no access. "Own" means records the user authored, or the IdeaHubs they moderate.

| Capability | Moderator | Ideator | Contributor | Voter | Evaluator | Decision Maker | Admin |
|---|---|---|---|---|---|---|---|
| View Innovation Workspace dashboard | R | R (personal view) | R (personal view) | R (personal view) | R (personal view) | R | R |
| Create or edit an opportunity | C R U | C R | R | R | R | C R U | C R U D |
| Create an IdeaHub | C | — | — | — | — | — | C |
| Edit, publish or close an IdeaHub | U X (own) | — | — | — | — | — | U X |
| Browse or join a public IdeaHub | X | X | X | X | X | X | X |
| Submit an idea | X | X | — | X | X | X | X |
| Edit an idea before submission | U (own) | U (own) | U (invited) | — | — | — | U |
| Invite contributors to an idea | X (own IdeaHub) | X (own idea) | — | — | — | — | X |
| Comment on an idea | X | X | X | X | X | X | X |
| Run AI enrichment on an idea | X | X (own) | X (invited) | — | — | — | X |
| Vote on ideas | — (own IdeaHub) [A] | X | X | X | — | — | — |
| Shortlist ideas | X (own IdeaHub) | — | — | — | — | — | X |
| Trigger multi-agent review | X (own IdeaHub) | — | — | — | X (assigned) | — | X |
| Score an idea in Evaluation Studio | — | — | — | — | X (assigned, no conflict) | — | — |
| Accept, reject, park or request info | — | — | — | — | — | X | — |
| Create or edit a demand record | — | — | — | — | — | C U | U |
| Record realised value | — | — | — | — | — | X | X |
| View Innovation Portfolio | R | R (own ideas) | R (invited ideas) | — | R (assigned) | R | R |
| Use Knowledge Hub | R | R | R | R | R | R | C R U D |
| Use AI Copilot | X | X | X | X | X | X | X |
| Agent Administration | — | — | — | — | — | — | C R U D |
| Manage users, roles and criteria templates | — | — | — | — | — | — | C R U D |
| View audit log | R (own IdeaHub) | — | — | — | — | R | R |

**Enforcement rule (BR-SEC-01).** The server checks every permission. Hiding a control in the UI is not access control. Release 1 is a prototype without a backend, so it enforces permissions in the client data layer and in route guards, and it must show a "Prototype" label (see NFR-SEC-07).

---

## 3. Modules

| Code | Module | Wireframe | Summary |
|---|---|---|---|
| WSP | Innovation Workspace | 1 | Enterprise dashboard: KPIs, pipeline, ideas by theme, value vs feasibility, AI insights |
| DSC | Discover Opportunities | 3 | Opportunity backlog and browsing or joining live IdeaHubs |
| HUB | My IdeaHubs | 2 | Create and manage campaigns through the 5-step AI Campaign Designer |
| IDE | My Ideas | 4 | Conversational AI Idea Builder and the user's idea list |
| COL | Collaboration Studio | 5 | Idea workspace: AI enrichment, collaboration, attachments, version history |
| VOT | Voting | 7 | Review, rate, vote on and shortlist ideas, with AI summaries |
| EVL | Evaluation Studio | 6, 8 | Weighted human scoring plus the Multi-Agent Review Board |
| DMD | Ideas for Demand | 9 | Business decisions and conversion to demand records |
| PRT | Innovation Portfolio | 10 | Portfolio, value realisation and AI portfolio advice |
| KNW | Knowledge Hub | 12 | Searchable enterprise knowledge and recommendations |
| CPL | AI Copilot | 11 | Global, context-aware assistant |
| AGT | Agent Administration | — (new) | Configure the AI specialist agents, prompts, knowledge sources and guardrails |
| ADM | Platform administration | — | Users, roles, criteria templates, themes, audit (supports every module) |

---

## 4. Lifecycle and status models

### 4.1 Opportunity status

`Draft → Open → Converted to IdeaHub | Archived`

- Only an Open opportunity can be converted into an IdeaHub. Converting it links the two records, and that link cannot be removed [A].

### 4.2 IdeaHub (campaign) status

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Scheduled: Publish (start date in future)
    Draft --> Live: Publish (start date today or past)
    Scheduled --> Live: Start date reached
    Live --> Closed: End date reached or Moderator closes early
    Closed --> Archived: All ideas reach a final state, or Admin archives
    Draft --> [*]: Delete (Draft only)
```

- **Closing Soon** is a derived badge on a Live IdeaHub. It shows when the end date is 7 days away or less [WF 3 shows the badge; the 7-day threshold is A].
- A Live IdeaHub has these phase windows inside its schedule [WF 2 "Schedule" step]:
  - Submission window (start to submission end).
  - Voting window.
  - Evaluation window.
  - Decision target date.

  The windows may overlap only in the order Submission ≤ Voting ≤ Evaluation ≤ Decision (BR-HUB-04).

### 4.3 Idea status

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted: Submit (readiness check passed)
    Draft --> Withdrawn: Ideator withdraws
    Submitted --> Withdrawn: Ideator withdraws (before shortlisting)
    Submitted --> NotShortlisted: Moderator closes shortlist
    Submitted --> Shortlisted: Moderator shortlists
    Shortlisted --> InEvaluation: Evaluation window opens / Moderator starts evaluation
    InEvaluation --> ForDecision: Required evaluations complete
    ForDecision --> Accepted: Decision Maker accepts
    ForDecision --> Rejected: Decision Maker rejects
    ForDecision --> Parked: Decision Maker parks
    ForDecision --> MoreInfoRequested: Decision Maker requests info
    MoreInfoRequested --> ForDecision: Ideator responds
    Parked --> ForDecision: Decision Maker reopens
    Accepted --> InImplementation: Demand record started
    InImplementation --> Implemented: Demand closed as delivered
    Implemented --> [*]
    Rejected --> [*]
```

**Pipeline mapping for dashboards** [WF 1]. Dashboards group these statuses into the six pipeline columns shown in the wireframe:

| Pipeline column | Statuses counted |
|---|---|
| Opportunities | Opportunities with status Open |
| Submitted | Submitted |
| Shortlisted | Shortlisted |
| Evaluation | InEvaluation, ForDecision, MoreInfoRequested |
| Approved | Accepted, InImplementation |
| Implemented | Implemented |

**Portfolio status mapping** [WF 10]:

| Portfolio status | Statuses counted |
|---|---|
| In Evaluation | Shortlisted, InEvaluation, ForDecision, MoreInfoRequested |
| Approved | Accepted, InImplementation |
| Implemented | Implemented |
| Rejected | Rejected, NotShortlisted |

Parked ideas are shown separately [A].

### 4.4 Demand record status [A]

`New → Planned → In Implementation → Delivered | Cancelled`

- Setting a demand to Delivered moves its idea to Implemented.
- Setting a demand to Cancelled returns its idea to Parked and notifies the Decision Maker [A].

---

## 5. Data entities and relationships

### 5.1 Entity relationship diagram

```mermaid
erDiagram
    USER ||--o{ ROLE_ASSIGNMENT : holds
    THEME ||--o{ IDEAHUB : categorises
    OPPORTUNITY |o--o| IDEAHUB : "converted into"
    IDEAHUB ||--o{ IDEAHUB_MEMBER : community
    IDEAHUB ||--o{ EVALUATOR_ASSIGNMENT : evaluators
    IDEAHUB ||--|| CRITERIA_SET : "evaluates with"
    CRITERIA_SET ||--|{ CRITERION : contains
    IDEAHUB ||--o{ IDEA : collects
    USER ||--o{ IDEA : "authors (Ideator)"
    IDEA ||--o{ IDEA_CONTRIBUTOR : "co-developed by"
    IDEA ||--o{ IDEA_VERSION : history
    IDEA ||--o{ ATTACHMENT : has
    IDEA ||--o{ COMMENT : has
    IDEA ||--o{ AI_ARTIFACT : "enriched by"
    IDEA ||--o{ VOTE : receives
    IDEA ||--o{ AGENT_REVIEW : "reviewed by"
    AGENT_REVIEW ||--|{ AGENT_FINDING : contains
    AGENT ||--o{ AGENT_FINDING : produces
    IDEA ||--o{ EVALUATION : "scored in"
    EVALUATION ||--|{ CRITERION_SCORE : contains
    CRITERION ||--o{ CRITERION_SCORE : "scored by"
    IDEA ||--o{ DECISION : "decided by"
    IDEA ||--o| DEMAND_RECORD : "converted to"
    DEMAND_RECORD ||--o{ MILESTONE : tracks
    DEMAND_RECORD ||--o{ VALUE_ENTRY : realises
    KNOWLEDGE_ITEM }o--o{ IDEA : "referenced by"
    AGENT }o--o{ KNOWLEDGE_SOURCE : uses
    USER ||--o{ AUDIT_EVENT : performs
```

### 5.2 Entity definitions

All entities carry `id`, `createdAt`, `createdBy`, `updatedAt` and `updatedBy`. Currency is INR, shown in crore as "₹ x.x Cr" [WF 1, 10].

| Entity | Key attributes | Rules |
|---|---|---|
| **User** | name, email, department, function, location, avatar, status (Active/Inactive) | Sourced from the enterprise directory (SSO) in production [A]. |
| **RoleAssignment** | userId, role, scope (Platform / IdeaHub id / Idea id) | Unique per user + role + scope. |
| **Theme** | name (e.g. Supply Chain, Sustainability, Customer Experience, Operational Excellence), active | Admin-managed list [WF 1–3]. |
| **Function** | name | Filter on Discover [WF 3]. Admin-managed. |
| **Opportunity** | code `OPP-0001`, title, problem statement, theme, function, source (Employee / AI insight / Knowledge Hub / Leadership), estimated value range, status | §4.1. |
| **IdeaHub** | code `IH-0001`, title, objective, description, theme, function, goals[] (1–5), success metrics[], visibility (Public / Invite-only), schedule windows, cover image, status, moderatorIds[], opportunityId? | §4.2. Shown as a card with participant and idea counts [WF 3]. |
| **IdeaHubMember** | ideaHubId, userId, joinedAt, source (Invited / Joined) | Members can submit and vote. |
| **EvaluatorAssignment** | ideaHubId, userId, criteriaScope (all criteria / named subset) [A] | Set in campaign step 4 [WF 2]. |
| **CriteriaSet** | name, criteria[], isTemplate | Weights sum to 100% (BR-EVL-01). Copied from an Admin template when an IdeaHub is created, then editable until evaluation starts. |
| **Criterion** | name, description, weight %, scale (1–5), guidance per score | Default set in §9.6 [WF 8]. |
| **Idea** | code `IDEA-0001`, ideaHubId, title, problem, proposed solution, beneficiaries, expected benefits, key challenges[], assumptions[], theme, estimated cost, potential value (₹), value confidence (Low/Med/High), feasibility (1–5), impact (1–5), readiness score %, status, tags[], aiSummary | §4.3. Example title: "AI-enabled Logistics Control Tower" [WF 5]. |
| **IdeaContributor** | ideaId, userId, permission (Comment / Edit), invitedBy, acceptedAt | |
| **IdeaVersion** | ideaId, versionNo, snapshot, changeSummary, author (user or AI-assisted) | A new version is saved on submit and on every accepted AI change [WF 5 "Version History"]. |
| **Attachment** | ideaId, fileName, type, size, storageRef, uploadedBy | NFR-SEC-04 limits. |
| **Comment** | ideaId, authorId, text, mentions[], parentId? | Threads one level deep [A]. |
| **AIArtifact** | ideaId or ideaHubId, type (Improvement / SimilarIdeas / Alternatives / AssumptionChallenge / ImpactEstimate / ExecutiveSummary / CampaignSuggestion / VoteSummary / EvaluationBrief), content, sources[], modelVersion, agentId?, status (Proposed / Applied / Dismissed) | Every AI output is stored with its sources (BR-AI-03). |
| **Vote** | ideaId, voterId, rating (1–5) [A], comment?, castAt | One per voter per idea (BR-VOT-01). |
| **Agent** | name (Strategy, Finance, Technology, Operations, Risk, Customer), purpose, instructions, knowledge sources[], output schema, scoring dimension, enabled, version | Managed in Agent Administration [WF 6]. |
| **AgentReview** | ideaId, triggeredBy, startedAt, completedAt, overallScore (1–5, 1 dp), recommendation (Proceed to Evaluation / Refine / Do not proceed) | [WF 6 shows "Overall score: 4.3 / 5" and "AI Recommendation: Proceed to Evaluation"]. |
| **AgentFinding** | agentReviewId, agentId, status (Queued / In Review / Done / Failed), score (1–5), keyFindings[], risks[], confidence, sources[] | [WF 6 shows Done and In Review]. |
| **Evaluation** | ideaId, evaluatorId, status (Assigned / In Progress / Completed), criterionScores[], weightedScore, overallComment, submittedAt | [WF 8 tabs]. |
| **CriterionScore** | evaluationId, criterionId, score (1–5), comment | |
| **Decision** | ideaId, decisionMakerId, outcome (Accept / Reject / Park / Request More Info), reason, netScoreAtDecision, aiRecommendationAtDecision, decidedAt | Append-only. The latest decision is current. |
| **DemandRecord** | code `DEM-0001`, ideaId, title, business owner, sponsor, budget (₹), planned start/end, expected value (₹), status (§4.4), external reference (e.g. a demand ID in the enterprise PPM tool) | One per accepted idea (BR-DMD-05). |
| **Milestone** | demandId, name, plannedDate, actualDate, status | |
| **ValueEntry** | demandId, period (month), value type (Cost saving / Revenue / Productivity / Risk avoidance / Other), planned ₹, realised ₹, evidence, validatedBy?, validatedAt? | Realised value counts in totals only after validation [A]. |
| **KnowledgeItem** | type (Historical Idea / Completed Initiative / Lesson Learned / Business Case / Best Practice / Technology Trend), title, summary, body or link, tags, theme, source system, owner, publishedAt | [WF 12 categories]. Historical Idea and Completed Initiative items may be generated from closed ideas and delivered demands. |
| **KnowledgeSource** | name, type (Knowledge Hub / document library / web / internal system), connection, enabled, lastIndexedAt | Grounds AI answers (BR-AI-02). |
| **Notification** | userId, type, entity ref, message, read | FR-X-01. |
| **AuditEvent** | actorId, action, entity type and id, before, after, at, aiAssisted (bool) | Append-only (NFR-SEC-05). |

### 5.3 Derived values

| Value | Definition |
|---|---|
| Idea readiness score | Percentage of the readiness checklist met (BR-IDE-03) |
| Vote count / average rating | Count of votes; mean rating to 1 dp |
| Evaluator weighted score | Σ (criterion score × criterion weight) ÷ 100, on a 1–5 scale, to 2 dp |
| Net score | Mean of completed evaluators' weighted scores, to 1 dp [WF 9 shows 4.5, 4.2, 3.8] |
| AI recommendation (decision board) | Accept if net score ≥ 4.0 and no High risk finding is open; Consider if 3.0–3.9 or a High risk finding is open; Not recommended if < 3.0 [A; WF 9 shows "Accept" at 4.5 and 4.2, "Consider" at 3.8] |
| Potential value | Sum of potential value of Accepted, InImplementation and Implemented ideas [A; WF 1, 10 show ₹12.4 Cr] |
| Realised value | Sum of validated realised value entries [WF 1, 10 show ₹4.8 Cr] |
| Value vs feasibility position | x = feasibility (1–5), y = potential value or impact (1–5); bubble size = potential value [WF 1, 10] |

---

## 6. User journeys

### UJ-1 Moderator turns an opportunity into a live IdeaHub

1. The Moderator opens **Discover Opportunities** and reviews Open opportunities, including those raised by AI insights. One example is "12 related ideas in Supply Chain can be consolidated into 3 larger initiatives" [WF 1].
2. The Moderator selects **Create IdeaHub from opportunity**, which opens the **AI Campaign Designer** with the title, problem and theme prefilled [WF 2].
3. **Step 1, Information.** The Moderator edits the title, objective, description, theme and goals. The AI Suggestions panel offers:
   - Refine objective
   - Suggested goals
   - Success metrics
   - Related past campaigns
   - Potential overlap check

   The Moderator picks suggestions and selects **Apply Suggestions**.
4. **Step 2, Schedule.** The Moderator sets the submission, voting, evaluation and decision dates.
5. **Step 3, Community.** The Moderator chooses Public or Invite-only and invites people, groups or departments.
6. **Step 4, Evaluators.** The Moderator assigns evaluators and confirms the criteria set. The weights must total 100%.
7. **Step 5, Review.** A readiness check lists any blocking and advisory issues. The Moderator selects **Publish**.
8. The IdeaHub appears on Discover as **Live**, or **Scheduled** if its start date is in the future. Invitees are notified.

### UJ-2 Ideator submits an idea through conversation

1. The Ideator opens a Live IdeaHub, or **My Ideas → New idea**, and lands in the **Conversational AI Idea Builder** [WF 4].
2. The AI asks "What problem or opportunity would you like to solve?" and then asks follow-up questions, such as the key challenges. It offers quick-reply chips, for example "High transportation cost", "Low route efficiency" and "Limited visibility".
3. The builder fills the structured idea as the conversation goes. The builder's steps are AI Conversation, Idea Details, Enrich & Analyze, Collaborate, and Review & Submit.
4. The Ideator reviews the details, optionally runs enrichment (UJ-3), and invites contributors (UJ-4).
5. At **Review & Submit**, the readiness check runs. When all mandatory items pass, the Ideator submits. The idea gets a code and becomes **Submitted**, and the Moderator is notified.

### UJ-3 Ideator enriches an idea with enterprise knowledge

1. In the **Collaboration Studio**, on the AI Enrichment tab [WF 5], the Ideator chooses one of these actions:
   - **Improve My Idea**: makes the idea clearer, more viable and better structured.
   - **Research Similar Ideas**: finds related ideas and best practices.
   - **Generate Alternatives**: explores other solution options.
   - **Challenge Assumptions**: gets a devil's advocate view.
   - **Estimate Business Impact**: estimates KPIs, savings and benefits.
   - **Generate Executive Summary**: creates a one-page pitch.
2. Each result shows its sources from the Knowledge Hub and from other ideas. The Ideator can **Apply** a result (all of it or selected parts), **Edit then apply**, or **Dismiss** it.
3. Applying a result saves a new idea version, labelled "AI-assisted".

### UJ-4 Contributors co-develop an idea

1. The Ideator invites contributors with Comment or Edit permission.
2. Contributors comment, @mention others, add attachments and, with Edit permission, change idea fields. Every change creates a version.
3. The Ideator can compare versions and restore an earlier one. Restoring saves it as a new version.

### UJ-5 Voters review, rate and vote; the Moderator shortlists

1. During the voting window, a Voter opens **Voting** and switches between **My Voting** (ideas in their IdeaHubs not yet voted) and **All Ideas** [WF 7].
2. Each idea card shows the AI summary and impact indicators. The Voter rates the idea, optionally comments, and selects **Vote**. The remaining vote budget is shown.
3. The Moderator sees ideas ranked by votes and rating, with AI duplicate and cluster flags. The Moderator selects ideas, selects **Shortlist**, and then **Close shortlist**. Ideas not selected become Not Shortlisted, and their Ideators are notified with the reason.

### UJ-6 Specialist AI agents and evaluators assess shortlisted ideas

1. When evaluation opens, the **Multi-Agent Review Board** runs for each shortlisted idea [WF 6]. The six agents are Strategy, Finance, Technology, Operations, Risk and Customer. Each agent shows its status (Queued, In Review, Done or Failed), its score, and its key findings. Example findings:
   - "High strategic alignment with cost optimization goal"
   - "Potential savings of ₹8–12 Cr per annum"
   - "Technically feasible with existing systems"
   - "Moderate implementation risk"
2. A synthesis panel shows the overall score and the AI recommendation.
3. Each assigned Evaluator opens **Evaluation Studio**, which has the tabs Assigned, In Progress and Completed [WF 8]. The Evaluator reads the **AI Evaluation Brief**, scores each criterion from 1 to 5, adds comments, and selects **Submit Evaluation**.
4. When the required number of evaluations is complete (BR-EVL-04), the idea moves to **For Decision**.

### UJ-7 Business Decision Maker decides and creates demand

1. The Decision Maker opens **Ideas for Demand**, which has the tabs For Decision, Accepted, Rejected and Parked [WF 9]. Each row shows the net score, the AI recommendation, and a decision control.
2. The Decision Maker opens the idea's decision pack: the executive summary, evaluation results, agent findings and value estimate. They choose Accept, Reject, Park or Request More Info, and give a reason where the rules require one.
3. Accepting an idea creates a **Demand record**, prefilled from the idea. The Decision Maker confirms the business owner, budget, dates and expected value.

### UJ-8 Tracking implementation and value

1. The demand owner updates milestones and enters planned and realised value each month.
2. A Decision Maker or a Finance validator validates realised value entries [A].
3. **Innovation Portfolio** shows these items [WF 10]:
   - total ideas, approved count, potential value and realised value;
   - the value vs feasibility chart;
   - the portfolio by status;
   - the AI Portfolio Advisor, for example "3 quick wins and 2 strategic investments identified".

   The Decision Maker opens **View Recommendations**.

### UJ-9 Anyone asks the AI Copilot

1. From any page, the user opens the **AI Copilot** ("Hi, I'm your Original Idea Hub Copilot. How can I help you today?") [WF 11].
2. The user picks a starter or types a question. Starters include:
   - "Find ideas on cost reduction"
   - "Summarize top 5 ideas for approval"
   - "Recommend new innovation challenges"
   - "Identify overlapping ideas"
3. The Copilot answers using only the data this user may see, cites the sources, and links to the records.

### UJ-10 Administrator configures an AI agent

1. The Administrator opens **Agent Administration** and selects the Finance agent.
2. The Administrator edits the instructions, the knowledge sources, the scoring guidance and the output fields.
3. The Administrator runs the agent against a sample idea in a **test console**, reviews the output, and publishes the change as a new agent version. Reviews that are already complete keep the version they used.

---

## 7. Functional requirements

### 7.1 Innovation Workspace (WSP) [WF 1]

- **FR-WSP-01.** The workspace must show a personalised greeting ("Welcome back, <first name>").
- **FR-WSP-02.** It must show these KPI tiles:
  - Active IdeaHubs
  - Ideas Submitted
  - Under Evaluation
  - Accepted
  - Potential Value (₹ Cr)
  - Realized Value (₹ Cr)

  Selecting a tile opens the filtered list behind its number.
- **FR-WSP-03.** It must show the **Innovation Pipeline** with the six columns and counts defined in §4.3. Selecting a column opens the ideas in that column.
- **FR-WSP-04.** It must show an **Ideas by Theme** bar chart and a **Value vs Feasibility** chart.
- **FR-WSP-05.** It must show **AI Insights**: at least three generated insights, each with a link to the records behind it.
- **FR-WSP-06.** Data scope depends on the user's role:
  - Moderators, Decision Makers and Admins see the enterprise view, which they can filter by theme, function, IdeaHub and date range.
  - Other users see a personal view: their ideas, votes due, evaluations due and contributions.
- **FR-WSP-07.** The workspace should show a "My tasks" panel: votes due, evaluations due, decisions due, contributor invites and info requests.

### 7.2 Discover Opportunities (DSC) [WF 3]

- **FR-DSC-01.** The page must list IdeaHubs as cards. Each card shows the cover image, title, status badge (Live, Scheduled or Closing Soon), participant count and idea count.
- **FR-DSC-02.** Users must be able to search by keyword across IdeaHubs, themes and challenges, and filter by Theme, Function and Status.
- **FR-DSC-03.** Users must be able to join a Public IdeaHub in one action. An Invite-only IdeaHub is shown only to invitees.
- **FR-DSC-04.** The page must have an **Opportunities** tab listing Open opportunities. Moderators and Decision Makers can create and edit opportunities, and any user can propose one, which starts as Draft and needs a Moderator to open it [A].
- **FR-DSC-05.** Moderators must be able to convert an Open opportunity into an IdeaHub (UJ-1).
- **FR-DSC-06.** The page should show "Recommended for you" IdeaHubs, based on the user's function and past activity.

### 7.3 My IdeaHubs (HUB) [WF 2]

- **FR-HUB-01.** The module must list the IdeaHubs the user moderates, with their status, phase, idea count and next deadline.
- **FR-HUB-02.** It must provide the **AI Campaign Designer**, a 5-step wizard: Information, Schedule, Community, Evaluators, Review. It shows step progress, allows Back and Next, and autosaves the Draft.
- **FR-HUB-03.** The Information step must capture the title, objective, description, theme and goals.
- **FR-HUB-04.** The Information step must offer **Generate with AI**, which drafts the objective, description and goals from a short prompt. It must also offer an **AI Suggestions** panel with five suggestion types: refine objective, suggested goals, success metrics, related past campaigns and potential overlap check. Each suggestion can be applied individually, or all selected suggestions applied together.
- **FR-HUB-05.** The Schedule step must capture the four phase windows and validate them against BR-HUB-04.
- **FR-HUB-06.** The Community step must capture visibility, invitees (users, groups, departments) and an optional welcome message.
- **FR-HUB-07.** The Evaluators step must capture evaluator assignments and the criteria set. The criteria set starts from an Admin template, and the Moderator can add, remove and reweight criteria.
- **FR-HUB-08.** The Review step must show the readiness check. Blocking items prevent publishing, and advisory items warn only.
- **FR-HUB-09.** Moderators must be able to edit a Live IdeaHub's description, invitees and evaluators, extend its end date, and close it early with a reason.
- **FR-HUB-10.** Moderators must see an IdeaHub dashboard with participation, ideas by status, votes, evaluation progress and decision outcomes.

### 7.4 My Ideas (IDE) [WF 4]

- **FR-IDE-01.** The module must list the user's ideas (authored and contributed), with their status, IdeaHub, last update and next action.
- **FR-IDE-02.** It must provide the **Conversational AI Idea Builder**, with the steps AI Conversation, Idea Details, Enrich & Analyze, Collaborate, and Review & Submit.
- **FR-IDE-03.** In the AI Conversation step, the AI must ask guided questions covering the problem, beneficiaries, proposed solution, expected benefits and key challenges. It offers quick-reply chips and a free-text input.
- **FR-IDE-04.** The builder must keep the structured idea fields in sync with the conversation and show which fields are filled. The user can switch to Idea Details at any time and edit the fields directly.
- **FR-IDE-05.** An idea must belong to exactly one IdeaHub. If the user starts from My Ideas, the AI suggests matching Live IdeaHubs and the user picks one.
- **FR-IDE-06.** The builder must run the **duplicate check** (BR-IDE-05) before submission and show similar existing ideas.
- **FR-IDE-07.** Users must be able to save a Draft, return to it later, and withdraw an idea according to BR-IDE-07.
- **FR-IDE-08.** When a Decision Maker requests more information, the Ideator must be able to respond with a message, updated fields and attachments.

### 7.5 Collaboration Studio (COL) [WF 5]

- **FR-COL-01.** The idea workspace must show the idea header: title, code, status badge (e.g. "In Draft") and IdeaHub. It must have a left navigation with Overview, AI Enrichment, Collaboration (n), Attachments (n) and Version History.
- **FR-COL-02.** The AI Enrichment tab must offer the six actions listed in UJ-3. Each action returns a reviewable result with sources.
- **FR-COL-03.** The Collaboration tab must support invitations (Comment or Edit), threaded comments, @mentions and a contributor list.
- **FR-COL-04.** The Attachments tab must support upload, preview (images, PDF), download and delete (by the uploader or the Ideator), within the limits in NFR-SEC-04.
- **FR-COL-05.** The Version History tab must list versions with their author, time, change summary and an AI-assisted flag. It must support side-by-side comparison and restore.
- **FR-COL-06.** After submission, idea fields are read-only except through the More Info flow. Comments and attachments stay open until a decision is made [A].

### 7.6 Voting (VOT) [WF 7]

- **FR-VOT-01.** The module must have two tabs: My Voting (n), for ideas awaiting the user's vote in the open voting windows of the user's IdeaHubs, and All Ideas.
- **FR-VOT-02.** Each idea card must show the title, a one-line AI summary, impact indicators (value band, feasibility, theme) and the Vote control.
- **FR-VOT-03.** Users must be able to filter and sort by IdeaHub, theme, votes and recency.
- **FR-VOT-04.** A vote must capture a rating from 1 to 5 and an optional comment. Users must be able to change or withdraw their vote while the window is open.
- **FR-VOT-05.** The page must show the remaining vote budget per IdeaHub (BR-VOT-02).
- **FR-VOT-06.** Moderators must have a **Shortlist** view: a ranking by vote count and average rating, AI cluster and duplicate flags, multi-select Shortlist and Not Shortlisted actions with a reason, and **Close shortlist**.
- **FR-VOT-07.** Voters should be able to compare up to 3 ideas side by side.

### 7.7 Evaluation Studio (EVL) [WF 6, 8]

- **FR-EVL-01.** The Evaluator queue must have the tabs Assigned (n), In Progress (n) and Completed (n).
- **FR-EVL-02.** The scoring form must list each criterion with its weight and a 1–5 score selector, and a comment field for each criterion. It must show the live weighted score.
- **FR-EVL-03.** The scoring form must offer an **AI Evaluation Brief**: a summary of the idea, the agent findings relevant to each criterion, comparable past ideas, and open risks.
- **FR-EVL-04.** Evaluators must be able to save a draft and select **Submit Evaluation**. A submitted evaluation is locked, unless the Moderator reopens it with a reason.
- **FR-EVL-05.** The module must provide the **Multi-Agent Review Board**. It shows a card per agent with the agent's status and score, the key findings, and a synthesis with the overall score (1–5) and the AI recommendation.
- **FR-EVL-06.** Moderators and assigned Evaluators must be able to rerun a single agent or the whole board. Each run is kept as a separate review.
- **FR-EVL-07.** Moderators must see evaluation progress per idea and evaluator, send reminders, and reassign evaluators.
- **FR-EVL-08.** The module must flag **score divergence** when evaluators' weighted scores for the same idea differ by more than 1.5 [A]. It must also flag a gap of more than 1.0 between the human net score and the AI overall score.

### 7.8 Ideas for Demand (DMD) [WF 9]

- **FR-DMD-01.** The module must have the tabs For Decision (n), Accepted (n), Rejected (n) and Parked (n).
- **FR-DMD-02.** Each row must show the idea, net score, AI recommendation (Accept, Consider or Not recommended) and a decision control.
- **FR-DMD-03.** The decision pack must show the executive summary, the evaluation summary (per criterion and per evaluator), the agent findings, the value estimate, comments and history.
- **FR-DMD-04.** The decision outcomes must be Accept, Reject, Park and Request More Info, and must follow BR-DMD rules.
- **FR-DMD-05.** Accepting an idea must create a Demand record prefilled from the idea and open it for confirmation.
- **FR-DMD-06.** The module must support exporting the demand record (CSV/XLSX) and should support pushing it to an external demand or PPM system through an integration adapter [A].
- **FR-DMD-07.** Decision Makers must be able to reopen a Parked idea.

### 7.9 Innovation Portfolio (PRT) [WF 10]

- **FR-PRT-01.** The portfolio must show these KPI tiles: Total Ideas, Approved, Potential Value and Realized Value.
- **FR-PRT-02.** It must show a **Value vs Feasibility** bubble chart, with quadrants labelled Quick wins, Strategic investments, Fill-ins and Reconsider [A]. Selecting a bubble opens the idea.
- **FR-PRT-03.** It must show **Portfolio by Status** as a donut chart, with the total in the centre and the mapping from §4.3.
- **FR-PRT-04.** It must show the **AI Portfolio Advisor** summary and **View Recommendations**, which lists quick wins, strategic investments, overlaps and gaps by theme, each with a rationale.
- **FR-PRT-05.** It must provide a demand and value tracker: demands with milestones, planned vs realised value by month, and validation status.
- **FR-PRT-06.** Users must be able to filter the portfolio by theme, function, IdeaHub, status and period, and export it to XLSX and PDF.

### 7.10 Knowledge Hub (KNW) [WF 12]

- **FR-KNW-01.** The Knowledge Hub must provide a global search across ideas, initiatives, lessons learned and research.
- **FR-KNW-02.** It must show category tiles with counts: Historical Ideas, Completed Initiatives, Lessons Learned, Business Cases, Best Practices and Technology Trends.
- **FR-KNW-03.** It must show **Recommended for You**, based on the user's current ideas, IdeaHubs and function. Example items are "Supply Chain Automation – Lessons Learned" and "Innovation ROI Framework – Template".
- **FR-KNW-04.** An item page must show the summary, the body or link, tags, related ideas, and the owner.
- **FR-KNW-05.** Admins and Moderators [A] must be able to create, edit and retire items. Closed ideas and delivered demands should be offered as draft Historical Idea and Completed Initiative items.
- **FR-KNW-06.** Knowledge items must be available to AI features as grounding sources (BR-AI-02).

### 7.11 AI Copilot (CPL) [WF 11]

- **FR-CPL-01.** The Copilot must be a global panel that opens from every page, through a header button and a keyboard shortcut.
- **FR-CPL-02.** It must offer starter prompts, at least the four in UJ-9, chosen according to the user's role and current page.
- **FR-CPL-03.** It must answer questions about ideas, IdeaHubs, evaluations, the portfolio and knowledge items. Answers include citations and record links.
- **FR-CPL-04.** It must be context-aware. On an idea page, "summarise this" refers to that idea.
- **FR-CPL-05.** It must offer **actions** only through confirmation. For example: "Draft an IdeaHub from this", "Open Shortlist view", "Create opportunity". The Copilot never changes data without the user confirming.
- **FR-CPL-06.** It must keep the conversation history per session. The user should be able to clear it.

### 7.12 Agent Administration (AGT) [V, new]

- **FR-AGT-01.** The module must list the agents with their name, purpose, status (Enabled or Disabled), version, last update and usage (number of reviews in the last 30 days).
- **FR-AGT-02.** It must provide an agent editor with these fields: name, purpose, instructions, the scoring dimension and guidance for 1–5, output fields (score, findings, risks, confidence), knowledge sources, and the criteria the agent informs (its mapping to Evaluation Studio criteria).
- **FR-AGT-03.** It must provide a test console that runs the draft agent against a chosen idea without saving to that idea.
- **FR-AGT-04.** It must version agents. Publishing creates a new version, completed reviews keep their version, and an earlier version can be restored as a new version.
- **FR-AGT-05.** It must provide guardrail settings: blocked topics, a PII redaction toggle, the maximum sources per answer, and a "require citations" toggle.
- **FR-AGT-06.** It must provide knowledge source management: add, enable or disable, reindex, and last indexed time.
- **FR-AGT-07.** It must provide AI usage and quality monitoring: runs, failures, average latency, user feedback (thumbs up or down) and the acceptance rate of AI suggestions.
- **FR-AGT-08.** It should allow configuring which agents run by default for each IdeaHub theme.

### 7.13 Cross-cutting

- **FR-X-01 Notifications.** In-app notifications (bell) must cover these events: invited to an IdeaHub, invited as contributor, @mention, voting opens or closes, shortlisted or not shortlisted, evaluation assigned, evaluation due in 2 days, decision made, more info requested, and demand milestone due. Email digests should be available [A].
- **FR-X-02 Global search.** The header must offer search across IdeaHubs, ideas, opportunities and knowledge items, limited to records the user may see.
- **FR-X-03 Audit.** Every status change, decision, score submission, AI suggestion applied, permission change and agent publish must be written to the audit log.
- **FR-X-04 Administration.** Admins must be able to manage users and roles, themes, functions, criteria templates, the vote budget default and the Closing Soon threshold.
- **FR-X-05 Role switching (prototype only).** Release 1, which has no SSO, must provide a persona switcher in the header, as the QA Activity Tracker does.
- **FR-X-06 Export.** Lists (ideas, evaluations, decisions, portfolio) must export to XLSX. The decision pack and portfolio must export to PDF.

---

## 8. Screen-level requirements

### 8.1 Global shell and design language

- **Visual design.** Follow the EPMP QA Activity Tracker design language (`qa-activity-tracker/design-spec.md` §7):
  - Inter, dense 13–14px UI.
  - Indigo sidebar (`#2d3394`) with pill navigation and an active gradient (`#245bff → #2d3394`).
  - White cards with a 12px radius, on the peach-to-lavender page gradient.
  - Pale-blue table headers (`#edf3ff`), pill tab strips, and bordered status badges with a leading dot.
  - Primary colour `#2153f5`.
- **AI-generated content** gets a consistent violet "AI" accent and a sparkle icon. This is the only visual addition to the QA Tracker palette [A].
- **Sidebar.** The product logo "Original Idea Hub" sits at the top. The navigation items, filtered by role, are:
  - Overview (Innovation Workspace)
  - Discover Opportunities
  - My IdeaHubs
  - My Ideas
  - Collaboration Studio
  - Voting
  - Evaluations
  - Ideas for Demand
  - Innovation Portfolio
  - Knowledge Hub
  - AI Copilot
  - Agent Administration (Admin only)

  The order follows WF 1. The sidebar collapses to icons and becomes a drawer below 1024px.
- **Header.** The header contains:
  - global search;
  - the notification bell with an unread count;
  - the avatar menu (profile, persona switcher in the prototype, sign out);
  - the Copilot button.
- **Page header.** Each page has a breadcrumb ("Original Idea Hub / <Module> / <Record>"), a title, an optional description and right-aligned actions.
- **States.** Every data screen must have four states: loading (skeleton), empty (an explanation plus the primary action), error (a message plus retry) and no permission (an explanation plus who to contact).

### 8.2 Screen inventory

| ID | Screen | Route [A] | Personas | Key elements | Primary actions |
|---|---|---|---|---|---|
| S-01 | Innovation Workspace | `/` | All | KPI tiles ×6, pipeline, ideas by theme, value vs feasibility, AI insights, my tasks | Open tile/column/insight |
| S-02 | Discover Opportunities | `/discover` | All | Search, Theme/Function/Status filters, IdeaHub cards, Opportunities tab | Join, View, Create opportunity, Convert to IdeaHub |
| S-03 | My IdeaHubs list | `/ideahubs` | Moderator, Admin | Table: code, title, status, phase, ideas, next deadline | New IdeaHub, Open |
| S-04 | AI Campaign Designer | `/ideahubs/new`, `/ideahubs/:id/edit` | Moderator, Admin | 5-step stepper, form, AI Campaign Designer card with Generate with AI, AI Suggestions panel | Next, Back, Save draft, Apply suggestions, Publish |
| S-05 | IdeaHub detail | `/ideahubs/:id` | Members | Header, phase timeline, about, ideas list, moderator dashboard tab | Submit idea, Join, Close early (Moderator) |
| S-06 | My Ideas list | `/ideas` | All | Table: code, title, IdeaHub, status, readiness, next action | New idea, Open |
| S-07 | Conversational AI Idea Builder | `/ideas/new`, `/ideas/:id/build` | Ideator | Step list, chat thread, quick-reply chips, input, live field summary | Send, Skip to details, Save draft, Submit |
| S-08 | Idea Workspace (Collaboration Studio) | `/ideas/:id` | Ideator, Contributor, Moderator, Evaluator (read) | Header + status, side nav, tabs: Overview, AI Enrichment, Collaboration, Attachments, Version History | Enrichment actions, Invite, Comment, Upload, Compare, Restore |
| S-09 | Voting | `/voting` | Voter, Ideator, Contributor | Tabs My Voting / All Ideas, filters, idea cards with AI summary, vote budget | Vote, Change vote, Compare |
| S-10 | Shortlist | `/ideahubs/:id/shortlist` | Moderator | Ranked table, cluster/duplicate flags, multi-select | Shortlist, Not shortlisted, Close shortlist |
| S-11 | Multi-Agent Review Board | `/ideas/:id/agent-review` | Moderator, Evaluator, Decision Maker (read) | Agent cards ×6 (status, score), key findings, synthesis + recommendation | Run review, Rerun agent, Proceed to evaluation |
| S-12 | Evaluation Studio | `/evaluations`, `/evaluations/:id` | Evaluator | Tabs Assigned / In Progress / Completed; criteria table (criterion, weight, score 1–5, comment); live weighted score | AI Evaluation Brief, Save draft, Submit evaluation |
| S-13 | Ideas for Demand | `/demand` | Decision Maker | Tabs For Decision / Accepted / Rejected / Parked; table (idea, net score, AI recommendation, decision) | Open decision pack, Accept, Reject, Park, Request info |
| S-14 | Decision pack | `/demand/:ideaId` | Decision Maker | Executive summary, scores, agent findings, value, history | Decide, Export PDF |
| S-15 | Demand record | `/demand/records/:id` | Decision Maker, Admin | Fields, milestones, value entries, validation | Save, Add milestone, Add value entry, Validate |
| S-16 | Innovation Portfolio | `/portfolio` | Decision Maker, Moderator, Admin | KPI ×4, value vs feasibility bubble chart, status donut, AI Portfolio Advisor, value tracker | View recommendations, Filter, Export |
| S-17 | Knowledge Hub | `/knowledge` | All | Search, category tiles ×6, Recommended for You | Search, Open item, Add item (Admin) |
| S-18 | Knowledge item | `/knowledge/:id` | All | Summary, body/link, tags, related ideas | Edit (Admin) |
| S-19 | AI Copilot panel | overlay on every page | All | Greeting, starter chips, thread with citations, input | Ask, Confirm action, Clear |
| S-20 | Agent Administration | `/admin/agents`, `/admin/agents/:id` | Admin | Agent list, editor, test console, versions, guardrails, knowledge sources, monitoring | Save draft, Test, Publish, Restore version |
| S-21 | Platform administration | `/admin` | Admin | Users and roles, themes, functions, criteria templates, settings, audit log | CRUD |
| S-22 | Notifications | header bell and `/notifications` | All | List with read/unread | Open, Mark all read |

### 8.3 Field-level rules for key forms

**S-04 IdeaHub, Information step**

| Field | Type | Required | Validation |
|---|---|---|---|
| Title | text | Yes | 5–120 characters. Unique among Live and Scheduled IdeaHubs (case-insensitive) [A] |
| Objective | text | Yes | 20–300 characters |
| Description | rich text | Yes | 50–5,000 characters |
| Theme | single select | Yes | An active theme |
| Function | multi select | No | An active function |
| Goals | multi select or free text | Yes | 1–5 goals [WF 2 shows "3 selected"] |
| Success metrics | list | No | Each metric has a name and a target |
| Cover image | image | No | JPG or PNG, ≤ 2 MB |

**S-07 and S-08 Idea**

| Field | Type | Required for submit | Validation |
|---|---|---|---|
| Title | text | Yes | 5–120 characters |
| IdeaHub | select | Yes | A Live IdeaHub inside its submission window |
| Problem statement | text | Yes | ≥ 30 characters |
| Proposed solution | text | Yes | ≥ 50 characters |
| Beneficiaries | multi select | Yes | ≥ 1 |
| Expected benefits | text | Yes | ≥ 20 characters |
| Key challenges | list | No | — |
| Estimated cost (₹) | number | No | ≥ 0 |
| Potential value (₹) | number | No | ≥ 0. A confidence level is required if a value is given |
| Attachments | files | No | NFR-SEC-04 limits |

**S-12 Evaluation**

| Field | Required | Validation |
|---|---|---|
| Score per criterion | Yes, all criteria | Integer from 1 to 5 |
| Criterion comment | Yes when the score is 1 or 2 [A] | ≥ 10 characters |
| Overall comment | Yes | ≥ 20 characters |
| Conflict-of-interest declaration | Yes | A checkbox confirming no conflict (BR-EVL-06) |

**S-13 and S-14 Decision**

| Outcome | Reason required | Other |
|---|---|---|
| Accept | Only when the AI recommendation is not "Accept" (BR-DMD-03) | Opens the demand record |
| Reject | Yes, ≥ 20 characters | The Ideator is notified with the reason |
| Park | Yes, plus a review date | A reminder is sent on the review date |
| Request More Info | Yes, the question to the Ideator | Response due date, default 7 days [A] |

---

## 9. Business rules

### 9.1 IdeaHubs (BR-HUB)

| ID | Rule | Source |
|---|---|---|
| BR-HUB-01 | Only Moderators and Admins can create an IdeaHub. The creator becomes its first Moderator. | [V, WF flow] |
| BR-HUB-02 | An IdeaHub is created through the five steps Information, Schedule, Community, Evaluators and Review. Publishing requires every blocking readiness item to pass. | [WF 2] |
| BR-HUB-03 | Blocking readiness items: all required Information fields are valid; all schedule windows are set; at least 1 evaluator is assigned; the criteria weights total 100%; the community is set (Public, or at least 1 invitee). Advisory items: an overlap with a Live IdeaHub was found; fewer than 3 evaluators; no success metrics. | [A] |
| BR-HUB-04 | Schedule order: submission start < submission end ≤ voting end ≤ evaluation end ≤ decision target. Voting may run during submission. Evaluation starts after shortlisting closes. | [A] |
| BR-HUB-05 | A Live IdeaHub's criteria set and weights are locked once the first evaluation is submitted. | [A] |
| BR-HUB-06 | Closing an IdeaHub early requires a reason. Draft ideas inside it can no longer be submitted, and their Ideators are notified. | [A] |
| BR-HUB-07 | The Closing Soon badge shows when 7 days or fewer remain before submission end. Admins can configure the threshold. | [WF 3; threshold A] |
| BR-HUB-08 | Only Draft IdeaHubs can be deleted. Other IdeaHubs can only be closed and archived. | [A] |

### 9.2 Ideas (BR-IDE)

| ID | Rule | Source |
|---|---|---|
| BR-IDE-01 | An idea belongs to exactly one IdeaHub and can be submitted only during that IdeaHub's submission window. | [V] |
| BR-IDE-02 | Only IdeaHub members can submit. Joining a Public IdeaHub makes the user a member. | [A] |
| BR-IDE-03 | The readiness score is the share of the 8 readiness checks met: title, problem, solution, beneficiaries, benefits, at least 1 challenge, a value estimate, and the duplicate check reviewed. Submitting requires the 5 mandatory fields of §8.3. A readiness score below 60% gives a warning, not a block. | [A] |
| BR-IDE-04 | Each idea gets a unique sequential code (`IDEA-0001`) when it is first saved. | [A] |
| BR-IDE-05 | Before submission, the duplicate check compares the idea with ideas in all IdeaHubs that the user may see. Matches with similarity ≥ 0.80 must be shown. The Ideator must confirm "This is different" or link the idea as related. Submission is not blocked. | [A] |
| BR-IDE-06 | After submission, only the More Info flow can change the idea's fields. Comments and attachments stay allowed until a decision. | [A] |
| BR-IDE-07 | An Ideator can withdraw their idea while it is Draft or Submitted. After shortlisting, only the Moderator can withdraw it, and a reason is required. | [A] |
| BR-IDE-08 | Every saved change creates a version. Restoring a version creates a new version and never deletes history. | [WF 5] |

### 9.3 Collaboration (BR-COL)

| ID | Rule | Source |
|---|---|---|
| BR-COL-01 | The Ideator, or the IdeaHub's Moderator, can invite contributors. A contributor has either Comment or Edit permission. | [V] |
| BR-COL-02 | An idea has at most 10 contributors. | [A] |
| BR-COL-03 | Contributors are listed on the idea and in the decision pack. Only the Ideator is the author. | [A] |
| BR-COL-04 | A comment can be edited by its author for 15 minutes, and deleted by its author or a Moderator. Deleted comments show "Comment removed". | [A] |

### 9.4 Voting and shortlisting (BR-VOT)

| ID | Rule | Source |
|---|---|---|
| BR-VOT-01 | Each voter has one vote per idea. A vote is a rating from 1 to 5 plus an optional comment. It can be changed or withdrawn while the voting window is open. | [WF 7; rating scale A] |
| BR-VOT-02 | Each voter has a vote budget per IdeaHub (default 10, configurable). A withdrawn vote returns its budget. | [A] |
| BR-VOT-03 | Users cannot vote on ideas they authored or contribute to. Moderators cannot vote in IdeaHubs they moderate. | [A] |
| BR-VOT-04 | Voting is allowed only during the voting window and only on Submitted ideas. | [A] |
| BR-VOT-05 | Vote counts and average ratings are hidden from voters until the window closes. Moderators see them live. | [A] |
| BR-VOT-06 | The Moderator shortlists. Votes and AI flags inform the shortlist but never decide it. Closing the shortlist sets every remaining Submitted idea to Not Shortlisted, and requires a reason for each, which can be a single reason for the whole group. | [WF flow; A] |
| BR-VOT-07 | Ideas that the AI flags as duplicates can be merged by the Moderator. The surviving idea keeps the votes, with duplicate voters de-duplicated, and lists the merged Ideators as contributors. | [A] |

### 9.5 Multi-agent review (BR-AGR)

| ID | Rule | Source |
|---|---|---|
| BR-AGR-01 | Six specialist agents assess each shortlisted idea: Strategy, Finance, Technology, Operations, Risk and Customer. Admins can enable or disable agents and add new ones. | [WF 6, V] |
| BR-AGR-02 | Each agent returns a status, a score from 1 to 5, key findings, risks, a confidence level and sources. | [WF 6] |
| BR-AGR-03 | The overall score is the mean of the scores of the agents that finished, to 1 dp. If 2 or more agents failed, there is no overall score and the board shows "Incomplete review". | [WF 6 shows 4.3/5; rule A] |
| BR-AGR-04 | AI recommendation on the board: **Proceed to Evaluation** if the overall score ≥ 3.5 and there is no High risk finding; **Refine before evaluation** if 2.5–3.4 or a High risk finding exists; **Do not proceed** if < 2.5. The recommendation is advisory only. | [WF 6; thresholds A] |
| BR-AGR-05 | A review records the agent versions it used. Rerunning creates a new review, and the latest completed review is the current one. | [A] |
| BR-AGR-06 | Agent scores are never added into the human evaluators' weighted score. They are shown alongside it. | [A] |

### 9.6 Evaluation (BR-EVL)

**Default criteria set** [WF 8]:

| Criterion | Weight |
|---|---|
| Strategic Fit | 20% |
| Business Impact | 25% |
| Financial Viability | 20% |
| Technical Feasibility | 15% |
| Operational Feasibility | 10% |
| Risk & Dependencies | 10% |
| **Total** | **100%** |

| ID | Rule | Source |
|---|---|---|
| BR-EVL-01 | Criteria weights must be whole percentages, each from 5 to 50, and must total exactly 100%. | [WF 8 total; bounds A] |
| BR-EVL-02 | Each criterion is scored with an integer from 1 to 5. Every criterion must be scored before submitting. | [WF 8] |
| BR-EVL-03 | Evaluator weighted score = Σ(score × weight) ÷ 100, to 2 dp. Net score = mean of submitted weighted scores, to 1 dp. | [WF 8, 9; formula A] |
| BR-EVL-04 | An idea moves to For Decision when at least the minimum number of evaluations are submitted (default 2, or all assigned if fewer than 2 are assigned), or when the Moderator closes evaluation with at least 1 evaluation. | [A] |
| BR-EVL-05 | A submitted evaluation is locked. The Moderator can reopen it once, with a reason, before the decision. | [A] |
| BR-EVL-06 | Evaluators cannot evaluate ideas they authored or contribute to, or ideas whose Ideator reports to them [A]. The system blocks these assignments automatically, and the evaluator also declares no conflict on submit. | [A] |
| BR-EVL-07 | Evaluators see the other evaluators' scores only after submitting their own. | [A] |

### 9.7 Decisions and demand (BR-DMD)

| ID | Rule | Source |
|---|---|---|
| BR-DMD-01 | Only a Business Decision Maker can decide. The outcomes are Accept, Reject, Park and Request More Info. | [WF 9, V] |
| BR-DMD-02 | The AI recommendation on the decision board is derived as in §5.3. It is advisory and is recorded with the decision. | [WF 9; thresholds A] |
| BR-DMD-03 | Accepting an idea whose AI recommendation is not "Accept" requires a justification. Rejecting an idea whose AI recommendation is "Accept" also requires a justification. | [A] |
| BR-DMD-04 | Reject, Park and Request More Info each require a reason. Park also requires a review date. | [A] |
| BR-DMD-05 | Each Accepted idea gets exactly one Demand record. The record is created as **New** when the idea is accepted. The decision is not complete until the business owner and expected value are confirmed. | [V; A] |
| BR-DMD-06 | Decisions are append-only. Changing a decision means recording a new decision with a reason. An idea with a demand record in progress cannot be un-accepted. Its demand must be cancelled first. | [A] |
| BR-DMD-07 | An unanswered Request More Info past its due date sends a reminder. After a further 7 days it becomes Parked automatically, and the Decision Maker is notified. | [A] |

### 9.8 Value and portfolio (BR-VAL)

| ID | Rule | Source |
|---|---|---|
| BR-VAL-01 | Potential value = the sum of the ideas' potential value for Accepted, InImplementation and Implemented ideas. A demand's confirmed expected value replaces the idea's estimate. | [WF 1, 10; A] |
| BR-VAL-02 | Realised value = the sum of validated value entries. Entries not yet validated show separately as "Reported (not validated)". | [WF 1, 10; A] |
| BR-VAL-03 | Value is entered and shown in INR. Totals are shown in crore to 1 dp (₹ 12.4 Cr). | [WF 1, 10] |
| BR-VAL-04 | Portfolio quadrants are split at feasibility = 3 and impact = 3: Quick wins (high feasibility, high impact), Strategic investments (low feasibility, high impact), Fill-ins (high feasibility, low impact), Reconsider (low, low). | [WF 10 "quick wins", "strategic investments"; split A] |

### 9.9 AI (BR-AI)

| ID | Rule | Source |
|---|---|---|
| BR-AI-01 | **Human in the loop.** AI never changes a status, submits, votes, scores or decides. Every AI output that changes data is a proposal that a user must apply. | [A, NFR] |
| BR-AI-02 | **Grounding.** AI features use only data the requesting user may see, from enabled knowledge sources and the records in Original Idea Hub. | [A] |
| BR-AI-03 | **Traceability.** Every AI output is stored as an AIArtifact with its sources, model or agent version, the requesting user and a timestamp. Content created from an applied AI result is labelled "AI-assisted". | [A] |
| BR-AI-04 | **Labelling.** All AI-generated content is visibly marked with the AI accent and the sparkle icon. | [WF throughout] |
| BR-AI-05 | **Feedback.** Every AI output offers thumbs up or down and an optional comment. | [A] |

### 9.10 Security (BR-SEC)

| ID | Rule | Source |
|---|---|---|
| BR-SEC-01 | The server checks every permission. The UI hides actions the user cannot take, but hiding is not the control. | [A] |
| BR-SEC-02 | Invite-only IdeaHubs and their ideas are visible only to members, Moderators, assigned Evaluators, Decision Makers and Admins. | [A] |

---

## 10. AI functionality

### 10.1 AI capability catalogue

| ID | Capability | Where | Input | Output | User control |
|---|---|---|---|---|---|
| AI-01 | Campaign drafting (Generate with AI) | S-04 | Short prompt or opportunity | Title, objective, description, goals | Apply or edit each field |
| AI-02 | Campaign suggestions | S-04 | Draft IdeaHub | Refined objective, suggested goals, success metrics, related past campaigns, overlap check | Select, then Apply Suggestions |
| AI-03 | Conversational idea capture | S-07 | Chat turns | Follow-up questions, quick-reply chips, structured idea fields | User confirms fields |
| AI-04 | Duplicate and similar idea detection | S-07, S-10 | Idea text | Ranked similar ideas with similarity score | Confirm different, link or merge (Moderator) |
| AI-05 | Improve My Idea | S-08 | Idea | Suggested rewrites per field | Apply all, apply selected, dismiss |
| AI-06 | Research Similar Ideas | S-08 | Idea | Related ideas, knowledge items, best practices with links | Add as reference |
| AI-07 | Generate Alternatives | S-08 | Idea | 2–4 alternative solution options with pros and cons | Adopt one as an alternative section |
| AI-08 | Challenge Assumptions | S-08 | Idea | Assumptions list with challenge questions and evidence | Add to the idea's assumptions |
| AI-09 | Estimate Business Impact | S-08 | Idea, comparable initiatives | KPIs, savings range (₹), benefit type, confidence, method | Apply as the value estimate |
| AI-10 | Executive Summary | S-08, S-14 | Idea, evaluations | One-page pitch | Save as the summary, export to PDF |
| AI-11 | Vote summary | S-09 | Idea | One-line summary and impact indicators | Read-only |
| AI-12 | Clustering | S-10 | Submitted ideas in an IdeaHub | Clusters with labels, duplicate pairs | Read-only, merge (Moderator) |
| AI-13 | Multi-agent review | S-11 | Idea, knowledge | Per-agent findings and scores, synthesis, recommendation | Rerun; advisory |
| AI-14 | AI Evaluation Brief | S-12 | Idea, agent review | Brief per criterion, comparable ideas, risks | Read-only |
| AI-15 | Decision recommendation | S-13 | Net score, risk findings | Accept, Consider or Not recommended, with rationale | Advisory; justification rule BR-DMD-03 |
| AI-16 | Portfolio Advisor | S-16 | Portfolio | Quick wins, strategic investments, overlaps, theme gaps | View recommendations |
| AI-17 | Workspace insights | S-01 | Pipeline data | At least 3 insights with links | Open records |
| AI-18 | Knowledge recommendations | S-17 | User context | Recommended items | Open |
| AI-19 | Copilot Q&A and actions | S-19 | Question, page context | Answer with citations, proposed actions | Confirm action |
| AI-20 | Challenge recommendation | S-19, S-02 | Ideas, knowledge, opportunities | Suggested new IdeaHub challenges | Create opportunity or IdeaHub draft |

### 10.2 Specialist agents (default configuration)

| Agent | Assesses | Typical findings | Informs criterion |
|---|---|---|---|
| Strategy | Alignment with business strategy and IdeaHub goals | "High strategic alignment with cost optimization goal" | Strategic Fit |
| Finance | Cost, savings, ROI and payback | "Potential savings of ₹8–12 Cr per annum" | Business Impact, Financial Viability |
| Technology | Technical feasibility and fit with existing systems | "Technically feasible with existing systems" | Technical Feasibility |
| Operations | Process change, capacity and roll-out effort | Process and capacity impacts | Operational Feasibility |
| Risk | Implementation, compliance, security and dependency risk | "Moderate implementation risk" | Risk & Dependencies |
| Customer | Customer and employee experience impact | Experience impacts | Business Impact |

### 10.3 Behaviour requirements

- **AI-NFR-01 Response time.** Streaming responses must show their first tokens within 3 s. A complete enrichment result must arrive within 20 s, and a full six-agent review within 90 s, with agents running in parallel and showing progress per agent.
- **AI-NFR-02 Citations.** Answers that make factual claims about enterprise data must cite at least one source record, or else say "No supporting source found".
- **AI-NFR-03 Uncertainty.** Value estimates must come as ranges with a confidence level and the method used.
- **AI-NFR-04 Safety.** Prompts and outputs pass the guardrails set in Agent Administration: PII redaction, blocked topics, and refusing to reveal records the user may not see.
- **AI-NFR-05 Prompt injection.** Text inside ideas, attachments and knowledge items is treated as data, never as instructions to the AI.
- **AI-NFR-06 Determinism for audit.** The model or agent version and the inputs (or input references) are stored with each output.
- **AI-NFR-07 Degradation.** When AI is unavailable, every workflow must still work by hand. Users can fill fields themselves, and evaluators can score without the brief.

### 10.4 Release 1 implementation note

Release 1 is a front-end prototype on the QA Tracker stack: React, Vite, Tailwind, Zustand and mock data. Every AI capability goes through one AI service interface backed by a **deterministic mock**. The mock waits a realistic delay, then returns outputs built from seed data and simple rules (keywords, similarity on tags and theme, and scoring formulas). A real model provider can be added later behind the same interface through a server-side proxy. API keys must never ship to the browser.

---

## 11. Error scenarios

| ID | Scenario | Expected behaviour |
|---|---|---|
| ERR-01 | A required field is missing or invalid on any form | An inline message under the field and a summary at the top, focus moves to the first error, and the data stays as entered |
| ERR-02 | Criteria weights don't total 100% | Publishing is blocked, the running total shows in red ("Total 95% – must be 100%"), and the Review step lists the issue |
| ERR-03 | Schedule windows are out of order | The offending date is flagged and the message names both dates |
| ERR-04 | Submitting outside the submission window | Submission is blocked: "Submissions for <IdeaHub> closed on <date>". The idea stays a Draft, and the user is offered other Live IdeaHubs |
| ERR-05 | Voting after the window closed, or with no vote budget left | The Vote control is disabled with the reason. A vote sent after closing is rejected with the same message |
| ERR-06 | Voting on one's own idea | The Vote control is not shown. If the request arrives anyway, it is rejected with "You can't vote on ideas you author or contribute to" |
| ERR-07 | An evaluator assignment conflicts with BR-EVL-06 | The assignment is blocked and the conflict is named |
| ERR-08 | Submitting an evaluation with unscored criteria or a missing mandatory comment | Submission is blocked and the missing items are highlighted |
| ERR-09 | Two users edit the same idea at the same time | The second save gets "This idea changed since you opened it", with a choice to review the differences or overwrite (only users with Edit permission) |
| ERR-10 | A decision is made on an idea that is no longer For Decision (e.g. already decided by another Decision Maker) | Rejected with "Already decided by <name> on <date>". The view refreshes |
| ERR-11 | An attachment is too large, of a blocked type, or failed the malware scan | Rejected with the limit or the reason. The other files in the same upload continue |
| ERR-12 | An AI request times out or fails | The step shows "AI is unavailable right now", with Retry and "Continue without AI". Partial results are not applied |
| ERR-13 | One or more agents fail during a multi-agent review | Failed agents show Failed with Retry. With 2 or more failures, the overall score shows "Incomplete review" (BR-AGR-03) |
| ERR-14 | The AI returns no grounded sources | The output is labelled "No supporting source found", and value estimates are withheld |
| ERR-15 | The AI output is blocked by a guardrail | A neutral message is shown ("This request can't be answered"), and the event is logged for the Admin |
| ERR-16 | A user opens a record they may not see (deep link) | The no-permission state is shown, and the record's existence is not confirmed for Invite-only items |
| ERR-17 | Session expired | The user is sent to sign in and returned to the same page. Unsaved form data is kept locally |
| ERR-18 | Network offline | An offline banner is shown, saving is disabled, and drafts are kept locally until the connection returns |
| ERR-19 | The export or the external demand push fails | A toast shows the reason with Retry. For a failed push, the demand record stays with the status "Not synced" |
| ERR-20 | Converting an opportunity that is already converted | Blocked, with a link to the existing IdeaHub |
| ERR-21 | Deleting a non-Draft IdeaHub, or a criterion after evaluation started | Blocked, with the rule explained (BR-HUB-08, BR-HUB-05) |
| ERR-22 | Publishing an agent with invalid output fields or no knowledge source | Publishing is blocked, the editor lists the issues, and the draft is kept |
| ERR-23 | Prototype local storage is full | A message explains the issue, with an option to export and then reset demo data |

---

## 12. Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-PERF-01 | Performance | First load (cached shell) ≤ 2.5 s on a typical corporate laptop and network. Page navigation ≤ 1 s. |
| NFR-PERF-02 | Performance | Lists stay responsive with 10,000 ideas: server paging, page size 25/50/100. |
| NFR-PERF-03 | Performance | Dashboard and portfolio charts render in ≤ 1.5 s for 5,000 ideas. |
| NFR-SCAL-01 | Scalability | Production supports 20,000 users, 2,000 concurrent, and 200 concurrent AI requests [A]. |
| NFR-AVL-01 | Availability | 99.5% monthly in business hours. AI features can degrade without blocking workflows (AI-NFR-07). |
| NFR-SEC-01 | Security | Sign-in through the enterprise SSO (SAML 2.0 or OIDC). No local passwords in production. |
| NFR-SEC-02 | Security | Role-based and record-level access control, enforced on the server (BR-SEC-01). |
| NFR-SEC-03 | Security | TLS 1.2+ in transit and AES-256 at rest. Secrets live in a vault, never in code, logs or the browser. |
| NFR-SEC-04 | Security | Files are virus-scanned. Allowed types: PDF, DOCX, XLSX, PPTX, PNG, JPG, CSV. Up to 25 MB per file and 10 files per idea [A]. |
| NFR-SEC-05 | Security | The audit log is append-only, kept for 7 years [A], and searchable by Admins. |
| NFR-SEC-06 | Security | Inputs are validated at the API boundary and output is encoded. Rich text is sanitised. |
| NFR-SEC-07 | Security | Release 1 prototype: there is no real authentication. A persona switcher stands in for it, the header shows "Prototype · mock data", and no real personal or confidential data may be loaded. |
| NFR-PRV-01 | Privacy | Personal data is limited to directory attributes. PII is redacted before text is sent to an external AI provider. AI provider terms must exclude training on customer data. |
| NFR-ACC-01 | Accessibility | WCAG 2.2 AA: keyboard operable, visible focus, 4.5:1 contrast, labelled controls, accessible names on charts plus a data-table alternative, and live regions for AI streaming. |
| NFR-UX-01 | Usability | A new Ideator can submit an idea through the builder in ≤ 10 minutes without training. |
| NFR-UX-02 | Usability | Responsive from 360px to 1920px. Voting, comments and approvals work fully on mobile. |
| NFR-I18N-01 | Localisation | English (India) in release 1. Dates in DD MMM YYYY. Currency in INR, with crore and lakh formatting. All text is externalised so more languages can be added. |
| NFR-BRW-01 | Compatibility | Current Microsoft Edge, Google Chrome and Safari (the last 2 major versions). |
| NFR-OBS-01 | Observability | Structured logs, error tracking, and AI metrics (latency, failures, feedback), with no prompt contents kept in logs beyond the retention policy. |
| NFR-MNT-01 | Maintainability | Reuse the QA Tracker stack and conventions: React + TypeScript + Vite + Tailwind 4 + Zustand + Recharts, `features/<area>/<Name>Page.tsx`, pure business rules in `engine/`, oxlint clean, and `tsc -b` clean. |
| NFR-TST-01 | Testability | Scoring, readiness, status transitions and permission rules are pure functions with automated tests. |
| NFR-DAT-01 | Data | Release 1 persists to browser storage under its own keys (`innovation-hub-*`), separate from the QA Tracker keys, with a "Reset demo data" action. |

---

## 13. Acceptance criteria

Each criterion is written as Given / When / Then and traces to its requirements.

### 13.1 Innovation Workspace

- **AC-WSP-01** (FR-WSP-02, 03). **Given** seed data with 426 submitted ideas, **when** a Decision Maker opens the workspace, **then** the Ideas Submitted tile shows 426 and the pipeline column counts match the status mapping in §4.3.
- **AC-WSP-02** (FR-WSP-02). **Given** the workspace, **when** the user selects the "Under Evaluation" tile, **then** an idea list opens, filtered to the statuses counted in that tile, and the list count equals the tile number.
- **AC-WSP-03** (FR-WSP-06). **Given** an Ideator, **when** they open the workspace, **then** they see only their personal view and no enterprise-wide value figures.

### 13.2 IdeaHubs

- **AC-HUB-01** (FR-HUB-02, BR-HUB-02). **Given** a Moderator in the Campaign Designer, **when** they move through the steps, **then** the stepper shows Information, Schedule, Community, Evaluators and Review in that order, and the draft is saved after each step.
- **AC-HUB-02** (FR-HUB-04). **Given** a filled title and objective, **when** the Moderator selects Generate with AI, **then** the description and goals are proposed, marked as AI, and nothing is overwritten until the Moderator applies them.
- **AC-HUB-03** (BR-EVL-01, ERR-02). **Given** criteria weights that total 95%, **when** the Moderator tries to publish, **then** publishing is blocked and the message "Total 95% – must be 100%" is shown.
- **AC-HUB-04** (BR-HUB-03). **Given** all blocking readiness items pass, **when** the Moderator publishes with a start date of today, **then** the status becomes Live, the IdeaHub shows on Discover, and invitees get a notification.
- **AC-HUB-05** (BR-HUB-07). **Given** a Live IdeaHub whose submission ends in 5 days, **when** anyone views Discover, **then** its card shows the Closing Soon badge.
- **AC-HUB-06** (BR-HUB-01). **Given** an Ideator without the Moderator role, **when** they open `/ideahubs/new` directly, **then** the no-permission state is shown.

### 13.3 Ideas and collaboration

- **AC-IDE-01** (FR-IDE-03, 04). **Given** the Idea Builder, **when** the Ideator answers "I want to reduce logistics costs in our supply chain", **then** the AI asks about key challenges, offers quick-reply chips, and fills the problem field in the live summary.
- **AC-IDE-02** (BR-IDE-03). **Given** an idea with no proposed solution, **when** the Ideator selects Submit, **then** submission is blocked and the missing field is named.
- **AC-IDE-03** (BR-IDE-05). **Given** an existing idea "AI-enabled Logistics Control Tower", **when** a new idea with very similar text is submitted, **then** the similar idea is listed and the Ideator must choose "This is different" or "Link as related" before submitting.
- **AC-IDE-04** (BR-IDE-01, ERR-04). **Given** an IdeaHub whose submission window has ended, **when** an Ideator tries to submit to it, **then** submission is blocked with the closing date shown.
- **AC-COL-01** (FR-COL-02, BR-AI-01). **Given** an idea in the Collaboration Studio, **when** the Ideator runs Improve My Idea, **then** the suggested changes are shown with sources, and the idea's fields are unchanged until the Ideator applies them.
- **AC-COL-02** (BR-IDE-08). **Given** the Ideator applies an AI suggestion, **then** a new version labelled "AI-assisted" appears in Version History, and the earlier version can be restored as a new version.
- **AC-COL-03** (BR-COL-01). **Given** a Contributor with Comment permission, **when** they open the idea, **then** they can comment but the idea fields are read-only.

### 13.4 Voting and shortlisting

- **AC-VOT-01** (BR-VOT-01, 02). **Given** a voter with a budget of 10 who has cast 10 votes, **when** they try to vote on another idea, **then** the Vote control is disabled with "No votes left – withdraw a vote to vote again".
- **AC-VOT-02** (BR-VOT-03). **Given** an Ideator viewing their own idea in Voting, **then** no Vote control is shown.
- **AC-VOT-03** (BR-VOT-05). **Given** an open voting window, **when** a Voter views All Ideas, **then** vote counts are hidden. A Moderator viewing the same IdeaHub sees them.
- **AC-VOT-04** (BR-VOT-06). **Given** 20 submitted ideas, of which 6 are shortlisted, **when** the Moderator selects Close shortlist with a reason, **then** the other 14 become Not Shortlisted and each of their Ideators is notified with the reason.

### 13.5 Multi-agent review and evaluation

- **AC-AGR-01** (FR-EVL-05, BR-AGR-01, 02). **Given** a shortlisted idea, **when** the review runs, **then** six agent cards appear and each moves from Queued to In Review to Done, showing a score from 1 to 5 and at least one key finding with a source.
- **AC-AGR-02** (BR-AGR-03). **Given** agent scores of 4, 5, 4, 4, 4 and 5, **then** the overall score shows 4.3 / 5.
- **AC-AGR-03** (BR-AGR-04). **Given** an overall score of 4.3 and no High risk finding, **then** the recommendation reads "Proceed to Evaluation".
- **AC-AGR-04** (BR-AGR-03, ERR-13). **Given** that 2 agents fail, **then** the board shows "Incomplete review", with Retry on each failed agent.
- **AC-EVL-01** (BR-EVL-03). **Given** the default criteria and scores of 4, 5, 3, 4, 4 and 4, **then** the live weighted score shows 4.05 (0.80 + 1.25 + 0.60 + 0.60 + 0.40 + 0.40).
- **AC-EVL-02** (BR-EVL-02, ERR-08). **Given** one criterion is unscored, **when** the Evaluator selects Submit Evaluation, **then** submission is blocked and the criterion is highlighted.
- **AC-EVL-03** (BR-EVL-04). **Given** 3 assigned evaluators and a minimum of 2, **when** the second evaluation is submitted, **then** the idea moves to For Decision and shows the net score (the mean of the 2 weighted scores, to 1 dp).
- **AC-EVL-04** (BR-EVL-06). **Given** a user who contributes to an idea, **when** a Moderator tries to assign them as its evaluator, **then** the assignment is blocked with the conflict named.
- **AC-EVL-05** (BR-AGR-06). **Given** a completed agent review, **then** the net score is the same whether or not agent scores exist.

### 13.6 Decisions and demand

- **AC-DMD-01** (FR-DMD-01, 02). **Given** ideas in For Decision, **when** a Decision Maker opens Ideas for Demand, **then** each row shows the net score, the AI recommendation and a decision control, and the tab counts are correct.
- **AC-DMD-02** (§5.3). **Given** net scores of 4.5, 4.2 and 3.8 with no High risk finding, **then** the AI recommendations show Accept, Accept and Consider.
- **AC-DMD-03** (BR-DMD-03). **Given** an idea with the AI recommendation "Consider", **when** the Decision Maker selects Accept, **then** a justification is required before confirming.
- **AC-DMD-04** (FR-DMD-05, BR-DMD-05). **Given** the Decision Maker accepts an idea, **then** a Demand record `DEM-nnnn` is created with status New, prefilled from the idea, and the idea's status is Accepted.
- **AC-DMD-05** (BR-DMD-04). **Given** the Decision Maker selects Park, **then** a reason and a review date are required, and the idea appears in the Parked tab.
- **AC-DMD-06** (ERR-10). **Given** two Decision Makers have the same idea open, **when** the second one submits a decision after the first, **then** it is rejected with "Already decided by <name>".
- **AC-DMD-07** (BR-DMD-07). **Given** a Request More Info with no reply 7 days after its due date, **then** the idea becomes Parked and the Decision Maker is notified.

### 13.7 Portfolio and value

- **AC-PRT-01** (BR-VAL-01, 02). **Given** validated value entries totalling ₹4.8 Cr and unvalidated entries of ₹0.6 Cr, **then** Realized Value shows ₹4.8 Cr, and "Reported (not validated) ₹0.6 Cr" is shown separately.
- **AC-PRT-02** (FR-PRT-02, BR-VAL-04). **Given** an idea with feasibility 4 and impact 4, **then** its bubble sits in the Quick wins quadrant, and selecting it opens the idea.
- **AC-PRT-03** (FR-PRT-03). **Given** the portfolio, **then** the donut's segment totals equal Total Ideas, using the status mapping in §4.3.
- **AC-PRT-04** (FR-PRT-04). **When** the user selects View Recommendations, **then** at least one quick win and one strategic investment are listed, each with a rationale and a link.

### 13.8 Knowledge Hub and Copilot

- **AC-KNW-01** (FR-KNW-02). **Given** the Knowledge Hub, **then** six category tiles are shown with counts that match the items in each category.
- **AC-KNW-02** (FR-KNW-01). **When** the user searches "supply chain", **then** the results include matching knowledge items and ideas the user may see, and nothing from Invite-only IdeaHubs they don't belong to.
- **AC-CPL-01** (FR-CPL-02, 03). **Given** the Copilot is open, **when** the user selects "Summarize top 5 ideas for approval", **then** the answer lists 5 ideas from For Decision, ranked by net score, each with a link.
- **AC-CPL-02** (FR-CPL-05, BR-AI-01). **When** the Copilot proposes "Create opportunity from this", **then** nothing is created until the user confirms.
- **AC-CPL-03** (BR-AI-02). **Given** a Voter, **when** they ask about an Invite-only IdeaHub they don't belong to, **then** the Copilot does not reveal its content.

### 13.9 Agent Administration

- **AC-AGT-01** (FR-AGT-03). **Given** an edited draft of the Finance agent, **when** the Admin runs the test console on an idea, **then** the output is shown, and that idea's stored reviews are unchanged.
- **AC-AGT-02** (FR-AGT-04, BR-AGR-05). **Given** the Admin publishes Finance agent v3, **then** reviews already completed still show v2, and new reviews use v3.
- **AC-AGT-03** (FR-AGT-01). **Given** a disabled Customer agent, **when** a review runs, **then** only five agent cards run and the overall score uses five agents.
- **AC-AGT-04**. **Given** a user without the Admin role, **then** Agent Administration is not in the sidebar, and `/admin/agents` shows the no-permission state.

### 13.10 Cross-cutting

- **AC-X-01** (FR-X-03). **Given** any decision, score submission or applied AI suggestion, **then** an audit event records the actor, the time, the before and after values, and the AI-assisted flag.
- **AC-X-02** (AI-NFR-07, ERR-12). **Given** the AI service is unavailable, **then** an Ideator can still create and submit an idea through Idea Details, and an Evaluator can still submit scores.
- **AC-X-03** (NFR-ACC-01). **Given** keyboard-only use, **then** every primary action in S-01 to S-22 can be reached and used, and every chart offers a data-table view.
- **AC-X-04** (NFR-DAT-01). **Given** the prototype runs in the same browser as the QA Tracker, **when** the user resets Original Idea Hub demo data, **then** the QA Tracker data is untouched.

---

## 14. Assumptions and open questions

The user stories spreadsheet could not be read, so every **[A]** rule above is an assumption. Before implementation, please confirm or correct these, in priority order:

| # | Question | Current assumption | Affects |
|---|---|---|---|
| Q1 | Do the existing user stories define other lifecycle statuses, roles or rules? | This spec covers the vision and wireframes only | Whole spec |
| Q2 | How does voting work: a rating, a simple up-vote, or a budget? | Rating from 1 to 5, budget of 10 per IdeaHub, counts hidden until close | BR-VOT-01–05 |
| Q3 | How many evaluations are needed before decision? | 2, or all assigned if fewer | BR-EVL-04 |
| Q4 | What are the score thresholds for the AI recommendations? | Board: ≥ 3.5 Proceed. Decision: ≥ 4.0 Accept, 3.0–3.9 Consider | BR-AGR-04, §5.3 |
| Q5 | Who validates realised value: the Decision Maker or Finance? Does realised value count before validation? | The Decision Maker or a Finance validator; counted only after validation | BR-VAL-02 |
| Q6 | Is "demand" an external system (e.g. ServiceNow SPM, Planview or Jira Align) to integrate with? | Internal demand record plus export; push adapter later | FR-DMD-06 |
| Q7 | Can Moderators vote in their own IdeaHubs? | No | BR-VOT-03 |
| Q8 | Who curates the Knowledge Hub? | Admins and Moderators | FR-KNW-05 |
| Q9 | Should Agent Administration include adding brand-new agents, or only tuning the six? | Both | FR-AGT-02 |
| Q10 | Is the product name "Original Idea Hub" final, with "IdeaHub" as the campaign term? | Yes | Naming |
| Q11 | Which AI provider and hosting are planned for production? | Undecided. Release 1 uses a mock | §10.4 |

---

## 15. Traceability to wireframes

| Wireframe | Screen(s) | Requirements |
|---|---|---|
| 1 Innovation Workspace | S-01 | FR-WSP-01–07, AC-WSP-01–03 |
| 2 IdeaHub Creation (AI Campaign Designer) | S-04 | FR-HUB-02–08, BR-HUB-02–04, AC-HUB-01–04 |
| 3 Discover Opportunities | S-02 | FR-DSC-01–06, BR-HUB-07, AC-HUB-05 |
| 4 Conversational AI Idea Builder | S-07 | FR-IDE-02–06, AC-IDE-01–03 |
| 5 Idea Enrichment & Collaboration Studio | S-08 | FR-COL-01–06, AI-05–10, AC-COL-01–03 |
| 6 AI Multi-Agent Review Board | S-11 | FR-EVL-05–06, BR-AGR-01–06, AC-AGR-01–04 |
| 7 Voting | S-09, S-10 | FR-VOT-01–07, BR-VOT-01–07, AC-VOT-01–04 |
| 8 Evaluation Studio | S-12 | FR-EVL-01–04, 07–08, BR-EVL-01–07, AC-EVL-01–05 |
| 9 Ideas for Demand | S-13, S-14, S-15 | FR-DMD-01–07, BR-DMD-01–07, AC-DMD-01–07 |
| 10 Innovation Portfolio | S-16 | FR-PRT-01–06, BR-VAL-01–04, AC-PRT-01–04 |
| 11 Global AI Copilot | S-19 | FR-CPL-01–06, AC-CPL-01–03 |
| 12 Innovation Knowledge Hub | S-17, S-18 | FR-KNW-01–06, AC-KNW-01–02 |
| End-to-end user flow | §1.2, §4.3, §6 | Lifecycle and status models |
| — (vision only) | S-20 Agent Administration | FR-AGT-01–08, AC-AGT-01–04 |
