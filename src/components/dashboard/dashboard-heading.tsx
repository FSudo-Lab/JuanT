export function DashboardHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <header>
      <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#3159ff]">{eyebrow}</p>
      <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-[0.94] tracking-[-0.08em] [overflow-wrap:anywhere] @md:text-6xl @2xl:text-8xl">{title}</h1>
      <p className="mt-6 max-w-xl text-base leading-relaxed text-[#111111]/60">{description}</p>
    </header>
  )
}
