import type { ReactNode } from 'react'

// Render a limited Markdown format as React elements. Raw HTML is always text.
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part)
    if (link) return <a key={index} href={link[2]} className="text-[#3159ff] underline" target="_blank" rel="noopener noreferrer">{link[1]}</a>
    return part
  })
}

export function LegalText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/)
  const blocks: ReactNode[] = []
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    if (!line.trim()) continue
    const heading = /^#{1,3}\s+(.+)$/.exec(line)
    if (heading) {
      blocks.push(<h3 key={index} className="mt-4 text-lg font-semibold">{inline(heading[1])}</h3>)
      continue
    }
    const listPattern = /^[-*]\s+(.+)$/.test(line) ? /^[-*]\s+(.+)$/ : /^\d+\.\s+(.+)$/
    if (listPattern.test(line)) {
      const start = index
      const items: ReactNode[] = []
      while (index < lines.length && listPattern.test(lines[index])) {
        items.push(<li key={index}>{inline(lines[index].match(listPattern)![1])}</li>)
        index++
      }
      index--
      const List = /^\d/.test(line) ? 'ol' : 'ul'
      blocks.push(<List key={start} className={List === 'ol' ? 'list-decimal pl-6' : 'list-disc pl-6'}>{items}</List>)
      continue
    }
    blocks.push(<p key={index}>{inline(line)}</p>)
  }
  return <div className="space-y-3 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{blocks}</div>
}
