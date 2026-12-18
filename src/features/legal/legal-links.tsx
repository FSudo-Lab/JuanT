'use client'

import { useId, useRef, useState } from 'react'
import { loadLegalDocuments } from './actions'
import { formatLegalDate, legalTitles, type LegalDocument, type LegalType } from './types'
import { LegalText } from './legal-text'

export function LegalLinks() {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [type, setType] = useState<LegalType>('privacy')
  const [documents, setDocuments] = useState<LegalDocument[] | null>(null)
  const [loading, setLoading] = useState(false)
  const request = useRef(0)
  const document = documents?.find((item) => item.document_type === type)

  async function open(next: LegalType) {
    const current = ++request.current
    setType(next)
    setLoading(true)
    setDocuments(null)
    dialog.current?.showModal()
    try {
      const result = await loadLegalDocuments()
      if (current === request.current) setDocuments(result)
    } catch {
      if (current === request.current) setDocuments(null)
    } finally {
      if (current === request.current) setLoading(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm font-medium normal-case tracking-normal">
      {(Object.keys(legalTitles) as LegalType[]).map((key) => (
        <button key={key} type="button" onClick={() => void open(key)} className="min-h-11 underline underline-offset-4 hover:text-[#3159ff]">{legalTitles[key]}</button>
      ))}
      <dialog ref={dialog} aria-labelledby={titleId} className="m-auto max-h-[85dvh] w-[min(92vw,44rem)] overflow-y-auto rounded-xl border border-[#111111]/15 bg-[#f6f6f3] p-0 text-[#111111] backdrop:bg-[#111111]/50">
        <header className="flex items-start justify-between gap-4 border-b border-[#111111]/15 p-5 sm:p-6">
          <div>
            <h2 id={titleId} className="text-xl font-semibold">{legalTitles[type]}</h2>
            {document && !loading && <p className="mt-2 text-xs">Last updated {formatLegalDate(document.updated_at)}</p>}
          </div>
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className="min-h-11 rounded-lg border border-[#111111]/20 px-4 text-sm font-semibold">Close</button>
        </header>
        <div className="p-5 sm:p-6">
          {loading ? <p role="status">Loading document…</p> : documents === null ? <p role="status">This document is temporarily unavailable. Please try again.</p> : document ? <LegalText content={document.content} /> : <p>This document has not been published yet.</p>}
        </div>
      </dialog>
    </div>
  )
}
