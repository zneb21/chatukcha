import type { Character } from '../core/story'

/**
 * Friends of the developer appear as customers only in private builds, until each of them has agreed.
 * Their file is kept out of the repository, so public builds simply find nothing here.
 */
const found = import.meta.glob<{ FRIENDS: Character[] }>('../../friends/cast.ts', { eager: true })

export const FRIENDS: readonly Character[] = Object.values(found).flatMap((m) => m.FRIENDS)
