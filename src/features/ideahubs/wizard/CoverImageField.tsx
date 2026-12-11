import { useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { COVER_TYPES, readCoverImage } from '../../../lib/image'
import type { IdeaHub } from '../../../domain/types'

/** Optional cover image shown on the IdeaHub card and detail page. */
export function CoverImageField({ hub, update }: { hub: IdeaHub; update: (patch: Partial<IdeaHub>) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onFile = async (file?: File) => {
    if (!file) return
    setError('')
    setBusy(true)
    try {
      update({ coverImage: await readCoverImage(file) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The image could not be added.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <section aria-label="Cover image" className="flex flex-wrap items-center gap-3">
      <h3 className="text-xs font-semibold" title="PNG, JPG or WebP, up to 5 MB. A wide image (16:9) works best.">
        Cover image <span className="font-normal text-fg-muted">(optional)</span>
      </h3>
      <input ref={input} type="file" accept={COVER_TYPES.join(',')} aria-label="Upload cover image" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
      {hub.coverImage ? (
        <>
          <img src={hub.coverImage} alt="Cover preview" className="h-12 w-28 rounded-md border border-border object-cover" />
          <Button type="button" size="sm" variant="secondary" icon="upload" onClick={() => input.current?.click()} disabled={busy}>Replace</Button>
          <Button type="button" size="sm" variant="ghost" icon="trash" onClick={() => update({ coverImage: undefined })}>Remove</Button>
        </>
      ) : (
        <Button type="button" size="sm" variant="secondary" icon="upload" onClick={() => input.current?.click()} disabled={busy} title="PNG, JPG or WebP, up to 5 MB. A wide image (16:9) works best.">
          {busy ? 'Adding image…' : 'Upload cover image'}
        </Button>
      )}
      {error && <p role="alert" className="w-full text-sm text-danger-700">{error}</p>}
    </section>
  )
}
