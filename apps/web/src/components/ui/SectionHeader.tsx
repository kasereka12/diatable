interface Props { label: string; title: string; light?: boolean; centered?: boolean }

// Section heading: the title carries the weight; the label sits under it on
// a short terracotta rule (never above the heading).
export default function SectionHeader({ label, title, light = false, centered = true }: Props) {
  return (
    <div className={`mb-14 md:mb-16 ${centered ? 'text-center' : ''}`} data-reveal>
      <h2
        className="section-title"
        style={{ color: light ? '#ffffff' : '#1f1f1f' }}
        dangerouslySetInnerHTML={{ __html: title }}
      />
      <div className={`flex items-center gap-3 mt-5 ${centered ? 'justify-center' : ''}`}>
        <span className="h-px w-10" style={{ backgroundColor: light ? '#d9722a' : '#a04d12' }} aria-hidden="true" />
        <span className={light ? 'section-label-light' : 'section-label'}>{label}</span>
        {centered && <span className="h-px w-10" style={{ backgroundColor: light ? '#d9722a' : '#a04d12' }} aria-hidden="true" />}
      </div>
    </div>
  )
}
