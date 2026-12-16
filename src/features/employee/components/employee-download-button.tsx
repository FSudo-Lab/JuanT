'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'

export function EmployeeDownloadButton({ organizationId, fileName, title }: {
  organizationId: string
  fileName: string
  title: string
}) {
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

  async function download() {
    setPending(true)
    setFeedback(null)

    try {
      const response = await fetch(`/api/workspaces/${encodeURIComponent(organizationId)}/employee-downloads/${encodeURIComponent(fileName)}`, {
        cache: 'no-store',
      })
      if (!response.ok) {
        const result = await response.json().catch(() => null)
        setFeedback({ text: result?.message ?? 'The file could not be downloaded. Try again.', error: true })
        return
      }

      if (response.headers.get('content-type') !== 'application/pdf') {
        setFeedback({ text: 'The server did not return a PDF. Reload the page and try again.', error: true })
        return
      }

      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
      setFeedback({ text: 'Download started.', error: false })
    } catch {
      setFeedback({ text: 'Could not reach the download service. Check your connection and try again.', error: true })
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button type="button" onClick={download} disabled={pending} aria-label={`Download ${title}`}
        className="col-start-2 row-start-1 inline-flex min-h-11 w-36 items-center justify-center gap-2 justify-self-end whitespace-nowrap border border-[#111111]/20 px-3 py-2 text-sm font-semibold hover:border-[#3159ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3159ff] disabled:opacity-50">
        <Download aria-hidden="true" className="size-4 shrink-0" />
        {pending ? 'Preparing…' : 'Download PDF'}
      </button>
      <div className="col-span-full min-h-10 text-right text-sm leading-5 [overflow-wrap:anywhere] @xl:min-h-5">
        {feedback && (
          <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'text-[#9a3412]' : 'text-[#111111]/70'}>
            {feedback.text}
          </p>
        )}
      </div>
    </>
  )
}
