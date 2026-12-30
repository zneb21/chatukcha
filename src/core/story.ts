/** One visit in a customer's story. */
export interface Beat {
  day: number
  /** What they order. Without one they order their usual. */
  drink?: string
  /** Said before ordering. */
  before: string[]
  /** Said after a good drink. */
  after: string[]
  /** A gift for the shop, as "slot:style". */
  gift?: string
}

export interface Character {
  id: string
  name: string
  /** Pitch of the voice, as steps on the music's scale. */
  voice: number
  usual: string
  /** A returning regular recognizes a bright cup of their usual. */
  remembered: string
  /** Opening words on an ordinary visit. */
  hello: string[]
  happy: string[]
  confused: string[]
  story: Beat[]
  /** Always asks for the same ice, sugar or size. */
  habit?: { ice?: 'none' | 'less' | 'regular'; sugar?: 'signature' | 'lite' | 'zero'; size?: 'R' | 'L' | 'T' }
  /** Orders in their own words instead of the menu's. */
  says?: string
  /** How many drinks they take for other people. */
  group?: number
}
