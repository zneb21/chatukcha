/** True when `there` is a later version than `here`. Versions look like 1.2.0. */
export function newer(there: string, here: string) {
  const [a, b] = [there, here].map((v) => v.split('.').map(Number)) as [number[], number[]]
  if (a.some(Number.isNaN)) return false
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  return false
}
