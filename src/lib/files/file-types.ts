export const requestAttachmentMaxBytes = 3 * 1024 * 1024
export const workspaceDocumentMaxBytes = 10 * 1024 * 1024

type FormatSpec = {
  extensions: readonly string[]
  mimeAliases?: readonly string[]
  matches: (bytes: Uint8Array) => boolean
}

function startsWithBytes(bytes: Uint8Array, prefix: readonly number[], offset = 0) {
  if (bytes.length < offset + prefix.length) return false
  return prefix.every((value, index) => bytes[offset + index] === value)
}

function containsAscii(bytes: Uint8Array, text: string) {
  if (bytes.length < text.length) return false
  const needle = new TextEncoder().encode(text)
  const limit = bytes.length - needle.length
  outer: for (let i = 0; i <= limit; i += 1) {
    if (bytes[i] !== needle[0]) continue
    for (let j = 1; j < needle.length; j += 1) {
      if (bytes[i + j] !== needle[j]) continue outer
    }
    return true
  }
  return false
}

const ole2Header = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const
const zipHeader = [0x50, 0x4b, 0x03, 0x04] as const
const heicBrands = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'])

function matchesHeic(bytes: Uint8Array) {
  if (bytes.length < 12) return false
  // ISO BMFF box header: 4-byte size + 'ftyp' + 4-byte major brand (+ optional compatible brands)
  if (!startsWithBytes(bytes, [0x66, 0x74, 0x79, 0x70], 4)) return false
  const decoder = new TextDecoder('ascii')
  const majorBrand = decoder.decode(bytes.subarray(8, 12))
  if (heicBrands.has(majorBrand)) return true
  const boxSize = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0
  const end = Math.min(bytes.length, boxSize >= 16 ? boxSize : 64)
  for (let offset = 16; offset + 4 <= end; offset += 4) {
    if (heicBrands.has(decoder.decode(bytes.subarray(offset, offset + 4)))) return true
  }
  return false
}

function matchesOpenXml(bytes: Uint8Array, folderPrefix: 'word/' | 'xl/') {
  return (
    startsWithBytes(bytes, zipHeader) &&
    containsAscii(bytes, '[Content_Types].xml') &&
    containsAscii(bytes, folderPrefix)
  )
}

export const fileFormats = {
  'application/pdf': {
    extensions: ['pdf'],
    matches: bytes => startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]),
  },
  'image/jpeg': {
    extensions: ['jpg', 'jpeg'],
    matches: bytes => startsWithBytes(bytes, [0xff, 0xd8, 0xff]),
  },
  'image/png': {
    extensions: ['png'],
    matches: bytes => startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  'image/webp': {
    extensions: ['webp'],
    matches: bytes =>
      startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46], 0) &&
      startsWithBytes(bytes, [0x57, 0x45, 0x42, 0x50], 8),
  },
  'image/heic': {
    extensions: ['heic'],
    mimeAliases: ['image/heif'],
    matches: matchesHeic,
  },
  'application/msword': {
    extensions: ['doc'],
    matches: bytes => startsWithBytes(bytes, ole2Header),
  },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    extensions: ['docx'],
    matches: bytes => matchesOpenXml(bytes, 'word/'),
  },
  'application/vnd.ms-excel': {
    extensions: ['xls'],
    matches: bytes => startsWithBytes(bytes, ole2Header),
  },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    extensions: ['xlsx'],
    matches: bytes => matchesOpenXml(bytes, 'xl/'),
  },
} satisfies Record<string, FormatSpec>

export type AllowedFileContentType = keyof typeof fileFormats

export const fileRuleSets = {
  requestAttachment: {
    maxBytes: requestAttachmentMaxBytes,
    maxSizeLabel: '3 MB',
    allowedLabel: 'PDF, JPG, or PNG',
    types: ['application/pdf', 'image/jpeg', 'image/png'] as const,
  },
  workspaceDocument: {
    maxBytes: workspaceDocumentMaxBytes,
    maxSizeLabel: '10 MB',
    allowedLabel: 'PDF, PNG, JPG, WEBP, HEIC, DOC, DOCX, XLS, or XLSX',
    types: [
      'application/pdf',
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/heic',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ] as const,
  },
} as const

export type FileRuleSetName = keyof typeof fileRuleSets
export type RuleSetContentType<R extends FileRuleSetName> = (typeof fileRuleSets)[R]['types'][number]
export type RequestAttachmentContentType = RuleSetContentType<'requestAttachment'>
export type WorkspaceDocumentContentType = RuleSetContentType<'workspaceDocument'>

export function fileAccept(ruleSet: FileRuleSetName) {
  return fileRuleSets[ruleSet].types
    .flatMap(type => {
      const spec = fileFormats[type] as FormatSpec
      const mimes = [type, ...(spec.mimeAliases ?? [])]
      const extensions = spec.extensions.map(extension => '.' + extension)
      return [...mimes, ...extensions]
    })
    .join(',')
}

export const requestAttachmentAccept = fileAccept('requestAttachment')
export const workspaceDocumentAccept = fileAccept('workspaceDocument')

export function isAllowedContentType<R extends FileRuleSetName>(
  value: string,
  ruleSet: R,
): value is RuleSetContentType<R> {
  return (fileRuleSets[ruleSet].types as readonly string[]).includes(value)
}

export function readUploadFile<R extends FileRuleSetName>(
  value: FormDataEntryValue | null,
  ruleSet: R,
  label = 'file',
): { file: File; contentType: RuleSetContentType<R> } | { error: string } {
  const rules = fileRuleSets[ruleSet]
  if (!(value instanceof File) || !value.name) return { error: `Attach a supporting ${label}.` }
  if (!value.size) return { error: `The ${label} is empty. Choose another file.` }
  if (value.size > rules.maxBytes) {
    return { error: `Choose a ${label} that is ${rules.maxSizeLabel} or smaller.` }
  }

  const dot = value.name.lastIndexOf('.')
  const extension = dot > 0 ? value.name.slice(dot + 1).toLowerCase() : ''
  const matchedType = (rules.types as readonly RuleSetContentType<R>[]).find(type =>
    (fileFormats[type].extensions as readonly string[]).includes(extension),
  )

  if (!matchedType) {
    return { error: `Choose a ${rules.allowedLabel} ${label}.` }
  }

  const spec = fileFormats[matchedType] as FormatSpec
  const allowedMimes = new Set<string>([matchedType, ...(spec.mimeAliases ?? [])])
  if (value.type && value.type !== 'application/octet-stream' && !allowedMimes.has(value.type)) {
    return { error: `Choose a ${rules.allowedLabel} ${label}.` }
  }

  return { file: value, contentType: matchedType }
}

export function fileSignatureMatches(contentType: AllowedFileContentType, bytes: Uint8Array) {
  return fileFormats[contentType].matches(bytes)
}

export function safeDownloadFileName(contentType: AllowedFileContentType, baseName = 'file') {
  const extension = fileFormats[contentType].extensions[0]
  const sanitized = baseName
    .replaceAll(/[^a-zA-Z0-9._-]+/g, '-')
    .replaceAll(/\.+/g, '.')
    .replace(/^[.-]+|[.-]+$/g, '')
  const stem = sanitized || 'file'
  const lower = stem.toLowerCase()
  const hasMatchingExtension = (fileFormats[contentType].extensions as readonly string[]).some(ext =>
    lower.endsWith('.' + ext),
  )
  return hasMatchingExtension ? stem : `${stem}.${extension}`
}
