/** The shop is open from ten in the morning to ten in the evening. */
const OPENS = 10 * 60
const CLOSES = 22 * 60

/** What the clock says, in minutes after midnight. Every customer moves it on, and `part` is how far the present one has come. */
export const minutesAt = (served: number, customers: number, part = 0) => OPENS + ((CLOSES - OPENS) * Math.min(customers, served + part)) / Math.max(1, customers)

/** "9:40 AM". The clock skips ten minutes at a time. */
export function clockText(minutes: number): string {
  const at = Math.floor(minutes / 10) * 10
  const hour = Math.floor(at / 60)
  return `${hour % 12 || 12}:${String(at % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

/** Two seats at one table, best table first. */
export const TABLES: readonly (readonly [number, number])[] = [[0, 1], [3, 4]]
/** Where people who come alone like to sit, so that they spread over the room. */
const ALONE = [0, 5, 3, 2, 7, 6, 4, 1]
/** A party finishes its drinks and leaves after this many others have been served. */
const STAY = 6

/**
 * Who sits where, after these parties were served one after the other. It is worked out from the start every time,
 * so a day that was closed halfway comes back with the same people in the same seats.
 */
export function seating(parties: readonly (readonly string[])[], seats: readonly number[]): Map<number, string> {
  let sitting: { seat: number; look: string; party: number }[] = []
  parties.forEach((looks, party) => {
    // Nobody sits in two places.
    sitting = sitting.filter((s) => party - s.party < STAY && !looks.includes(s.look))
    const free = (seat: number) => seats.includes(seat) && !sitting.some((s) => s.seat === seat)
    // When the shop is full, whoever has been here longest makes room.
    while (sitting.length && seats.filter(free).length < Math.min(looks.length, seats.length)) {
      const first = sitting[0]!.party
      sitting = sitting.filter((s) => s.party !== first)
    }
    const table: readonly number[] = looks.length > 1 ? (TABLES.find((t) => t.every(free)) ?? []) : []
    const order = [...table, ...ALONE.filter((seat) => !table.includes(seat))].filter(free)
    looks.forEach((look, i) => order[i] !== undefined && sitting.push({ seat: order[i], look, party }))
  })
  return new Map(sitting.map((s) => [s.seat, s.look]))
}
