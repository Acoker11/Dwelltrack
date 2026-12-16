// Display helpers. They only change how a value looks on screen, never what we send to the API.

// "1400.00" -> "$1,400.00". The API sends money as text; Number() is fine for showing it.
export function formatMoney(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value))
}

// 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 11 -> "11th", 22 -> "22nd"
export function ordinal(n) {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th` // 11th, 12th, 13th are the odd ones out
  if (n % 10 === 1) return `${n}st`
  if (n % 10 === 2) return `${n}nd`
  if (n % 10 === 3) return `${n}rd`
  return `${n}th`
}

// "2026-12-16T14:30:00Z" -> "Dec 16, 2026" (in the viewer's own time zone)
export function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}
