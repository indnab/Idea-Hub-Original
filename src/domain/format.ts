/** Number formatting for INR values and counts (en-IN, spec NFR-I18N-01). */

/** ₹ crore → "₹12.4 Cr"; under ₹0.1 Cr shows lakh ("₹6.5 L"). */
export function formatCr(cr: number): string {
  if (cr === 0) return '₹0'
  if (Math.abs(cr) < 0.1) return `₹${(cr * 100).toFixed(1)} L`
  return `₹${cr.toFixed(1)} Cr`
}

export function formatCount(n: number): string {
  return n.toLocaleString('en-IN')
}

export function formatPct(fraction: number, digits = 0): string {
  if (!Number.isFinite(fraction)) return '—'
  return `${(fraction * 100).toFixed(digits)}%`
}
