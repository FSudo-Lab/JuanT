'use client'

import { useEffect, useState } from 'react'
import type { RequestAttachmentContentType } from '@/lib/files/file-types'

export type SelectedDocument = { file: File; contentType: RequestAttachmentContentType }

export function SelectedDocumentPreview({ selection }: { selection: SelectedDocument }) {
  const { file, contentType } = selection
  const [preview, setPreview] = useState<{ selection: SelectedDocument; url: string } | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(new Blob([file], { type: contentType }))
    setPreview({ selection, url })
    return () => URL.revokeObjectURL(url)
  }, [file, contentType, selection])

  if (!preview || preview.selection !== selection) return null

  return <div className="overflow-hidden rounded-lg border border-[#111111]/15 bg-white">
    {contentType === 'application/pdf'
      ? <object data={preview.url} type="application/pdf" aria-label="Selected PDF preview" className="block h-64 w-full">
        <a href={preview.url} target="_blank" rel="noopener noreferrer" className="m-3 inline-flex min-h-10 items-center text-[#3159ff] underline">Open PDF preview</a>
      </object>
      // The selected file is a temporary browser URL, so image optimization does not apply.
      : <img src={preview.url} alt="Selected document preview" className="mx-auto block max-h-64 max-w-full object-contain" />}
  </div>
}
