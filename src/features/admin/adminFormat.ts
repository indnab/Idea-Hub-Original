import { daysAgo } from '../../domain/dates'
import type { AgentKey } from '../../services/ai/governance/registry'
import type { AgentRun } from '../../services/ai/governance/types'

export const fmtTime = (iso: string) => `${iso.slice(8, 10)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(iso.slice(5, 7)) - 1]} ${iso.slice(11, 16)}`
export const fmtMs = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`)

export function statsFor(runs: AgentRun[], agent: AgentKey, from = daysAgo(29)) {
  const mine = runs.filter((r) => r.agent === agent && r.at.slice(0, 10) >= from)
  const done = mine.filter((r) => r.status === 'Succeeded' || r.status === 'Failed')
  const confs = mine.filter((r) => r.confidence !== undefined)
  return {
    runs: mine.length,
    success: done.length ? (done.length - mine.filter((r) => r.status === 'Failed').length) / done.length : 1,
    failed: mine.filter((r) => r.status === 'Failed').length,
    blocked: mine.filter((r) => r.status === 'Blocked').length,
    avgConf: confs.length ? confs.reduce((n, r) => n + r.confidence!, 0) / confs.length : undefined,
    last: mine[0],
  }
}

