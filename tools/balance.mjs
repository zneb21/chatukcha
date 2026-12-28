// Plays forty days as three kinds of player, with the game's own rules, and draws docs/media/balance.svg.
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const { play } = await vite.ssrLoadModule('/src/core/simulate.ts')
const players = [
  { name: 'Steady hands', note: 'scores 91 to 100', color: '#008a6c', run: play(96, 5) },
  { name: 'Average', note: 'scores 68 to 96', color: '#c9521a', run: play(82, 14) },
  { name: 'Still learning', note: 'scores 42 to 74', color: '#7f5ba8', run: play(58, 16) },
]

const [W, H] = [880, 460]
const box = { left: 64, right: 690, top: 96, bottom: 400 }
const top = Math.ceil(Math.max(...players.flatMap((p) => p.run.log)) / 500) * 500
const x = (day) => box.left + ((day - 1) / 39) * (box.right - box.left)
const y = (money) => box.bottom - (money / top) * (box.bottom - box.top)
const pesos = (n) => `₱${n.toLocaleString('en-US')}`
const ticks = Array.from({ length: top / 500 + 1 }, (_, i) => i * 500)
const ink = '#2e1f2f'
const soft = '#6b5558'

// Names sit beside the ends of their lines, pushed apart if they would touch.
const ends = players.map((p) => ({ ...p, y: y(p.run.log.at(-1)) })).sort((a, b) => a.y - b.y)
ends.forEach((e, i) => i && (e.y = Math.max(e.y, ends[i - 1].y + 40)))

const alt = `Line chart of simulated money earned per day over 40 days. On day 40: ${players.map((p) => `${p.name} ${pesos(p.run.log.at(-1))}`).join(', ')}. All three own all ${players[0].run.recipes.at(-1)} drinks by the end.`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" font-family="ui-rounded, system-ui, sans-serif">
<title>${alt}</title>
<rect width="${W}" height="${H}" rx="10" fill="#f9efd5"/>
<text x="28" y="40" font-size="20" font-weight="700" fill="${ink}">Skill earns more, but nobody gets stuck</text>
<text x="28" y="64" font-size="14" fill="${soft}">Simulated money earned per day. All three players own all ${players[0].run.recipes.at(-1)} drinks by day 40.</text>
${ticks.map((t) => `<path d="M${box.left} ${y(t)}H${box.right}" stroke="${t ? '#e4d3b2' : '#b39d94'}"/><text x="${box.left - 8}" y="${y(t) + 5}" font-size="13" text-anchor="end" fill="${soft}">${pesos(t)}</text>`).join('\n')}
${[1, 10, 20, 30, 40].map((d) => `<text x="${x(d)}" y="${box.bottom + 22}" font-size="13" text-anchor="middle" fill="${soft}">Day ${d}</text>`).join('\n')}
${players.map((p) => `<path d="M${p.run.log.map((m, i) => `${x(i + 1).toFixed(1)} ${y(m).toFixed(1)}`).join('L')}" fill="none" stroke="${p.color}" stroke-width="2.5" stroke-linejoin="round"/>`).join('\n')}
${ends.map((e) => `<circle cx="${box.right + 16}" cy="${e.y - 1}" r="5" fill="${e.color}"/><text x="${box.right + 28}" y="${e.y + 4}" font-size="15" font-weight="700" fill="${ink}">${e.name}</text><text x="${box.right + 28}" y="${e.y + 21}" font-size="12.5" fill="${soft}">${e.note}</text>`).join('\n')}
</svg>
`
writeFileSync('docs/media/balance.svg', svg)
console.log(alt)
for (const p of players) console.log(p.name, 'worst day', Math.min(...p.run.log), 'longest wait for something new', p.run.longestDry)
await vite.close()
