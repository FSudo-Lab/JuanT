'use server'

import { createClient } from '@/lib/supabase/server'
import { getAccountAccess } from '@/lib/supabase/workspaces'
import { readLegalDocuments } from './data'
import type { LegalType } from './types'

export async function loadLegalDocuments() {
  return readLegalDocuments()
}

export async function saveLegalDocument(type: LegalType, content: string) {
  const { platformAdmin } = await getAccountAccess()
  if (!platformAdmin) return { error: 'Platform administrator access required.' }
  if ((type !== 'privacy' && type !== 'terms') || typeof content !== 'string' ||
      !content.trim() || content.length > 50000) {
    return { error: 'Enter between 1 and 50,000 characters.' }
  }
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('save_platform_legal_document', {
      p_type: type,
      p_content: content.trim(),
    })
    if (error || !data) return { error: 'Could not save the document. Try again.' }
    return { updatedAt: data as string }
  } catch {
    return { error: 'Could not save the document. Try again.' }
  }
}
