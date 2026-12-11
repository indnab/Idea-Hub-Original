import { chromium } from 'playwright-core'

/** Cross-cutting QA: every page per role, every page-header action, error states, mobile layouts. */
const BASE = 'http://localhost:5181/'
const failures = []
const check = (ok, msg) => {
  if (!ok) failures.push(msg)
  if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`)
}
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(`${page.url()} pageerror: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && errors.push(`${page.url()} console: ${m.text().slice(0, 200)}`))
const asRole = async (r) => {
  await page.evaluate((role) => localStorage.setItem('innovation-hub-session', JSON.stringify({ state: { role }, version: 2 })), r)
  await page.reload()
}
const settle = (ms = 300) => page.waitForTimeout(ms)
const go = async (hash) => {
  await page.goto(BASE + hash)
  await page.waitForSelector('main')
  await page.waitForFunction(() => (document.querySelector('main')?.textContent ?? '').length > 30, null, { timeout: 15000 }).catch(() => null)
  await settle(350)
}
let checks = 0
const ROLES = ['Moderator', 'Ideator', 'Contributor', 'Voter', 'Evaluator', 'DecisionMaker', 'Administrator']

await page.goto(BASE)
await page.evaluate(() => localStorage.clear())

for (const role of ROLES) {
  await asRole(role)
  await page.reload()
  await page.waitForSelector('nav')
  const links = await page.$$eval('aside nav a[href^="#/"], nav a[href^="#/"]', (a) => [...new Set(a.map((x) => x.getAttribute('href')))])
  check(links.length >= 5, `${role}: sidebar has ${links.length} modules`)
  for (const href of links) {
    await go(href.slice(1))
    checks++
    const text = await page.textContent('main')
    const h1 = await page.$('main h1')
    check(Boolean(h1), `${role} ${href}: page has a heading`)
    check(!/arrives with|not built yet|coming soon|placeholder/i.test(text), `${role} ${href}: no placeholder text`)
    check(!/isn't available to the/.test(text), `${role} ${href}: sidebar only shows pages the role can open`)
    // Every page-header action must do something.
    const actions = await page.$$eval('main > div > header button, main header.mb-6 button', (b) => b.map((x) => x.textContent.trim()).filter(Boolean))
    for (const label of [...new Set(actions)]) {
      await go(href.slice(1))
      const btn = await page.$(`main header button:has-text("${label}")`)
      if (!btn || (await btn.isDisabled())) continue
      const before = page.url()
      const toasts = await page.$$eval('[role="status"], [role="alert"]', (t) => t.length)
      await btn.click()
      await settle(400)
      const changed = page.url() !== before || (await page.$('[role="dialog"]')) !== null || (await page.$$eval('[role="status"], [role="alert"]', (t) => t.length)) > toasts
      check(changed, `${role} ${href}: header action “${label}” does something`)
      checks++
      if (await page.$('[role="dialog"]')) await page.keyboard.press('Escape')
    }
  }
}

/* Error states */
await asRole('Moderator')
for (const [hash, text] of [
  ['#/this/does/not/exist', /not found|doesn’t exist|does not exist|404/i],
  ['#/ideas/IDEA-9999', /not found/i],
  ['#/discover/IH-9999', /not found/i],
  ['#/knowledge/KN-9999', /not found/i],
  ['#/admin/agents/nope', /isn't available|not found/i],
  ['#/evaluations/IDEA-9999', /not found/i],
]) {
  await go(hash)
  check(text.test(await page.textContent('main')), `Error state for ${hash}`)
  checks++
}
await asRole('DecisionMaker')
for (const [hash, text] of [
  ['#/demand/IDEA-9999', /not found/i],
  ['#/demand/IDEA-0001/new', /Can’t create a demand|not eligible|Only accepted/i],
  ['#/admin/agents/nope', /not found/i],
]) {
  await go(hash)
  check(text.test(await page.textContent('main')), `Error state for ${hash}`)
  checks++
}

/* Notifications and profile links */
for (const role of ROLES) {
  await asRole(role)
  await go('#/notifications')
  const items = await page.$$('main button:has-text("(unread)"), main ul button, main ol button')
  check(items.length > 0, `${role}: notifications page lists items`)
  if (items.length) {
    await items[0].click()
    await settle(400)
    check(!/isn't available to the/.test(await page.textContent('main')), `${role}: first notification opens a page the role can see`)
  }
  checks += 2
}
await go('#/profile')
check(Boolean(await page.$('main h1')), 'Profile page renders')

/* Responsive layouts */
await page.setViewportSize({ width: 390, height: 844 })
for (const role of ['Ideator', 'DecisionMaker', 'Administrator', 'Moderator']) {
  await asRole(role)
  for (const h of ['#/', '#/discover', '#/ideas', '#/ideas/new', '#/ideas/IDEA-0342', '#/voting', '#/evaluations', '#/demand', '#/portfolio', '#/knowledge', '#/copilot', '#/admin', '#/ideahubs/new']) {
    await go(h)
    if (/isn't available/.test(await page.textContent('main'))) continue
    const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    check(o <= 0, `Mobile ${role} ${h}: no horizontal overflow (${o}px)`)
    checks++
  }
}
await page.setViewportSize({ width: 820, height: 1180 })
await asRole('DecisionMaker')
for (const h of ['#/', '#/portfolio', '#/demand', '#/demand/IDEA-0342']) {
  await go(h)
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  check(o <= 0, `Tablet ${h}: no horizontal overflow (${o}px)`)
  checks++
}

console.log(`\n${checks} checks`)
console.log('Runtime errors:', errors.length ? errors.slice(0, 10) : 'none')
console.log(failures.length ? `\nFAILED ${failures.length}:\n- ${failures.join('\n- ')}` : '\nALL PASSED')
await browser.close()
process.exit(failures.length || errors.length ? 1 : 0)
