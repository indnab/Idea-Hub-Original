import { useEffect, useRef, useState, type DragEvent } from 'react'
import { AiSparkle, AiThinking } from '../../../components/ai/AiMark'
import { Icon } from '../../../components/icons/Icon'
import { Badge } from '../../../components/ui/Badge'
import { Button, IconButton } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { Alert, Spinner } from '../../../components/ui/Feedback'
import { Modal } from '../../../components/ui/Modal'
import { toast } from '../../../components/ui/toastStore'
import { APP_TODAY, formatDate } from '../../../domain/dates'
import type { Attachment, AttachmentKind } from '../../../domain/idea'
import { cx } from '../../../lib/cx'
import { ACCEPT, kindOf, MAX_FILES, processDocument, validateFile } from '../../../services/docs/processDocument'
import { documentInsight } from '../../../services/ai/ideaCritique'
import { deleteBlob, getBlob, putBlob } from '../../../store/docBlobs'
import { uid } from '../../../store/ideaStore'
import type { IdeaWorkspaceState } from './useIdeaWorkspace'

const KIND_ICON: Record<AttachmentKind, Parameters<typeof Icon>[0]['name']> = { pdf: 'fileText', presentation: 'monitor', image: 'eye' }
const KIND_LABEL: Record<AttachmentKind, string> = { pdf: 'PDF', presentation: 'Presentation', image: 'Image' }

function size(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

/** Badge for results computed from the real file. */
export function RealBadge() {
  return (
    <Badge tone="success" size="sm" icon="cpu">
      Processed in your browser
    </Badge>
  )
}

/** Badge for simulated AI output. */
export function SimulatedBadge() {
  return (
    <Badge tone="ai" size="sm">
      <AiSparkle size={10} /> Simulated AI · prototype
    </Badge>
  )
}

function useObjectUrl(blobKey: string | null) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blobKey) return
    let made: string | null = null
    let alive = true
    getBlob(blobKey)
      .then((b) => {
        if (b && alive) {
          made = URL.createObjectURL(b)
          setUrl(made)
        }
      })
      .catch(() => undefined)
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [blobKey])
  return url
}

function Thumb({ a }: { a: Attachment }) {
  const url = useObjectUrl(a.kind === 'image' ? a.blobKey : null)
  return (
    <span className="inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-gray-50 text-fg-muted">
      {url ? <img src={url} alt="" className="size-full object-cover" /> : <Icon name={KIND_ICON[a.kind]} size={20} />}
    </span>
  )
}

function AttachmentRow({ a, w, onPreview }: { a: Attachment; w: IdeaWorkspaceState; onPreview: (a: Attachment) => void }) {
  const [summarising, setSummarising] = useState(false)
  const f = a.facts ?? {}
  const canRemove = a.uploadedBy === w.user.name || w.isAuthor
  const open = async () => {
    const blob = await getBlob(a.blobKey).catch(() => undefined)
    if (!blob) return toast('The file is not available in this browser. Files are stored locally in the prototype.', 'danger')
    if (a.kind === 'image') return onPreview(a)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    if (a.kind === 'pdf') link.target = '_blank'
    else link.download = a.name
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
  const facts = [
    f.pages !== undefined && `${f.pages} page${f.pages === 1 ? '' : 's'}`,
    f.slides !== undefined && `${f.slides} slide${f.slides === 1 ? '' : 's'}`,
    f.width !== undefined && `${f.width} × ${f.height} px`,
    f.words !== undefined && f.words > 0 && `${f.words.toLocaleString('en-IN')} words of text`,
    f.title && `title “${f.title}”`,
    f.author && `by ${f.author}`,
  ].filter(Boolean) as string[]

  return (
    <li className="ih-card p-4">
      <div className="flex items-start gap-3">
        <Thumb a={a} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={open} className="truncate text-left text-sm font-semibold text-fg hover:text-primary-700 hover:underline">
              {a.name}
            </button>
            <Badge size="sm">{KIND_LABEL[a.kind]}</Badge>
          </div>
          <p className="text-xs text-fg-muted">
            {size(a.size)} · {a.uploadedBy} · {formatDate(a.at)}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <IconButton icon={a.kind === 'presentation' ? 'download' : a.kind === 'pdf' ? 'externalLink' : 'eye'} label={a.kind === 'presentation' ? 'Download' : 'Open'} size="sm" onClick={open} />
          {canRemove && (
            <IconButton
              icon="trash"
              size="sm"
              label={`Remove ${a.name}`}
              onClick={() => {
                deleteBlob(a.blobKey).catch(() => undefined)
                w.removeAttachment(a.id)
              }}
            />
          )}
        </div>
      </div>

      {/* Real processing */}
      <div className="mt-3 rounded-lg border border-success-100 bg-success-50/40 p-3">
        <div className="mb-1 flex items-center gap-2">
          <RealBadge />
        </div>
        {facts.length > 0 ? <p className="text-xs text-fg-secondary">Read from the file: {facts.join(' · ')}.</p> : <p className="text-xs text-fg-muted">No details could be read from this file.</p>}
        {f.outline && f.outline.length > 0 && (
          <details className="mt-1.5 text-xs">
            <summary className="cursor-pointer font-medium text-fg-secondary">Slide titles ({f.outline.length})</summary>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-fg-muted">
              {f.outline.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ol>
          </details>
        )}
        {f.limits && <p className="mt-1.5 flex items-start gap-1 text-xs text-fg-muted"><Icon name="info" size={12} className="mt-0.5 shrink-0" />{f.limits}</p>}
      </div>

      {/* Simulated AI */}
      <div className="mt-2 rounded-lg border border-ai-100 bg-ai-25/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SimulatedBadge />
          {!a.aiSummary && !summarising && (
            <Button
              size="sm"
              variant="ai-soft"
              onClick={() => {
                setSummarising(true)
                window.setTimeout(() => {
                  w.updateAttachment(a.id, { aiSummary: documentInsight(a, w.idea!) })
                  setSummarising(false)
                }, 900)
              }}
            >
              Summarise with AI
            </Button>
          )}
        </div>
        {summarising ? <div className="mt-2"><AiThinking label="Summarising" /></div> : a.aiSummary ? <p className="mt-1.5 text-xs text-fg-secondary">{a.aiSummary}</p> : <p className="mt-1 text-xs text-fg-muted">Not summarised yet.</p>}
      </div>
    </li>
  )
}

export function AttachmentsTab({ w }: { w: IdeaWorkspaceState }) {
  const idea = w.idea!
  const list = idea.attachments ?? []
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState<string[]>([])
  const [errors, setErrors] = useState<string[]>([])
  const [preview, setPreview] = useState<Attachment | null>(null)
  const previewUrl = useObjectUrl(preview?.blobKey ?? null)
  // Attaching evidence stays possible after submission (spec FR-COL-06), for anyone in the discussion.
  const canUpload = w.discuss && (w.isAuthor || w.isContributor || w.canEdit)

  const upload = async (files: FileList | File[]) => {
    const errs: string[] = []
    let count = list.length
    for (const file of Array.from(files)) {
      const problem = validateFile(file, count)
      if (problem) {
        errs.push(problem)
        continue
      }
      count += 1
      const kind = kindOf(file)!
      setBusy((b) => [...b, file.name])
      try {
        const blobKey = uid(`${idea.id}-file`)
        await putBlob(blobKey, file)
        const facts = await processDocument(file, kind)
        w.addAttachment({ id: uid('att'), name: file.name, kind, mime: file.type, size: file.size, uploadedBy: w.user.name, at: APP_TODAY, blobKey, facts })
      } catch {
        errs.push(`${file.name}: could not be stored in this browser (storage may be full or blocked)`)
      } finally {
        setBusy((b) => b.filter((n) => n !== file.name))
      }
    }
    setErrors(errs)
    if (input.current) input.current.value = ''
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    if (canUpload && e.dataTransfer.files.length) void upload(e.dataTransfer.files)
  }

  return (
    <div className="space-y-[var(--layout-gap)]">
      <Card>
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h3 className="text-base font-semibold">Attachments</h3>
            <p className="mt-0.5 text-sm text-fg-muted">
              PDFs, PowerPoint presentations and images · up to 25 MB each · {list.length} of {MAX_FILES}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5"><RealBadge /> real: read from the file, no AI</span>
            <span className="inline-flex items-center gap-1.5"><SimulatedBadge /> simulated: prototype AI text</span>
          </div>
        </div>

        {canUpload ? (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={cx('mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors', drag ? 'border-primary-400 bg-primary-25' : 'border-border-strong bg-gray-25')}
          >
            <Icon name="upload" size={24} className="text-fg-subtle" />
            <p className="text-sm text-fg-secondary">
              Drag files here, or{' '}
              <button type="button" onClick={() => input.current?.click()} className="font-medium text-link hover:underline">
                browse
              </button>
            </p>
            <p className="text-xs text-fg-muted">PDF · PPTX · PNG · JPG · WEBP · GIF</p>
            <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" aria-label="Choose files to attach" onChange={(e) => e.target.files && upload(e.target.files)} />
          </div>
        ) : (
          <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-xs text-fg-muted">Only the author and contributors can add attachments{w.discuss ? '' : ', and not after a final decision'}.</p>
        )}

        {busy.length > 0 && (
          <p className="mt-3 flex items-center gap-2 text-sm text-fg-secondary" role="status">
            <Spinner size={14} /> Processing {busy.join(', ')}…
          </p>
        )}
        {errors.length > 0 && (
          <Alert tone="danger" className="mt-3" title={`${errors.length} file${errors.length > 1 ? 's were' : ' was'} not attached`} onClose={() => setErrors([])}>
            <ul className="list-disc pl-4">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </Alert>
        )}
        <p className="mt-3 text-2xs text-fg-subtle">Prototype: files are stored only in this browser (IndexedDB). Production stores them on the server with virus scanning (spec NFR-SEC-04).</p>
      </Card>

      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-fg-muted">No attachments yet.</p>
      ) : (
        <ul className="grid gap-[var(--layout-gap)] xl:grid-cols-2">
          {list.map((a) => (
            <AttachmentRow key={a.id} a={a} w={w} onPreview={setPreview} />
          ))}
        </ul>
      )}

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.name ?? ''} size="xl">
        {previewUrl ? <img src={previewUrl} alt={preview?.name} className="mx-auto max-h-[70dvh] rounded-lg" /> : <Spinner label="Loading" />}
      </Modal>
    </div>
  )
}
