import type { AttachmentKind, DocumentFacts } from '../../domain/idea'

/**
 * REAL document processing, done entirely in the browser. No AI and no server:
 *   - images: decoded to read their pixel size
 *   - PDF: the file structure is parsed for page count, title and author
 *   - PPTX: the zip is read and each slide's XML is decompressed to get slide titles and text
 * Anything this cannot do (PDF text, legacy .ppt) is reported in `limits`, never invented.
 */

export const MAX_FILE_BYTES = 25 * 1024 * 1024
export const MAX_FILES = 10

const TYPES: { kind: AttachmentKind; exts: string[]; mimes: string[] }[] = [
  { kind: 'pdf', exts: ['pdf'], mimes: ['application/pdf'] },
  { kind: 'presentation', exts: ['pptx', 'ppt'], mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/vnd.ms-powerpoint'] },
  { kind: 'image', exts: ['png', 'jpg', 'jpeg', 'webp', 'gif'], mimes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] },
]

export const ACCEPT = TYPES.flatMap((t) => [...t.exts.map((e) => `.${e}`), ...t.mimes]).join(',')

export function kindOf(file: File): AttachmentKind | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  return TYPES.find((t) => t.exts.includes(ext) || t.mimes.includes(file.type))?.kind ?? null
}

/** Validation before upload (spec ERR-11, NFR-SEC-04). */
export function validateFile(file: File, existing: number): string | null {
  if (!kindOf(file)) return `${file.name}: only PDF, PowerPoint and image files (PNG, JPG, WEBP, GIF) can be attached`
  if (file.size > MAX_FILE_BYTES) return `${file.name}: ${(file.size / 1024 / 1024).toFixed(1)} MB is over the 25 MB limit`
  if (file.size === 0) return `${file.name}: the file is empty`
  if (existing >= MAX_FILES) return `${file.name}: an idea can have at most ${MAX_FILES} attachments`
  return null
}

/* ---------- Images ---------- */
async function imageFacts(file: File): Promise<DocumentFacts> {
  try {
    const bmp = await createImageBitmap(file)
    const facts = { width: bmp.width, height: bmp.height }
    bmp.close()
    return facts
  } catch {
    return { limits: 'The image could not be decoded by this browser.' }
  }
}

/* ---------- PDF ---------- */
function pdfString(raw: string): string {
  return raw.replace(/\\([()\\])/g, '$1').replace(/\\n/g, ' ').trim()
}

async function pdfFacts(file: File): Promise<DocumentFacts> {
  const text = new TextDecoder('latin1').decode(await file.arrayBuffer())
  if (!text.startsWith('%PDF')) return { limits: 'This does not look like a valid PDF file.' }
  const pageObjects = text.match(/\/Type\s*\/Page(?![a-zA-Z])/g)?.length ?? 0
  const counts = [...text.matchAll(/\/Type\s*\/Pages[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages/g)].map((m) => Number(m[1] ?? m[2]))
  const pages = Math.max(pageObjects, ...counts, 0) || undefined
  const title = text.match(/\/Title\s*\(([^)]{1,200})\)/)?.[1]
  const author = text.match(/\/Author\s*\(([^)]{1,120})\)/)?.[1]
  return {
    pages,
    title: title ? pdfString(title) : undefined,
    author: author ? pdfString(author) : undefined,
    limits: `${pages ? '' : 'Page count is stored in compressed form and could not be read. '}Text inside the PDF is not read in the prototype; production would extract it on the server before AI summarisation.`,
  }
}

/* ---------- PPTX (zip) ---------- */
interface ZipEntry {
  name: string
  method: number
  size: number
  offset: number
}

function readZipDirectory(buf: ArrayBuffer): ZipEntry[] {
  const v = new DataView(buf)
  let eocd = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return []
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  const out: ZipEntry[] = []
  for (let n = 0; n < count && v.getUint32(p, true) === 0x02014b50; n++) {
    const method = v.getUint16(p + 10, true)
    const size = v.getUint32(p + 20, true)
    const nameLen = v.getUint16(p + 28, true)
    const extraLen = v.getUint16(p + 30, true)
    const commentLen = v.getUint16(p + 32, true)
    const offset = v.getUint32(p + 42, true)
    out.push({ name: dec.decode(new Uint8Array(buf, p + 46, nameLen)), method, size, offset })
    p += 46 + nameLen + extraLen + commentLen
  }
  return out
}

async function readZipEntry(buf: ArrayBuffer, e: ZipEntry): Promise<string | null> {
  const v = new DataView(buf)
  if (v.getUint32(e.offset, true) !== 0x04034b50) return null
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true)
  const data = new Uint8Array(buf, start, e.size)
  if (e.method === 0) return new TextDecoder().decode(data)
  if (e.method !== 8 || typeof DecompressionStream === 'undefined') return null
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(stream).text()
}

const xmlText = (xml: string) =>
  [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim()).filter(Boolean)

async function pptxFacts(file: File): Promise<DocumentFacts> {
  if (file.name.toLowerCase().endsWith('.ppt')) return { limits: 'Legacy .ppt files cannot be read in the browser. Save as .pptx to see slide titles, or production would convert it on the server.' }
  const buf = await file.arrayBuffer()
  const entries = readZipDirectory(buf)
  const slides = entries.filter((e) => /^ppt\/slides\/slide\d+\.xml$/.test(e.name)).sort((a, b) => Number(a.name.match(/\d+/)![0]) - Number(b.name.match(/\d+/)![0]))
  if (!slides.length) return { limits: 'No slides were found; the file may be damaged or not a PowerPoint file.' }
  const outline: string[] = []
  let words = 0
  let unreadable = 0
  for (const s of slides) {
    const xml = await readZipEntry(buf, s).catch(() => null)
    if (xml === null) {
      unreadable++
      continue
    }
    const runs = xmlText(xml)
    words += runs.join(' ').split(/\s+/).filter(Boolean).length
    outline.push(runs[0] ? runs[0].slice(0, 90) : '(no text on this slide)')
  }
  const core = entries.find((e) => e.name === 'docProps/core.xml')
  const coreXml = core ? await readZipEntry(buf, core).catch(() => null) : null
  return {
    slides: slides.length,
    outline: outline.slice(0, 30),
    words,
    title: coreXml?.match(/<dc:title>([^<]+)<\/dc:title>/)?.[1],
    author: coreXml?.match(/<dc:creator>([^<]+)<\/dc:creator>/)?.[1],
    limits: unreadable ? `${unreadable} slide${unreadable > 1 ? 's' : ''} could not be decompressed in this browser.` : undefined,
  }
}

export async function processDocument(file: File, kind: AttachmentKind): Promise<DocumentFacts> {
  try {
    if (kind === 'image') return await imageFacts(file)
    if (kind === 'pdf') return await pdfFacts(file)
    return await pptxFacts(file)
  } catch {
    return { limits: 'The file could not be processed in the browser.' }
  }
}
