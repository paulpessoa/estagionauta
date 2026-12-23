// Mesma regra de api/src/tools/calculate_recess.ts (assistente Rover): mude as duas juntas.
// Meses de calendário, contando o último dia; sobra de 15 dias ou mais vale um mês.
const DAY = 24 * 60 * 60 * 1000

/** Months of internship between two dates in YYYY-MM-DD, both included. */
export function monthsOfInternship(startDate: string, endDate: string): number {
  // Calendar dates are kept in UTC only to do arithmetic: no time zone shifts the day
  const [year, month, day] = startDate.split('-').map(Number)
  const [endYear, endMonth, endDay] = endDate.split('-').map(Number)
  const end = Date.UTC(endYear, endMonth - 1, endDay) + DAY

  const anniversary = (months: number) => {
    const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate()
    return Date.UTC(year, month - 1 + months, Math.min(day, lastDay))
  }

  let months = (endYear - year) * 12 + (endMonth - month) + 1
  while (months > 0 && anniversary(months) > end) months--
  const leftover = (end - anniversary(months)) / DAY
  return Math.max(0, leftover >= 15 ? months + 1 : months)
}

/** Today in the visitor's time zone, as YYYY-MM-DD. */
export function localToday(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
