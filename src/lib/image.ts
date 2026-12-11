export const COVER_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const COVER_MAX_BYTES = 5 * 1024 * 1024

/** Reads an image file and returns it scaled to fit 1280x720 as a JPEG data URL, small enough for local storage. */
export async function readCoverImage(file: File): Promise<string> {
  if (!COVER_TYPES.includes(file.type)) throw new Error('Use a PNG, JPG or WebP image.')
  if (file.size > COVER_MAX_BYTES) throw new Error('The image is larger than 5 MB.')
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('That file could not be read as an image.'))
      el.src = url
    })
    const scale = Math.min(1, 1280 / img.naturalWidth, 720 / img.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Image processing is not available in this browser.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.82)
  } finally {
    URL.revokeObjectURL(url)
  }
}
