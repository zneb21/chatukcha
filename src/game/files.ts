/**
 * Every picture, font and sound, with the address it is served from. The address holds a fingerprint of the
 * contents, so a changed file is a new file: an update can never mix new code with old pictures.
 */
const found = import.meta.glob<string>('../assets/**/*.{png,json,xml,m4a}', { eager: true, query: '?url', import: 'default' })

/** The address of `name` below the assets folder, such as `props.png`. */
export function file(name: string) {
  const url = found[`../assets/${name}`]
  if (!url) throw new Error(`There is no file called ${name}`)
  return url
}

export const hasFile = (name: string) => `../assets/${name}` in found

/** Addresses of all the music. */
export const TUNES = Object.entries(found).filter(([name]) => /\/audio\/(music|heat)-/.test(name)).map(([, url]) => url)
