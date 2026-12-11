import { chromium } from 'playwright-core'

const BASE = 'http://localhost:5181/'
const failures = []
const check = (ok, msg) => {
  if (!ok) failures.push(msg)
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`)
}
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
const asRole = (r) => page.evaluate((role) => localStorage.setItem('innovation-hub-session', JSON.stringify({ state: { role }, version: 2 })), r)
const main = () => page.textContent('main')
const settle = (ms = 250) => page.waitForTimeout(ms)
const go = async (hash) => {
  await page.goto(BASE + hash)
  await page.reload()
  await page.waitForSelector('main')
  await page.waitForFunction(() => (document.querySelector('main')?.textContent ?? '').length > 40)
  await settle(400)
}
const rowIds = () => page.$$eval('main tbody tr', (rows) => rows.map((r) => r.textContent.match(/IDEA-\d{4}/)?.[0]).filter(Boolean))
const status = (id) => page.evaluate(async (id) => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.id === id)?.status, id)
const dialog = '[role="dialog"]'
async function decide(id, kind, rationale, extra) {
  await go(`#/demand/${id}`)
  await page.click(`main button:has-text("${kind}")`)
  await page.waitForSelector(dialog)
  if (extra) await extra()
  await page.fill(`${dialog} textarea`, rationale)
  await page.click(`${dialog} footer button:last-child, ${dialog} button:has-text("Confirm"), ${dialog} button:has-text("Send request")`)
  await settle(300)
}

await page.goto(BASE)
await page.evaluate(() => localStorage.clear())

/* 1. Access control */
await asRole('Ideator')
await go('#/demand')
check(!(await page.$('main table')) && /isn't available|not available/i.test(await main()), 'Ideator cannot open Ideas for Demand')
await asRole('Evaluator')
await go('#/demand')
check(!(await page.$('main table')), 'Evaluator cannot open Ideas for Demand')

await asRole('Administrator')
await go('#/demand')
check((await main()).includes('View only'), 'Administrator sees the workspace as view only')
const adminFirst = (await rowIds())[0]
await go(`#/demand/${adminFirst}`)
check(!(await page.$('main button:has-text("Accept")')) && (await main()).includes('Only a Business Decision Maker can make business decisions'), 'Administrator has no decision buttons')
const forged = await page.evaluate(async (id) => {
  const m = await import('/src/store/decisionStore.ts')
  return m.useDecisionStore.getState().decide({ ideaId: id, kind: 'Accept', rationale: 'Trying to accept without the right role, directly.' })
}, adminFirst)
check(forged.ok === false && (await status(adminFirst)) === 'ForDecision', 'Store rejects a decision from an unauthorised role (not just the UI)')

/* 2. Workspace */
await asRole('DecisionMaker')
await go('#/demand')
check((await page.textContent('header')).includes('Arvind Menon'), 'Decision Maker persona is Arvind Menon')
const head = await page.textContent('main thead')
for (const c of ['Idea', 'Net score', 'AI recommendation', 'Potential impact', 'Feasibility', 'Risks', 'Evaluation status']) check(head.includes(c), `Column: ${c}`)
const ids = await rowIds()
check(ids.length >= 6, `For decision lists ${ids.length} evaluated ideas`)
const scores = await page.$$eval('main tbody tr td:nth-child(2)', (t) => t.map((x) => Number(x.textContent)))
check(scores.every((s, n) => n === 0 || s <= scores[n - 1]), 'Sorted by net score')
check(/₹[\d.]+–[\d.]+ Cr \/ yr/.test(await page.textContent('main tbody tr:first-child')), 'Potential financial impact shown')
await page.selectOption('main select[aria-label="AI recommendation"]', 'Accept')
await settle()
const accRows = await page.$$('main tbody tr')
check(accRows.length > 0 && (await Promise.all(accRows.map((r) => r.textContent()))).every((t) => t.includes('Accept')), 'Filter by AI recommendation')
await page.selectOption('main select[aria-label="AI recommendation"]', '')

/* 3. Accept requires a rationale */
const tower = 'IDEA-0342'
await go(`#/demand/${tower}`)
const pack = await main()
check(pack.includes('AI decision recommendation · advisory') && pack.includes('Simulated'), 'AI recommendation labelled advisory and simulated')
check(pack.includes('Net evaluation score') && pack.includes('Potential financial impact') && pack.includes('Feasibility') && pack.includes('Risks'), 'Decision pack shows score, value, feasibility and risks')
await page.click('main button:has-text("Accept")')
await page.waitForSelector(dialog)
await page.click(`${dialog} button:has-text("Confirm accept")`)
await settle()
check((await page.textContent(dialog)).includes('At least 30 characters'), 'Accept without a rationale is blocked')
await page.fill(`${dialog} textarea`, 'Short.')
await page.click(`${dialog} button:has-text("Confirm accept")`)
check((await status(tower)) === 'ForDecision', 'Too-short rationale is blocked')
await page.fill(`${dialog} textarea`, 'Strong case with a validated freight baseline; pilot on 12 lanes first.')
await page.click(`${dialog} button:has-text("Confirm accept")`)
await settle(300)
check((await status(tower)) === 'Accepted', 'Idea accepted')
const hist = await page.textContent('ol[aria-label="Decision history"]')
check(hist.includes('Accept') && hist.includes('Arvind Menon') && hist.includes('validated freight baseline') && /AI advised .*\((agreed|overridden)\)/.test(hist), 'Decision history records who, why and the AI advice')
check((await main()).includes('Eligible for demand creation'), 'Accepted idea is eligible for demand creation')
check(!(await page.$('main button:has-text("Reject")')), 'No further decisions on an accepted idea')

/* 4. Demand record */
await page.click('main header button:has-text("Create demand")')
await page.waitForSelector('main h1:has-text("Create demand")')
const form = await main()
check(form.includes('AI drafted this demand record (simulated)'), 'Demand draft labelled as simulated AI')
check((await page.inputValue('main input[maxlength="120"]')) === 'AI-enabled Logistics Control Tower', 'Demand title pre-filled from the idea')
check((await page.inputValue('main textarea')).length >= 80, 'Business case drafted')
check((await page.$$('main input[aria-label^="Benefit"]')).length >= 2, 'Expected benefits drafted')
const selects = await page.$$eval('main select', (s) => s.map((x) => x.value))
check(selects[0].length > 0, `Strategic objective: ${selects[0]}`)
check(selects[1].length > 0, `Sponsor: ${selects[1]}`)
check(['Critical', 'High', 'Medium', 'Low'].includes(selects[2]), `Priority: ${selects[2]}`)
check((await page.$$('main input[aria-label$=" start"]')).length === 3 && !!(await page.$('[aria-label="Implementation timeline"]')), 'Three-phase implementation timeline with a Gantt view')
await page.fill('main input[maxlength="120"]', 'Hi')
await page.fill('main input[aria-label="Phase 2 end"]', '2027-01-01')
await page.click('main button:has-text("Create demand")')
await settle()
const errs = await main()
check(errs.includes('Demand title must be 5–120 characters') && errs.includes('end date is before the start date'), 'Demand validation (title, timeline)')
await page.click('main button:has-text("Reset to AI draft")')
await page.selectOption('main select >> nth=2', 'Critical')
await page.fill('main input[maxlength="120"]', 'Logistics Control Tower: outbound pilot and roll-out')
await page.click('main button:has-text("Create demand")')
await page.waitForSelector('main h1:has-text("AI-enabled Logistics Control Tower")')
await settle()
const withDemand = await main()
const demandId = withDemand.match(/Demand (DMD-\d{4})/)?.[1]
check(Boolean(demandId) && withDemand.includes('Logistics Control Tower: outbound pilot and roll-out') && withDemand.includes('Critical') && withDemand.includes('Raised'), `Demand ${demandId} created with the edited title and priority`)
check(!(await page.$('main button:has-text("Create demand")')), 'Only one demand per idea')
await go(`#/demand/${tower}/new`)
check((await main()).includes('already exists'), 'Second demand blocked at the route')

/* 5. Portfolio */
await go('#/portfolio?tab=demands')
const pf = await page.textContent(`main tr:has-text("${tower}")`)
check(pf.includes(demandId) && pf.includes('Raised') && pf.includes('Critical'), 'Accepted idea and its demand appear in the Innovation Portfolio')
await page.click('main [role="radio"]:has-text("Ready for demand")')
check(!(await page.$(`main tr:has-text("${tower}")`)), 'No longer listed as ready for demand')

/* 6. Request information, Park, Reject, Merge */
const procurement = 'IDEA-0228' // by Nabajyoti
await decide(procurement, 'Request information', 'Please confirm the freight tender baseline with Finance and the supplier response rate.')
check((await status(procurement)) === 'MoreInfoRequested', 'Request information moves the idea to More info requested')
await go('#/demand')
const remaining = (await rowIds()).filter((x) => x !== procurement && x !== tower)
const [parkId, rejectId, mergeId] = remaining
await go(`#/demand/${parkId}`)
await page.click('main button:has-text("Park")')
await page.fill(`${dialog} input[type="date"]`, '2026-12-01')
await page.fill(`${dialog} textarea`, 'Not a priority this cycle; revisit when the budget is set.')
await page.click(`${dialog} button:has-text("Confirm park")`)
await settle()
check((await page.textContent(dialog)).includes('Set a future date') && (await status(parkId)) === 'ForDecision', 'Park needs a future review date')
await page.fill(`${dialog} input[type="date"]`, '2027-04-01')
await page.click(`${dialog} button:has-text("Confirm park")`)
await settle(300)
check((await status(parkId)) === 'Parked' && (await main()).includes('revisit 1 Apr 2027'), 'Idea parked with a review date')
check(!!(await page.$('main button:has-text("Accept")')), 'Parked ideas can be decided again')
await decide(rejectId, 'Reject', 'The value does not justify the delivery risk against other ideas.')
check((await status(rejectId)) === 'Rejected', 'Idea rejected')
await go(`#/demand/${mergeId}`)
await page.click('main button:has-text("Merge")')
await page.waitForSelector(`${dialog} input[name="merge-target"]`)
const targetLabel = await page.getAttribute(`${dialog} input[name="merge-target"]:checked`, 'aria-label')
const targetText = await page.textContent(`${dialog} label:has(input[name="merge-target"]:checked)`)
const target = targetText.match(/IDEA-\d{4}/)[0]
await page.fill(`${dialog} textarea`, 'Same scope as the target idea; one case is stronger than two.')
await page.click(`${dialog} button:has-text("Confirm merge")`)
await settle(300)
check((await status(mergeId)) === 'Merged' && (await main()).includes(`Merged into ${target}`), `Idea merged into ${target} (${targetLabel})`)
const t = await page.evaluate(async (id) => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.id === id), target)
const src = await page.evaluate(async (id) => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.id === id), mergeId)
check(t.mergedFrom?.includes(mergeId) && t.linkedIdeas.includes(mergeId) && (t.author === src.author || t.contributors.some((c) => c.name === src.author)), 'Surviving idea gets the link and the merged idea’s author')
check((t.activity ?? []).some((a) => a.text.includes(`merged ${mergeId}`)), 'Merge logged on the surviving idea')
await go(`#/demand/${target}`)
check((await page.textContent('ol[aria-label="Decision history"]')).includes('by merge'), 'Surviving idea’s history shows the merge')

/* 7. Audit trail and persistence */
await go('#/demand?tab=audit')
const audit = await main()
check(audit.includes(`${tower}`) && audit.includes(`Raised demand ${demandId}`) && audit.includes('Denied') && audit.includes('Received') && audit.includes('Arvind Menon · Decision Maker'), 'Audit trail: decisions, demand, merge and the denied attempt')
check(audit.includes('AI advised'), 'Audit entries record the AI advice')
await go(`#/demand/${tower}`)
check((await main()).includes(demandId), 'Decisions and demand persist after reload')

/* 8. The ideator sees the outcome on the same idea record */
await asRole('Ideator')
await go(`#/ideas/${procurement}`)
const ideaPage = await main()
check(ideaPage.includes('More information requested') && ideaPage.includes('freight tender baseline'), 'Ideator sees the information request and rationale')
check(!!(await page.$('main header button:has-text("Respond")')), 'Ideator can respond')
check(!(await page.$('main header button:has-text("Decision pack")')), 'Ideator has no decision pack link')
await page.click('[role="tab"]:has-text("Collaboration")')
await settle()
const act = await main()
check(act.includes('requested more information'), 'Decision logged in the idea activity')
if (!act.includes('requested more information')) console.log('   DEBUG', act.slice(act.indexOf('Activity history'), act.indexOf('Activity history') + 600))

/* Mobile */
await asRole('DecisionMaker')
await page.setViewportSize({ width: 390, height: 844 })
for (const h of ['#/demand', `#/demand/${tower}`, '#/portfolio']) {
  await go(h)
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(ov <= 0, `Mobile ${h}: no horizontal overflow (${ov}px)`)
}

console.log('\nRuntime errors:', errors.length ? errors : 'none')
console.log(failures.length ? `\nFAILED ${failures.length}:\n- ${failures.join('\n- ')}` : '\nALL PASSED')
await browser.close()
process.exit(failures.length || errors.length ? 1 : 0)
