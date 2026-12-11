import { create } from 'zustand'

export type ToastTone = 'neutral' | 'success' | 'danger' | 'ai'
interface ToastItem {
  id: number
  message: string
  tone: ToastTone
}

export const useToasts = create<{ items: ToastItem[]; push: (t: Omit<ToastItem, 'id'>) => void; dismiss: (id: number) => void }>((set) => ({
  items: [],
  push: (t) => {
    const id = Date.now() + Math.random()
    set((s) => ({ items: [...s.items.slice(-2), { ...t, id }] }))
    setTimeout(() => set((s) => ({ items: s.items.filter((i) => i.id !== id) })), 4000)
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}))

/** Shows a short message at the bottom of the screen for 4 seconds. */
export function toast(message: string, tone: ToastTone = 'neutral') {
  useToasts.getState().push({ message, tone })
}

