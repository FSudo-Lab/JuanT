'use client'

import { useState, useTransition } from 'react'
import { Panel } from '@/components/dashboard/primitives'
import { saveLegalDocument } from './actions'
import { formatLegalDate, legalTitles, type LegalDocument, type LegalType } from './types'
import { LegalText } from './legal-text'

function DocumentEditor({ type, document }: { type: LegalType; document?: LegalDocument }) {
  const [content, setContent] = useState(document?.content ?? '')
  const [updatedAt, setUpdatedAt] = useState(document?.updated_at)
  const [feedback, setFeedback] = useState('')
  const [pending, startTransition] = useTransition()

  function save() {
    setFeedback('')
    startTransition(async () => {
      try {
        const result = await saveLegalDocument(type, content)
        if (result.updatedAt) {
          setUpdatedAt(result.updatedAt)
          setFeedback('Document published.')
        } else setFeedback(result.error ?? 'Could not save the document.')
      } catch {
        setFeedback('Could not save the document. Try again.')
      }
    })
  }

  return (
    <form onSubmit={(event) => { event.preventDefault(); save() }} className="min-w-0 space-y-3 p-4 @md:p-6">
      <label htmlFor={type} className="block text-base font-semibold">{legalTitles[type]}</label>
      <p className="text-xs text-[#111111]/60">{updatedAt ? 'Last updated ' + formatLegalDate(updatedAt) : 'Not published yet'}</p>
      <textarea id={type} rows={12} required maxLength={50000} disabled={pending} value={content} onChange={(event) => setContent(event.target.value)} className="w-full resize-y rounded-lg border border-[#111111]/20 bg-white p-3 text-sm leading-relaxed focus-visible:outline-2 focus-visible:outline-[#3159ff]" />
      <p className="text-xs text-[#111111]/70">Formatting: # Heading, **bold**, - bullet, 1. numbered item, [link text](https://example.com).</p>
      <details className="rounded-lg border border-[#111111]/15 p-3">
        <summary className="cursor-pointer text-sm font-semibold">Preview</summary>
        <div className="mt-3"><LegalText content={content} /></div>
      </details>
      <button disabled={pending || !content.trim()} className="min-h-11 rounded-lg bg-[#3159ff] px-4 text-sm font-semibold text-white disabled:opacity-50">{pending ? 'Saving…' : 'Save and publish'}</button>
      {feedback && <p role="status" className="text-sm">{feedback}</p>}
    </form>
  )
}

export function LegalSettings({ documents }: { documents: LegalDocument[] | null }) {
  return (
    <Panel title="Legal documents" description="Publish the approved platform-wide Privacy Policy and Terms & Conditions. Saved changes are visible immediately.">
      {documents === null ? <p className="p-4 text-sm" role="status">Legal documents could not be loaded. Reload this page to try again.</p> : (
        <div className="grid divide-y divide-[#111111]/15">
          <DocumentEditor type="privacy" document={documents.find((document) => document.document_type === 'privacy')} />
          <DocumentEditor type="terms" document={documents.find((document) => document.document_type === 'terms')} />
        </div>
      )}
    </Panel>
  )
}
