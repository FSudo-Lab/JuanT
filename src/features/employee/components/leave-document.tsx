'use client'

import { useActionState, useEffect, useId, useRef, useState } from 'react'
import { FileText, Paperclip, X } from 'lucide-react'
import type { EmployeeRequest } from '@/lib/supabase/employee-requests'
import { updateLeaveDocument } from '../actions'
import { readUploadFile, requestAttachmentAccept } from '@/lib/files/file-types'
import type { RequestState } from '../lib/request-contract'
import { SelectedDocumentPreview, type SelectedDocument } from './selected-document-preview'
import { LeaveDocumentView } from './leave-document-view'

export function LeaveDocument({ organizationId, request }: {
  organizationId: string
  request: Pick<EmployeeRequest, 'id' | 'status' | 'has_leave_document' | 'leave_document_requested_at'>
}) {
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const attached = Boolean(request.has_leave_document || saved)
  const title = attached ? 'Replace document' : 'Add document'

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    {!attached && request.leave_document_requested_at && <p className="w-full text-sm font-semibold text-[#9a3412]" role="status">
      HR requested a supporting document for this leave request. Add it to continue approval.
    </p>}
    {attached && <LeaveDocumentView organizationId={organizationId} requestId={request.id} triggerRef={trigger}
      onReplace={request.status === 'Pending' ? () => setOpen(true) : undefined} />}
    {!attached && request.has_leave_document === null && <span className="text-[#111111]/65">Document unavailable</span>}
    {!attached && request.has_leave_document !== null && request.status !== 'Pending' &&
      <span className="text-[#111111]/65">No attachment</span>}
    {!attached && request.status === 'Pending' && <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#111111]/20 bg-white px-3 text-sm font-semibold hover:border-[#3159ff] hover:text-[#3159ff] focus-visible:outline-2 focus-visible:outline-[#3159ff]">
      <Paperclip aria-hidden="true" className="size-4 shrink-0" />{title}
    </button>}
    <span role="status" className="sr-only">{saved ? 'Supporting document saved.' : ''}</span>
    {open && <LeaveDocumentDialog organizationId={organizationId} requestId={request.id} title={title}
      close={close} onSave={() => { setSaved(true); close() }} />}
  </div>
}

function LeaveDocumentDialog({ organizationId, requestId, title, close, onSave }: {
  organizationId: string; requestId: string; title: string; close: () => void; onSave: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const [fileName, setFileName] = useState('')
  const [fileError, setFileError] = useState('')
  const [selection, setSelection] = useState<SelectedDocument | null>(null)
  const [state, action, pending] = useActionState(async (previous: RequestState, form: FormData) => {
    const result = await updateLeaveDocument(organizationId, requestId, previous, form)
    if (result.id) {
      dialog.current?.close()
      onSave()
    }
    return result
  }, { message: '' })
  useEffect(() => { dialog.current?.showModal() }, [])

  function dismiss() {
    dialog.current?.close()
    close()
  }

  return <dialog ref={dialog} aria-labelledby={id + '-title'} aria-describedby={id + '-help'}
    onCancel={event => { event.preventDefault(); if (!pending) dismiss() }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-[#111111]/15 bg-[#f6f6f3] p-0 text-[#111111] shadow-xl backdrop:bg-[#111111]/50">
    <header className="flex items-center justify-between gap-3 border-b border-[#111111]/15 px-5 py-4">
      <h2 id={id + '-title'} className="text-xl font-semibold">{title}</h2>
      <button type="button" aria-label="Close document dialog" disabled={pending} onClick={dismiss}
        className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-black/5 disabled:opacity-50">
        <X aria-hidden="true" className="size-5" />
      </button>
    </header>
    <form action={action} onReset={event => event.preventDefault()}>
      <div className="space-y-3 p-5">
        <input ref={input} type="file" name="supporting_document" accept={requestAttachmentAccept} hidden disabled={pending}
          onChange={event => {
            const file = event.currentTarget.files?.[0]
            const result = file ? readUploadFile(file, 'requestAttachment', 'document') : null
            setFileName(file?.name ?? '')
            setFileError(result && 'error' in result ? result.error : '')
            setSelection(result && 'file' in result ? result : null)
          }} />
        <button type="button" disabled={pending} onClick={() => input.current?.click()} aria-describedby={id + '-help'}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed border-[#111111]/30 bg-white p-4 text-left hover:border-[#3159ff] focus-visible:outline-2 focus-visible:outline-[#3159ff] disabled:opacity-60">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#3159ff]/10 text-[#3159ff]">
            <FileText aria-hidden="true" className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block break-all font-semibold">{fileName || 'Choose a file'}</span>
            {fileName && <span className="block text-xs text-[#3159ff]">Choose a different file</span>}
          </span>
        </button>
        <p id={id + '-help'} className="text-sm text-[#111111]/65">One PDF, JPG, or PNG up to 3 MB.</p>
        {selection && <SelectedDocumentPreview selection={selection} />}
        {(fileError || state.message) && <p role="alert" className="text-sm text-[#9a3412]">{fileError || state.message}</p>}
      </div>
      <footer className="flex justify-end gap-2 border-t border-[#111111]/15 px-5 py-4">
        <button type="button" onClick={dismiss} disabled={pending} className="min-h-11 rounded-md px-4 font-semibold hover:bg-black/5 disabled:opacity-50">Cancel</button>
        <button type="submit" disabled={pending || !fileName || Boolean(fileError)}
          className="min-h-11 rounded-md bg-[#3159ff] px-4 font-semibold text-white enabled:hover:bg-action-hover disabled:opacity-50">
          {pending ? 'Saving…' : 'Save document'}
        </button>
      </footer>
    </form>
  </dialog>
}
