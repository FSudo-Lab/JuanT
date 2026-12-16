import { downloadRequestAttachment } from '@/lib/supabase/request-attachments'

export async function GET(_request: Request, { params }: {
  params: Promise<{ organizationId: string; requestId: string }>
}) {
  const { organizationId, requestId } = await params
  return downloadRequestAttachment(organizationId, requestId, 'reimbursement')
}
