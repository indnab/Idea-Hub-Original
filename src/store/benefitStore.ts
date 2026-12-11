import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { formatKpi, kpiPlan, recordBlock, validateActuals, type ActualsInput, type BenefitEntry } from '../domain/benefits'
import { SEED_IDEAS, SHOWCASE_ID } from '../mock/ideas'
import { useDecisionStore, type Result } from './decisionStore'
import { getAllIdeas, useIdeaStore } from './ideaStore'
import { nowStamp } from './reviewStore'
import { useSession } from './sessionStore'

let seq = 0
const uid = () => `BN-${Date.now().toString(36)}-${++seq}`

interface BenefitState {
  /** Append-only value entries recorded in this browser. */
  entries: BenefitEntry[]
  /**
   * Records actual KPI and savings for an idea in delivery. The idea's realised value is updated
   * in the same step, so the portfolio, the dashboard and the idea page stay consistent.
   */
  record: (input: ActualsInput) => Result<BenefitEntry>
}

/** Monthly validated benefits for the showcase idea, ending at its realised value. */
function seedEntries(): BenefitEntry[] {
  const i = SEED_IDEAS.find((x) => x.id === SHOWCASE_ID)
  if (!i?.realizedCr) return []
  const months: [string, number, number, string][] = [
    ['2026-06-30', 0.25, 98.6, 'Pilot month 1 on the heat-treatment line; Finance-validated June bill.'],
    ['2026-07-31', 0.45, 96.8, 'Pilot extended to all heat-treatment shifts.'],
    ['2026-08-31', 0.7, 94.9, 'Paint-shop ovens added to the scheduler.'],
    ['2026-09-30', 0.9, 93.4, 'Compressors added; demand delivered and handed over to the plant.'],
    ['2026-10-31', 0.97, 92.6, 'First full month at scale; peak-hour load at 14%.'],
    ['2026-11-30', 1, 92.3, 'November ledger validated by Kavita Rao (Finance).'],
  ]
  return months.map(([at, share, kpi, note], n) => ({ id: `BN-seed-${n + 1}`, ideaId: i.id, at: `${at}T17:00:00`, by: n === 5 ? 'Kavita Rao' : 'Rohan Das', actualKpi: kpi, actualSavingsCr: Math.round(i.realizedCr! * share * 100) / 100, note }))
}

export const useBenefitStore = create<BenefitState>()(
  persist(
    (set) => ({
      entries: seedEntries(),
      record: (input) => {
        const { role, user } = useSession.getState()
        const idea = getAllIdeas().find((i) => i.id === input.ideaId)
        const block = recordBlock(role, idea)
        if (!block.ok) {
          useDecisionStore.getState().log({ ideaId: input.ideaId, action: 'denied', detail: `Attempted to record benefits: ${block.reason}` })
          return block
        }
        const problems = validateActuals(input, idea!.potentialCr ?? 0)
        if (problems.length) return { ok: false, reason: problems.join(' ') }
        const entry: BenefitEntry = { id: uid(), ideaId: input.ideaId, at: nowStamp(), by: user.name, actualKpi: input.actualKpi, actualSavingsCr: Math.round(input.actualSavingsCr * 100) / 100, note: input.note.trim() }
        const kpi = kpiPlan(idea!)
        const before = idea!.realizedCr ?? 0
        useIdeaStore.getState().mutate(input.ideaId, (i) => ({ ...i, realizedCr: entry.actualSavingsCr }), {
          actor: user.name,
          activity: { kind: 'status', text: `recorded benefits: ${kpi.name} ${formatKpi(entry.actualKpi, kpi.unit)}, savings ₹${entry.actualSavingsCr} Cr a year (${entry.note})` },
        })
        useDecisionStore.getState().log({ ideaId: input.ideaId, action: 'benefit-recorded', detail: `Realised value ₹${before} → ₹${entry.actualSavingsCr} Cr a year; ${kpi.name} ${formatKpi(entry.actualKpi, kpi.unit)}. Evidence: ${entry.note}` })
        set((s) => ({ entries: [...s.entries, entry] }))
        return { ok: true, value: entry }
      },
    }),
    {
      name: 'innovation-hub-benefits',
      version: 2,
      // v2 adds the showcase history; keep the user's entries.
      migrate: (old) => {
        const prev = ((old ?? {}) as { entries?: BenefitEntry[] }).entries ?? []
        return { entries: [...seedEntries().filter((e) => !prev.some((x) => x.id === e.id)), ...prev] }
      },
    },
  ),
)
