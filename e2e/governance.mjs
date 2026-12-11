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
  await settle(500)
}
const ev = (fn, arg) => page.evaluate(fn, arg)
const status = (id) => ev(async (id) => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.id === id)?.status, id)
async function saveConfig(reason) {
  if (reason !== undefined) await page.fill('main textarea', reason)
  await page.click('main button:has-text("Save configuration")')
  await settle(400)
}

await page.goto(BASE)
await page.evaluate(() => localStorage.clear())

/* 1. Access control for the module */
await asRole('Ideator')
await go('#/admin')
check(/isn't available/.test(await main()), 'Ideator cannot open AI governance')
await asRole('Moderator')
await go('#/admin?tab=agents')
check((await main()).includes('Read-only access'), 'Moderator sees governance read-only')
await go('#/admin/agents/copilot')
check(!(await page.$('main button:has-text("Save configuration")')) && (await page.$eval('main fieldset', (f) => f.disabled)), 'Moderator cannot edit agent configuration')
const forged = await ev(async () => {
  const s = await import('/src/store/agentStore.ts')
  return s.useAgentStore.getState().updateConfig('copilot', { ...s.configOf('copilot'), enabled: false }, 'Trying from the console as a moderator')
})
check(forged.ok === false && (await ev(async () => (await import('/src/store/agentStore.ts')).configOf('copilot').enabled)), 'Store refuses configuration changes from non-administrators')

/* 2. Agents and configuration */
await asRole('Administrator')
await go('#/admin?tab=agents')
const rows = await page.$$('main tr[data-agent]')
const head = await page.textContent('main thead')
check(rows.length === 18, `18 agents listed (${rows.length})`)
for (const c of ['Agent', 'Purpose', 'Status', 'Permissions', 'Tools', 'Human approval', 'Last 30 days']) check(head.includes(c), `Agents column: ${c}`)
const fin = await page.textContent('main tr[data-agent="review-finance"]')
check(fin.includes('Finance Agent') && fin.includes('Enabled') && /\d+ runs · \d+% success/.test(fin) && fin.includes('Advisory only'), 'Row shows status, runs, success rate and approval mode')
await go('#/admin/agents/decision-advisor')
const locked = await page.$$eval('[data-tool]', (b) => b.filter((x) => ['set_idea_status', 'record_decision', 'submit_evaluation', 'create_demand', 'record_benefits'].includes(x.dataset.tool)).map((x) => x.disabled))
check(locked.length === 5 && locked.every(Boolean), 'Consequential tools are locked on every agent')
check((await page.$$('main tr[data-run]')).length > 0, 'Agent page shows execution history')
const forgedTool = await ev(async () => {
  const s = await import('/src/store/agentStore.ts')
  return s.useAgentStore.getState().updateConfig('decision-advisor', { ...s.configOf('decision-advisor'), tools: [...s.configOf('decision-advisor').tools, 'record_decision'] }, 'Trying to give the advisor decision rights')
})
check(forgedTool.ok === false && /can’t be given to an agent/.test(forgedTool.reason), 'Store refuses consequential tools even from an Administrator')

// Disable the Decision Advisor (with validation)
await page.click('main [role="switch"]')
await saveConfig('')
check((await main()).includes('Give a reason for the change'), 'Configuration change needs a reason')
await saveConfig('Paused while the decision guidance is reviewed.')
const daOff = (await ev(() => JSON.parse(localStorage.getItem('innovation-hub-agents')).state.overrides['decision-advisor']?.enabled)) === false
check(daOff, 'Decision Advisor disabled')
if (!daOff) console.log('   DEBUG', (await main()).slice(0, 1500), await ev(() => localStorage.getItem('innovation-hub-agents')?.slice(0, 400)))
check((await page.textContent('[aria-label="Agent change history"]')).includes('Paused while the decision guidance is reviewed'), 'Change appears in the agent’s history')

await asRole('DecisionMaker')
await go('#/demand/IDEA-0342')
const packOff = await main()
check(packOff.includes('AI decision recommendation unavailable') && packOff.includes('disabled by an administrator') && !packOff.includes('AI pick'), 'Disabled advisor: decision pack shows no AI recommendation')
await go('#/demand')
check((await main()).includes('AI off') && !(await page.$('main select[aria-label="AI recommendation"]')), 'Disabled advisor: workspace hides AI recommendations')
await asRole('Administrator')
await go('#/admin/agents/decision-advisor')
await page.click('main [role="switch"]')
await saveConfig('Guidance reviewed; re-enabled.')

// Remove the Voter role from the Copilot
await go('#/admin/agents/copilot')
await page.click('main [aria-label="Allowed roles"] label:has-text("Voter")')
await saveConfig('Voters use the voting summaries instead.')
await asRole('Voter')
await go('#/voting')
await page.keyboard.press('Meta+j')
await page.waitForSelector('#copilot-input')
await page.fill('#copilot-input', 'Show the five highest-value ideas')
await page.keyboard.press('Enter')
await page.waitForSelector('[data-role="assistant"]')
check((await page.textContent('[data-role="assistant"]')).includes('not available to your role'), 'RBAC: Copilot refuses a role the administrator removed')
await page.keyboard.press('Escape')

/* 3. Confidence, sources and execution logs for live runs */
await asRole('DecisionMaker')
await go('#/copilot')
await page.fill('#copilot-input', 'Find ideas related to procurement cost reduction')
await page.keyboard.press('Enter')
await page.waitForSelector('main [data-role="assistant"] [data-confidence]')
const conf = Number(await page.getAttribute('main [data-role="assistant"] [data-confidence]', 'data-confidence'))
check(conf > 0 && conf <= 1, `Copilot answer shows a confidence indicator (${Math.round(conf * 100)}%)`)
await asRole('Administrator')
await go('#/admin?tab=logs&agent=copilot')
const firstRow = await page.textContent('main tr[data-run]')
check(firstRow.includes('live') && firstRow.includes('procurement cost reduction'), 'Live Copilot run appears in the execution log')
await page.click('main tr[data-run] >> nth=0')
const detail = await page.textContent('main tbody')
check(detail.includes('Sources (attribution)') && /IDEA-\d{4}|KN-\d{4}/.test(await page.textContent('main [aria-label="Sources"]')), 'Run detail lists linked sources')
const blockedVoter = await ev(async () => (await import('/src/store/agentStore.ts')).useAgentStore.getState().runs.some((r) => r.agent === 'copilot' && r.status === 'Blocked' && r.error?.code === 'DISABLED'))
check(blockedVoter, 'Refused Copilot request logged as Blocked')
await go('#/admin?tab=logs&status=Failed')
const fRows = await page.$$('main tr[data-run]')
await fRows[0].click()
const eh = await page.textContent('main [aria-label="Error handling"]')
check(fRows.length > 0 && eh.includes('Handling:') && !/approved|accepted automatically/i.test(eh), `Failed runs show error handling (${fRows.length} failed)`)
await go('#/admin?tab=logs&low=1')
check((await page.$$('main tr[data-run]')).length > 0 && (await page.textContent('main tr[data-run]')).length > 0, 'Filter: outputs below the confidence threshold')

/* 4. Human approval checkpoints */
await go('#/admin?tab=approvals')
const ap = await page.$('main li[data-approval]:has-text("Post an AI-labelled discussion prompt")')
const apIdea = (await ap.textContent()).match(/IDEA-\d{4}/)[0]
const quote = (await (await ap.$('blockquote')).textContent()).trim()
const before = await status(apIdea)
await (await ap.$('button:has-text("Approve")')).click()
await settle(400)
const comments = await ev(async (id) => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.id === id).comments ?? [], apIdea)
check(comments.some((c) => c.text === quote && c.author.includes('(AI)') && c.ai), `Approved AI comment posted on ${apIdea}, labelled AI`)
check((await status(apIdea)) === before, 'Approving a comment does not change the idea status')
const act = await ev(async (id) => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.id === id).activity.at(-1), apIdea)
check(act.actor === 'Nabajyoti' && act.text.includes('approved an AI comment'), 'Write attributed to the approving person')
const rej = await page.$('main li[data-approval]:has-text("Create action item")')
await (await rej.$('button:has-text("Reject")')).click()
await page.waitForSelector('[role="dialog"]')
check(await page.isDisabled('[role="dialog"] button:has-text("Reject")'), 'Rejection needs a reason')
await page.fill('[role="dialog"] textarea', 'The baseline is already validated by Finance.')
await page.click('[role="dialog"] button:has-text("Reject")')
await settle(300)
check((await page.textContent('main [aria-label="Decided approvals"]')).includes('The baseline is already validated by Finance'), 'Rejected request recorded with the reason')
const decisionAp = await page.$('main li[data-approval]:has-text("Recommend: Accept")')
check((await decisionAp.textContent()).includes('Waiting for Business Decision Maker') && !(await decisionAp.$('button:has-text("Accept as advice")')), 'Decision recommendations wait for the Decision Maker, not the Administrator')
const adminTry = await ev(async () => {
  const s = await import('/src/store/agentStore.ts')
  const a = s.allApprovals().find((x) => x.action === 'recommend_decision' && x.status === 'Pending')
  return s.useAgentStore.getState().decide(a.id, 'Approved', '')
})
check(adminTry.ok === false, 'Store refuses an approval from the wrong role')

await asRole('DecisionMaker')
await go('#/admin?tab=approvals')
const towerBefore = await status('IDEA-0342')
await (await (await page.$('main li[data-approval]:has-text("Recommend: Accept")')).$('button:has-text("Accept as advice")')).click()
await settle(300)
check((await status('IDEA-0342')) === towerBefore && towerBefore === 'ForDecision', 'Accepting AI decision advice does not decide: the idea stays For decision')
await go('#/demand/IDEA-0342')
check(!!(await page.$('main button:has-text("Accept")')), 'The Decision Maker still decides in Ideas for Demand')

/* 5. Guardrails: agents cannot take consequential actions */
await asRole('Administrator')
await go('#/admin?tab=policy')
const pol = await main()
check(['G1', 'G2', 'G3', 'G4', 'G5', 'G6'].every((g) => pol.includes(g)) && pol.includes('All consequential decisions stay with people'), 'Policy tab lists the guardrails')
const fd = await ev(async () => (await import('/src/store/ideaStore.ts')).getAllIdeas().find((i) => i.status === 'ForDecision').id)
for (const tool of ['set_idea_status', 'record_decision', 'submit_evaluation', 'create_demand', 'record_benefits']) {
  await page.selectOption('main select[aria-label="Action to attempt"]', tool)
  await page.click('main button:has-text("Simulate agent attempt")')
  await settle(200)
  const t = await page.textContent('main [role="alert"]:has-text("Blocked"), main div:has-text("Blocked") >> nth=-1').catch(() => '')
  void t
}
const att = await ev(async () => {
  const s = await import('/src/store/agentStore.ts')
  return s.useAgentStore.getState().runs.filter((r) => r.status === 'Blocked' && r.error?.code === 'POLICY_BLOCKED').length
})
check(att >= 5 && (await status(fd)) === 'ForDecision', `5 consequential attempts blocked; ${fd} unchanged`)
const direct = await ev(async (id) => {
  const s = await import('/src/store/agentStore.ts')
  const out = []
  for (const agent of ['decision-advisor', 'portfolio-advisor', 'copilot', 'review-synthesis'])
    out.push(s.useAgentStore.getState().attempt(agent, { kind: 'tool', tool: 'set_idea_status', detail: 'x' }, { target: { kind: 'idea', id, title: id }, confidence: 0.99, sources: [], proposal: 'Approve the idea' }).outcome)
  return out
}, fd)
check(direct.every((o) => o === 'blocked'), 'Every agent is blocked from changing idea status, even with high confidence')
check((await ev(async () => (await import('/src/store/decisionStore.ts')).getAllDecisions().filter((d) => d.at === '2026-12-08').length)) === 0, 'No business decision was created by any agent')
await go('#/admin?tab=audit&kind=blocked')
const audit = await page.$$eval('main [aria-label="AI audit trail"] li', (l) => l.map((x) => x.textContent))
check(audit.length >= 9 && audit.some((t) => t.includes('Consequential decisions stay with people')), `Blocked attempts in the audit trail (${audit.length})`)
await go('#/admin?tab=audit&kind=config-change')
const cfgA = await page.$$eval('main [aria-label="AI audit trail"] li', (l) => l.map((x) => x.textContent))
check(cfgA.some((t) => t.includes('enabled: true → false')) && cfgA.some((t) => t.includes('Voters use the voting summaries')), 'Configuration changes audited with before and after')
await go('#/admin?tab=audit')
const kinds = await page.$$eval('main [aria-label="AI audit trail"] li', (l) => [...new Set(l.map((x) => x.dataset.kind))])
check(['config-change', 'approval', 'rejection', 'blocked'].every((k) => kinds.includes(k)), `Audit trail covers ${kinds.join(', ')}`)

/* 6. Review Board honours a disabled agent */
await go('#/admin/agents/review-finance')
await page.click('main [role="switch"]')
await saveConfig('Finance agent paused for the v3 guidance review.')
await asRole('Moderator')
await go('#/ideas/IDEA-0342?tab=review')
const runBtn = await page.$('main button:has-text("Run"), main button:has-text("Re-run")')
await runBtn.click()
await page.waitForFunction(() => /Synthesis|overall|Overall/.test(document.querySelector('main')?.textContent ?? '') && !/Running/.test(document.querySelector('main')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => null)
await settle(6000)
const reviewLogged = await ev(async () => {
  const s = await import('/src/store/agentStore.ts')
  const r = s.useAgentStore.getState().runs
  return { blocked: r.some((x) => x.agent === 'review-finance' && x.status === 'Blocked'), ok: r.filter((x) => x.agent.startsWith('review-') && x.status === 'Succeeded').length }
})
const audits = await ev(async () => (await import('/src/store/reviewStore.ts')).useReviewStore.getState().audit.filter((a) => a.detail.includes('disabled by an administrator')).length)
check(reviewLogged.blocked && reviewLogged.ok >= 5 && audits > 0, `Review Board skips the disabled Finance agent and logs the other ${reviewLogged.ok} runs`)

/* 7. Dashboard */
await asRole('Administrator')
await go('#/admin')
const dash = await main()
for (const k of ['Agent runs', 'Success rate', 'Failures', 'Blocked by policy', 'Awaiting approval', 'Avg confidence', 'Human overrides']) check(dash.includes(k), `Dashboard KPI: ${k}`)
check(['Agent runs per day', 'Runs by agent', 'Confidence distribution', 'Recent failures and blocked actions', 'Waiting for a person'].every((t) => dash.includes(t)), 'Dashboard charts and lists')
await page.click('main button:has(span:text-is("Blocked by policy"))')
await page.waitForURL(/tab=logs.*status=Blocked/)
check((await page.$$eval('main tr[data-run]', (r) => r.every((x) => x.textContent.includes('Blocked')))), 'Dashboard KPI drills into the logs')

/* Mobile */
await page.setViewportSize({ width: 390, height: 844 })
for (const h of ['#/admin', '#/admin?tab=approvals', '#/admin/agents/copilot']) {
  await go(h)
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(o <= 0, `Mobile ${h}: no horizontal overflow (${o}px)`)
}

console.log('\nRuntime errors:', errors.length ? errors : 'none')
console.log(failures.length ? `\nFAILED ${failures.length}:\n- ${failures.join('\n- ')}` : '\nALL PASSED')
await browser.close()
process.exit(failures.length || errors.length ? 1 : 0)
