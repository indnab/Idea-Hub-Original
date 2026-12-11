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
const settle = (ms = 300) => page.waitForTimeout(ms)
const go = async (hash) => {
  await page.goto(BASE + hash)
  await page.reload()
  await page.waitForSelector('main')
  await page.waitForFunction(() => (document.querySelector('main')?.textContent ?? '').length > 40)
  await settle(600)
}
const stat = (label) => page.$eval(`main button:has(span:text-is("${label}")) .text-2xl, main div.ih-card:has(span:text-is("${label}")) .text-2xl`, (e) => e.textContent.trim())
const cr = (n) => (n === 0 ? '₹0' : Math.abs(n) < 0.1 ? `₹${(n * 100).toFixed(1)} L` : `₹${n.toFixed(1)} Cr`)
/** Ground truth straight from the shared stores, as the dashboard should compute it. */
const truth = (fn = '') =>
  page.evaluate(async (fn) => {
    const ideas = (await import('/src/store/ideaStore.ts')).getAllIdeas().filter((i) => i.status !== 'Draft' && i.status !== 'Withdrawn' && (!fn || i.fn === fn))
    const ok = ['Accepted', 'InImplementation', 'Implemented']
    const approved = ideas.filter((i) => ok.includes(i.status))
    return {
      total: ideas.length,
      approved: approved.length,
      potential: approved.reduce((s, i) => s + (i.potentialCr ?? 0), 0),
      realized: approved.reduce((s, i) => s + (i.realizedCr ?? 0), 0),
      impl: ideas.filter((i) => i.status === 'InImplementation').length,
    }
  }, fn)

await page.goto(BASE)
await page.evaluate(() => localStorage.clear())

/* 1. Executive dashboard */
await asRole('DecisionMaker')
await go('#/portfolio')
let t = await truth()
check((await stat('Total ideas')) === t.total.toLocaleString('en-IN'), `Total ideas = ${t.total}`)
check((await stat('Approved ideas')) === String(t.approved), `Approved ideas = ${t.approved}`)
check((await stat('Potential value')) === cr(t.potential), `Potential value = ${cr(t.potential)}`)
check((await stat('Realised value')) === cr(t.realized), `Realised value = ${cr(t.realized)}`)
check((await stat('Under implementation')) === String(t.impl), `Under implementation = ${t.impl}`)
check((await stat('Portfolio conversion')) === `${((t.approved / t.total) * 100).toFixed(1)}%`, 'Conversion = approved ÷ submitted')
const titles = await page.$$eval('main h3', (h) => h.map((x) => x.textContent))
for (const c of ['Value vs feasibility', 'Portfolio by lifecycle stage', 'Portfolio by business function', 'Portfolio by strategic theme', 'Potential vs realised benefits']) check(titles.includes(c), `Chart: ${c}`)
await page.click('[aria-label="Portfolio by lifecycle stage view"] [role="radio"]:has-text("Table")')
const lifeSum = await page.$$eval('table:has(caption:text-is("Portfolio by lifecycle stage")) tbody tr td:nth-child(2)', (t) => t.reduce((s, x) => s + Number(x.textContent), 0))
check(lifeSum === t.total, `Lifecycle stages add up to the total (${lifeSum})`)

// Same numbers as the Innovation Workspace dashboard.
await go('#/')
const wsText = await main()
check(wsText.includes(cr(t.potential)) && wsText.includes(cr(t.realized)), 'Potential and realised value match the Innovation Workspace')

/* 2. Filters */
await go('#/portfolio')
await page.selectOption('main select[aria-label="Business function"]', 'logistics')
await settle(500)
const tl = await truth('logistics')
check((await stat('Total ideas')) === tl.total.toLocaleString('en-IN') && (await stat('Approved ideas')) === String(tl.approved), `Function filter: ${tl.total} ideas, ${tl.approved} approved`)
check(page.url().includes('fn=logistics') && (await main()).includes('Logistics'), 'Filter in the URL with a removable chip')
await page.click('main button:has-text("Clear all")')
await settle(400)
check((await stat('Total ideas')) === t.total.toLocaleString('en-IN'), 'Clear all restores the totals')
await page.selectOption('main select[aria-label="Lifecycle stage"]', 'implementation')
await page.click('[role="tab"]:has-text("Accepted ideas and demands")')
await settle(400)
const implRows = await page.$$eval('main tbody tr', (r) => r.map((x) => x.textContent))
check(implRows.length === t.impl && implRows.every((x) => x.includes('In implementation')), `Stage filter: ${implRows.length} ideas in implementation`)
await page.selectOption('main select[aria-label="Lifecycle stage"]', '')

/* 3. AI Portfolio Advisor */
await page.click('[role="tab"]:has-text("AI Portfolio Advisor")')
await settle(400)
const adv = await main()
check(adv.includes('AI Portfolio Advisor · advisory') && adv.includes('Simulated'), 'Advisor labelled advisory and simulated')
for (const s of ['Quick wins', 'Strategic investments', 'High-risk initiatives', 'Overlapping ideas', 'Resource constraints', 'Opportunities for scaling']) check(adv.includes(s), `Advisor section: ${s}`)
const findings = await page.$$('main #advisor-highRisk li, main #advisor-strategic li, main #advisor-overlap li, main #advisor-scaling li')
check(findings.length >= 8, `Advisor findings across sections (${findings.length})`)
const firstFinding = await page.$('main #advisor-highRisk li button')
const findingTitle = (await firstFinding.textContent()).trim()
await firstFinding.click()
await page.waitForSelector('[role="dialog"]')
check((await page.textContent('[role="dialog"]')).includes(findingTitle) && page.url().includes('idea=IDEA-'), 'Advisor finding drills into the idea')
await page.keyboard.press('Escape')
await settle()

/* 4. Benefits realisation */
await page.click('[role="tab"]:has-text("Benefits realisation")')
await settle(400)
const bhead = await page.textContent('main thead')
for (const c of ['Approved business case', 'Baseline', 'Target', 'Actual', 'Expected savings', 'Actual savings', 'Realisation']) check(bhead.includes(c), `Benefits column: ${c}`)
const firstStatus = await page.textContent('main tbody tr:first-child td:nth-child(9)')
check(/Behind|At risk/.test(firstStatus), 'Most urgent benefits listed first')
const rows = await page.$$eval('main tbody tr', (r) => r.map((x) => x.textContent))
const realised = rows.filter((x) => /\d+%(Achieved|On track|At risk|Behind)/.test(x)).length
check(realised === t.impl + (await page.evaluate(async () => (await import('/src/store/ideaStore.ts')).getAllIdeas().filter((i) => i.status === 'Implemented').length)), 'Every idea in delivery or delivered is tracked')

/* 5. Accepted idea → demand → delivery → actuals, all on the same records */
const tower = 'IDEA-0342'
const made = await page.evaluate(async (id) => {
  const ds = await import('/src/store/decisionStore.ts')
  const ideas = await import('/src/store/ideaStore.ts')
  const adv = await import('/src/services/ai/decisionAdvisor.ts')
  const hubs = (await import('/src/store/campaignStore.ts')).useCampaigns.getState().hubs
  const r = ds.useDecisionStore.getState().decide({ ideaId: id, kind: 'Accept', rationale: 'Accepted for the portfolio test with a pilot on twelve lanes.' })
  const idea = ideas.getAllIdeas().find((i) => i.id === id)
  const hub = hubs.find((h) => h.id === idea.hubId)
  const d = ds.useDecisionStore.getState().createDemand(adv.draftDemand(idea, hub, adv.adviseDecision({ idea, hub, all: ideas.getAllIdeas(), evaluationScores: [] })))
  return { ok: r.ok && d.ok, demand: d.value?.id, potential: idea.potentialCr }
}, tower)
check(made.ok, `Accepted ${tower} and raised ${made.demand}`)
await go(`#/portfolio?tab=demands&idea=${tower}`)
let drawer = await page.textContent('[role="dialog"]')
check(drawer.includes(made.demand) && drawer.includes('Raised') && drawer.includes('Benefits are tracked once delivery starts'), 'Drill-down shows the demand record; benefits wait for delivery')
check(!(await page.$('[role="dialog"] button:has-text("Record actuals")')), 'No benefit recording before delivery')
await page.click('[role="dialog"] button:has-text("Start delivery")')
await settle(400)
drawer = await page.textContent('[role="dialog"]')
check(drawer.includes('In delivery') && drawer.includes('In implementation'), 'Start delivery: demand In delivery, idea In implementation')
await page.click('[role="dialog"] button:has-text("Record actuals")')
await page.waitForSelector('[role="dialog"] >> text=Record actual benefits')
const modal = '[role="dialog"]:has-text("Record actual benefits")'
await page.fill(`${modal} input[type="number"] >> nth=1`, '1.1')
await page.click(`${modal} button:has-text("Record")`)
await settle()
check((await page.textContent(modal)).includes('At least 10 characters'), 'Evidence required to record benefits')
await page.fill(`${modal} input[type="number"] >> nth=0`, '72')
await page.fill(`${modal} textarea`, 'Finance-validated November freight ledger.')
check((await page.textContent(modal)).includes(`Benefit realisation will be ${Math.round((1.1 / made.potential) * 100)}%`), 'Realisation preview')
await page.click(`${modal} button:has-text("Record")`)
await settle(500)
drawer = await page.textContent('[role="dialog"]')
check(drawer.includes('Finance-validated November freight ledger') && drawer.includes(`${Math.round((1.1 / made.potential) * 100)}%`), 'Entry and realisation % shown on the drill-down')
const after = await truth()
check(Math.abs(after.realized - (t.realized + 1.1)) < 0.001, `Realised value updated from the same record (${cr(t.realized)} → ${cr(after.realized)})`)
await page.keyboard.press('Escape')
await go('#/portfolio')
check((await stat('Realised value')) === cr(after.realized) && (await stat('Under implementation')) === String(t.impl + 1), 'KPIs reflect the new delivery and actuals')
await go('#/portfolio?tab=benefits')
check((await page.textContent(`main tr:has-text("${tower}")`)).includes('Finance') === false && (await page.textContent(`main tr:has-text("${tower}")`)).includes('₹1.1 Cr'), 'Benefits table shows the recorded actual savings')
await go(`#/demand?tab=audit`)
check((await main()).includes('Realised value ₹0 → ₹1.1 Cr') && (await main()).includes(`${made.demand}: Raised → In delivery`), 'Delivery and benefit changes in the audit trail')
await go(`#/demand/${tower}`)
check((await main()).includes('In delivery'), 'Demand record shows In delivery')
await go(`#/portfolio?idea=${tower}`)
await page.click('[role="dialog"] button:has-text("Open demand record")')
await page.waitForURL(/#\/demand\/IDEA-0342/)
check(true, 'Drill-down opens the demand record')

/* 6. Access */
await asRole('Ideator')
await go('#/portfolio')
const own = await page.evaluate(async () => (await import('/src/store/ideaStore.ts')).getAllIdeas().filter((i) => i.status !== 'Draft' && i.status !== 'Withdrawn' && (i.author === 'Nabajyoti' || i.contributors.some((c) => c.name === 'Nabajyoti') || i.evaluators?.includes('Nabajyoti'))).length)
check((await stat('Total ideas')) === String(own) && (await main()).includes('Ideas you wrote'), `Ideator sees only their ${own} ideas`)
check(!(await page.$('main button:has-text("Ideas for Demand")')), 'Ideator has no link to Ideas for Demand')
const denied = await page.evaluate(async (id) => (await import('/src/store/benefitStore.ts')).useBenefitStore.getState().record({ ideaId: id, actualKpi: 1, actualSavingsCr: 9, note: 'Forged entry from the console.' }), tower)
check(denied.ok === false, 'Store rejects benefit recording from an unauthorised role')
await asRole('Voter')
await go('#/portfolio')
check(!(await page.$('main h3:text-is("Value vs feasibility")')), 'Voter cannot open the portfolio')

/* Mobile */
await asRole('DecisionMaker')
await page.setViewportSize({ width: 390, height: 844 })
for (const h of ['#/portfolio', '#/portfolio?tab=advisor', '#/portfolio?tab=benefits']) {
  await go(h)
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(ov <= 0, `Mobile ${h}: no horizontal overflow (${ov}px)`)
}

console.log('\nRuntime errors:', errors.length ? errors : 'none')
console.log(failures.length ? `\nFAILED ${failures.length}:\n- ${failures.join('\n- ')}` : '\nALL PASSED')
await browser.close()
process.exit(failures.length || errors.length ? 1 : 0)
