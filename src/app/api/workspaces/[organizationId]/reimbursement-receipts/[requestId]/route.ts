import { downloadReimbursementReceipt } from '@/lib/supabase/reimbursement-receipts'

export async function GET(_request: Request, { params }: {
  params: Promise<{ organizationId: string; requestId: string }>
}) {
  const { organizationId, requestId } = await params
  return downloadReimbursementReceipt(organizationId, requestId)
}
