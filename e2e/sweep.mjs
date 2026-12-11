import { chromium } from 'playwright-core'
const BASE='http://localhost:5181/'
const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true})
const p=await b.newPage({viewport:{width:1440,height:900}})
const errors=[]
p.on('pageerror',e=>errors.push(`${p.url()} ${e.message}`))
p.on('console',m=>m.type()==='error'&&errors.push(`${p.url()} ${m.text().slice(0,200)}`))
const roles=['Moderator','Ideator','Contributor','Voter','Evaluator','DecisionMaker','Administrator']
const routes=['','discover','ideahubs','ideas','ideas/IDEA-0342','ideas/IDEA-0342?tab=journey','ideas/IDEA-0029?tab=journey','ideas/IDEA-0228','studio','voting','voting?tab=results','evaluations','evaluations?tab=all','evaluations/IDEA-0342','demand','demand?tab=accepted','demand?tab=demands','demand?tab=audit','demand/IDEA-0342','portfolio','portfolio?tab=advisor','portfolio?tab=benefits','portfolio?tab=demands','portfolio?idea=IDEA-0342','knowledge','knowledge?q=supplier%20cost','knowledge?tab=relationships','knowledge/KN-0048','knowledge/KN-0012','copilot','admin','admin?tab=agents','admin?tab=approvals','admin?tab=logs','admin?tab=audit','admin?tab=policy','admin/agents/copilot']
await p.goto(BASE); await p.evaluate(()=>localStorage.clear())
let n=0
for (const r of roles){ await p.evaluate((role)=>localStorage.setItem('innovation-hub-session',JSON.stringify({state:{role},version:2})),r)
 for (const route of routes){ await p.goto(BASE+'#/'+route); await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(250); n++ } }
console.log('pages visited', n); console.log(errors.length? errors.slice(0,20).join('\n') : 'no runtime errors')
await b.close()
