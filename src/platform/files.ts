import { isAndroidApp } from './device'

/** Hands a file to the player: the share sheet on a tablet, a download on a computer. */
export async function giveFile(name: string, content: Blob) {
  if (isAndroidApp) return shareFromApp(name, content)
  const file = new File([content], name, { type: content.type })
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {})
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 5000)
}

/** The Android app has no downloads of its own, so it writes the file first and then opens the share sheet. */
async function shareFromApp(name: string, content: Blob) {
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')])
  const bytes = new Uint8Array(await content.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  const { uri } = await Filesystem.writeFile({ path: name, data: btoa(text), directory: Directory.Cache })
  await Share.share({ files: [uri] }).catch(() => {})
}
