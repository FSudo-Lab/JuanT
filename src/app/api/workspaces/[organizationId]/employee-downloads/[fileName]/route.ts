import { downloadEmployeeFile } from '@/lib/supabase/employee-downloads'

export async function GET(_request: Request, { params }: {
  params: Promise<{ organizationId: string; fileName: string }>
}) {
  const { organizationId, fileName } = await params
  return downloadEmployeeFile(organizationId, fileName)
}
