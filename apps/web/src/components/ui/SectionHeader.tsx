interface Props { label: string; title: string; light?: boolean; centered?: boolean }

// Section heading: just the title. `label` is kept for the callers but not
// shown (no decorative rule + uppercase tag).
export default function SectionHeader({ title, light = false, centered = true }: Props) {
  return (
    <div className={`mb-14 md:mb-16 ${centered ? 'text-center' : ''}`} data-reveal>
      <h2
        className="section-title"
        style={{ color: light ? '#ffffff' : '#1f1f1f' }}
        dangerouslySetInnerHTML={{ __html: title }}
      />
    </div>
  )
}
