import 'server-only'

import { getEmployeeDownloadFolder, payslipPeriod } from '@/features/employee/lib/download-catalog'
import { uuidPattern } from '@/features/employee/lib/request-contract'
import { createClient } from './server'

const bucket = 'employee-downloads'
const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const missing = 'This file is unavailable. Contact HR if you need a copy.'
const denied = 'You do not have access to this file.'
const unavailable = 'The file could not be downloaded right now. Try again.'

function downloadError(status: number, message: string) {
  return Response.json({ message }, { status, headers: privateHeaders })
}

export async function downloadEmployeeFile(organizationId: string, fileName: string) {
  const folder = getEmployeeDownloadFolder(fileName)
  if (!uuidPattern.test(organizationId) || !folder) return downloadError(404, missing)

  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError?.name === 'AuthRetryableFetchError' || (authError?.status ?? 0) >= 500) {
      return downloadError(503, unavailable)
    }
    if (authError || !user) return downloadError(401, 'Sign in again to download this file.')

    const { data: membership, error: accessError } = await supabase.from('organization_memberships')
      .select('organization_id')
      .eq('organization_id', organizationId)
      .eq('user_id', user.id)
      .eq('workspace_role', 'Employee')
      .eq('state', 'Active')
      .maybeSingle()

    if (accessError) return accessError.code === '42501' ? downloadError(403, denied) : downloadError(503, unavailable)
    if (!membership) return downloadError(403, denied)

    const path = `${membership.organization_id}/${user.id}/${folder}/${fileName}`
    const { data: file, error } = await supabase.storage.from(bucket).download(path, {}, { cache: 'no-store' })
    if (error) {
      // The Storage API can return HTTP 400 with the real status in its JSON body.
      const status = Number(error.statusCode) || error.status
      const code = 'code' in error ? error.code : error.statusCode
      if (status === 401 || status === 403 || code === 'AccessDenied') return downloadError(403, denied)
      if (status === 404 || code === 'NoSuchKey' || code === 'NoSuchBucket') return downloadError(404, missing)
      return downloadError(503, unavailable)
    }
    if (!file || await file.slice(0, 5).text() !== '%PDF-') return downloadError(404, missing)

    return new Response(file, {
      headers: {
        ...privateHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
      },
    })
  } catch {
    return downloadError(503, unavailable)
  }
}

export async function getEmployeePayslips(organizationId: string, userId: string) {
  try {
    const supabase = await createClient()
    const storage = supabase.storage.from(bucket)
    const path = `${organizationId}/${userId}/released-payslips`
    const limit = 100
    const files: { fileName: string; title: string }[] = []

    for (let offset = 0; ; offset += limit) {
      const { data, error } = await storage.list(path, {
        limit, offset, sortBy: { column: 'name', order: 'desc' },
      })
      if (error) return null

      for (const entry of data) {
        const period = payslipPeriod(entry.name)
        if (entry.id && period) files.push({ fileName: entry.name, title: period })
      }
      if (data.length < limit) return files
    }
  } catch {
    return null
  }
}
