import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { APP_TODAY } from '../domain/dates'

export interface Vote {
  ideaId: string
  hubId: string
  voter: string
  /** 1–5 (BR-VOT-01) */
  rating: number
  comment?: string
  at: string
}

interface VoteState {
  votes: Vote[]
  /** One vote per voter per idea: casting again replaces the earlier vote. */
  cast: (v: Omit<Vote, 'at'>) => void
  withdraw: (ideaId: string, voter: string) => void
}

export const useVoteStore = create<VoteState>()(
  persist(
    (set) => ({
      votes: [],
      cast: (v) => set((s) => ({ votes: [...s.votes.filter((x) => !(x.ideaId === v.ideaId && x.voter === v.voter)), { ...v, at: APP_TODAY }] })),
      withdraw: (ideaId, voter) => set((s) => ({ votes: s.votes.filter((x) => !(x.ideaId === ideaId && x.voter === voter)) })),
    }),
    { name: 'innovation-hub-votes', version: 1 },
  ),
)
