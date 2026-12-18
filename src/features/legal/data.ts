import { createClient } from '@/lib/supabase/server'
import type { LegalDocument } from './types'

export async function readLegalDocuments(): Promise<LegalDocument[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from('platform_legal_documents')
      .select('document_type, content, updated_at')
    return error ? null : data
  } catch {
    return null
  }
}
