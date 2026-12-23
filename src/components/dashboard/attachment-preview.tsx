'use client'

import { useEffect, useState } from 'react'
import { isAllowedContentType, type RequestAttachmentContentType } from '@/lib/files/file-types'

type Preview = { url: string; type: RequestAttachmentContentType } | { message: string }

export function ReceiptPreview({ href }: { href: string }) {
  return <AttachmentPreview href={href} label="receipt" />
}

export function AttachmentPreview({ href, label, showHeading = true }: {
  href: string; label: 'receipt' | 'document'; showHeading?: boolean
}) {
  const [preview, setPreview] = useState<Preview | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let url: string | undefined

    async function load() {
      try {
        const response = await fetch(href, { signal: controller.signal })
        const type = response.headers.get('Content-Type') ?? ''
        if (!response.ok || !isAllowedContentType(type, 'requestAttachment')) throw new Error('Receipt unavailable')
        if (type === 'application/pdf' && navigator.pdfViewerEnabled === false) {
          setPreview({ message: `This browser cannot preview PDFs. Download the ${label} to review it.` })
          return
        }
        const file = await response.blob()
        if (controller.signal.aborted) return
        url = URL.createObjectURL(file)
        setPreview({ url, type })
      } catch {
        if (!controller.signal.aborted) setPreview({ message: `The ${label} preview could not be loaded.` })
      }
    }

    void load()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [href, label])

  return <>
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      {showHeading && <h3 className="font-semibold">Supporting {label}</h3>}
      <a href={href} className="inline-flex min-h-11 items-center font-semibold text-[#3159ff] underline">Download {label}</a>
    </div>
    {!preview ? <p role="status">Loading {label} preview…</p>
      : 'message' in preview ? <p role="status">{preview.message}</p>
      : preview.type === 'application/pdf'
        ? <iframe src={preview.url} title={`Supporting ${label} PDF`} className="h-[60dvh] w-full border border-[#111111]/15 bg-white" />
        // A local blob URL is only available in the browser.
        : <img src={preview.url} alt={`Supporting ${label}`} className="max-h-[60dvh] w-full border border-[#111111]/15 bg-white object-contain"
            onError={() => setPreview({ message: `The ${label} image could not be displayed.` })} />}
  </>
}
