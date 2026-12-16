'use client'

import { useEffect, useId, useRef, useState, type RefObject } from 'react'
import { Eye, Paperclip, X } from 'lucide-react'
import { AttachmentPreview } from '@/components/dashboard/attachment-preview'
import { leaveDocumentHref } from '../lib/reimbursement-receipt'

export function LeaveDocumentView({ organizationId, requestId, onReplace, triggerRef }: {
  organizationId: string; requestId: string; onReplace?: () => void; triggerRef?: RefObject<HTMLButtonElement | null>
}) {
  const [open, setOpen] = useState(false)
  const defaultTrigger = useRef<HTMLButtonElement>(null)
  const trigger = triggerRef ?? defaultTrigger
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#111111]/20 bg-white px-3 text-sm font-semibold hover:border-[#3159ff] hover:text-[#3159ff] focus-visible:outline-2 focus-visible:outline-[#3159ff]">
      <Eye aria-hidden="true" className="size-4 shrink-0" />View document
    </button>
    {open && <DocumentDialog href={leaveDocumentHref(organizationId, requestId)} onClose={() => {
      setOpen(false)
      trigger.current?.focus()
    }} onReplace={onReplace} />}
  </>
}

function DocumentDialog({ href, onClose, onReplace }: { href: string; onClose: () => void; onReplace?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { dialog.current?.showModal() }, [])

  return <dialog ref={dialog} aria-labelledby={titleId} onClose={event => {
    event.stopPropagation()
    onClose()
    if (event.currentTarget.returnValue === 'replace') onReplace?.()
  }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto rounded-xl border border-[#111111]/15 bg-[#f6f6f3] p-0 text-[#111111] shadow-xl backdrop:bg-[#111111]/50">
    <header className="flex items-center justify-between gap-3 border-b border-[#111111]/15 px-5 py-3">
      <h2 id={titleId} className="text-xl font-semibold">Supporting document</h2>
      <button type="button" aria-label="Close document preview" onClick={() => dialog.current?.close()}
        className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-black/5">
        <X aria-hidden="true" className="size-5" />
      </button>
    </header>
    <div className="px-5 pb-5">
      <AttachmentPreview href={href} label="document" showHeading={false} />
    </div>
    {onReplace && <footer className="flex justify-end border-t border-[#111111]/15 px-5 py-3">
      <button type="button" onClick={() => dialog.current?.close('replace')}
        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#111111]/20 bg-white px-3 text-sm font-semibold hover:border-[#3159ff] hover:text-[#3159ff]">
        <Paperclip aria-hidden="true" className="size-4" />Replace document
      </button>
    </footer>}
  </dialog>
}
