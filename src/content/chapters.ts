export interface Chapter {
  number: number
  title: string
  from: number
  to: number
  /** Shown on the card that opens the chapter. */
  news: string[]
  music: string
}

export const LAST_DAY = 40

export const CHAPTERS: readonly Chapter[] = [
  { number: 1, title: 'First Pour', from: 1, to: 7, music: 'music-day', news: ['One cloth filter. One empty room.', "P'Nok says a tea shop is just a kitchen that forgot to close its door."] },
  { number: 2, title: 'Regulars', from: 8, to: 15, music: 'music-groove', news: ['The arcade has noticed you.', 'So has BrewLogic, which just opened across the way. Forty-one branches, no cats.'] },
  { number: 3, title: 'Rainy Season', from: 16, to: 23, music: 'music-rain', news: ['The rain came and took the crowd with it.', 'Win them back one cup at a time. Cheesecake helps.'] },
  { number: 4, title: 'The Long Queue', from: 24, to: 32, music: 'music-rush', news: ['Somebody filmed your tea pull.', 'Two million people have now seen your elbow.'] },
  { number: 5, title: 'Festival of Lights', from: 33, to: 40, music: 'music-festival', news: ['Lanterns are going up all over the arcade.', 'Every shop brings one drink to the last night. Everyone already knows whose they want.'] },
]

export const chapterFor = (day: number): Chapter => CHAPTERS.find((c) => day >= c.from && day <= c.to) ?? { ...CHAPTERS[4]!, title: 'Open Late', music: 'music-groove' }
