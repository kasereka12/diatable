import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CreditCard, Plus, Search, ShoppingBag, Store, UserRound, type LucideIcon } from 'lucide-react'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { FAQ_CATEGORIES, FAQS, type FaqEntry } from '../data/faq'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'
const WHATSAPP = '+21276184141'
const TOPIC_ICONS: Record<string, LucideIcon> = { commander: ShoppingBag, vendeurs: Store, paiement: CreditCard, compte: UserRound }

/** One question, opened and closed in place. */
function Question({ faq, open, onToggle }: { faq: FaqEntry; open: boolean; onToggle: () => void }) {
  return (
    <div className="border-b last:border-b-0" style={{ borderColor: '#ece3d6' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-start justify-between gap-6 py-5 text-left">
        <span className="text-lg font-bold leading-snug">{faq.q}</span>
        <span className="mt-0.5 flex-none w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300" style={{ color: open ? '#fff' : TERRA, backgroundColor: open ? TERRA : '#f6e6da', transform: open ? 'rotate(45deg)' : 'none' }}><Plus size={18} /></span>
      </button>
      <div className="grid transition-[grid-template-rows] duration-300 ease-out" style={{ gridTemplateRows: open ? '1fr' : '0fr' }}>
        <div className="overflow-hidden">
          <p className="pb-6 -mt-1 pr-12 text-base leading-[1.7] max-w-3xl" style={{ color: '#4a3f38' }}>{faq.a}</p>
        </div>
      </div>
    </div>
  )
}

/**
 * Help centre, editorial direction: a large question and a search field,
 * four large topic cards, the questions of the chosen topic (or the search
 * results) as an accordion, then a dark "not found?" block.
 */
export default function Aide() {
  const ref = useScrollReveal()
  const [topic, setTopic] = useState<string>(FAQ_CATEGORIES[0].id)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<number | null>(0)

  const all = Object.values(FAQS).flat()
  const q = search.trim().toLowerCase()
  const items = q ? all.filter(f => f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)) : FAQS[topic] ?? []
  const pick = (id: string) => { setTopic(id); setSearch(''); setOpen(0); document.getElementById('questions')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const tones = [
    { bg: TERRA, fg: '#fff', sub: '#fbe3d6', border: 'transparent' },
    { bg: '#fffdf9', fg: INK, sub: '#4a3f38', border: '#e8dfd2' },
    { bg: '#fffdf9', fg: INK, sub: '#4a3f38', border: '#e8dfd2' },
    { bg: INK, fg: '#fff', sub: '#d8c9bf', border: 'transparent' },
  ]

  return (
    <div ref={ref} style={{ backgroundColor: PAPER, color: INK }}>
      <section className="max-w-4xl mx-auto px-6 pt-36 md:pt-44 pb-10 flex flex-col items-center gap-6 text-center" data-reveal>
        <h1 className="font-serif font-black leading-none tracking-[-0.02em]" style={{ fontSize: 'clamp(2.6rem, 5vw, 4.2rem)' }}>Aide</h1>
        <p className="-mt-2 text-lg" style={{ color: '#4a3f38' }}>Trouvez une réponse ou contactez-nous.</p>
        <label className="w-full max-w-2xl flex items-center gap-3 rounded-full border-[1.5px] pl-6 pr-2 py-2 bg-[#fffdf9] focus-within:border-[#1f1a17]" style={{ borderColor: '#d9cfc2' }}>
          <Search size={20} style={{ color: '#6b5d54' }} aria-hidden="true" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setOpen(0) }}
            placeholder="Rechercher une question"
            aria-label="Rechercher une question"
            className="flex-1 bg-transparent outline-none text-[17px] py-2.5"
          />
          <button type="button" onClick={() => document.getElementById('questions')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="rounded-full px-5 py-3 font-extrabold text-white" style={{ backgroundColor: INK }}>Rechercher</button>
        </label>
      </section>

      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-4 pb-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FAQ_CATEGORIES.map((c, i) => {
          const tone = tones[i % tones.length]
          const active = !q && topic === c.id
          const Icon = TOPIC_ICONS[c.id] ?? ShoppingBag
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c.id)}
              aria-pressed={active}
              data-reveal data-delay={`${i * 0.06}s`}
              className="text-left rounded-[26px] p-6 min-h-[180px] flex flex-col justify-between gap-6 border transition-transform hover:-translate-y-1"
              style={{ backgroundColor: tone.bg, color: tone.fg, borderColor: tone.border, outline: active ? `3px solid ${TERRA}` : 'none', outlineOffset: 3 }}
            >
              <span className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: tone.fg === '#fff' ? 'rgba(255,255,255,0.14)' : '#f6e6da', color: tone.fg === '#fff' ? '#fff' : TERRA }}><Icon size={22} strokeWidth={1.8} /></span>
              <span>
                <span className="block font-serif text-[26px] font-extrabold leading-tight">{c.label}</span>
                <span className="text-[15px]" style={{ color: tone.sub }}>{(FAQS[c.id] ?? []).length} questions</span>
              </span>
            </button>
          )
        })}
      </section>

      <section id="questions" className="max-w-4xl mx-auto px-6 pb-16 scroll-mt-28">
        <h2 className="font-serif font-black text-4xl mb-5">
          {q ? `${items.length} résultat${items.length !== 1 ? 's' : ''} pour « ${search.trim()} »` : FAQ_CATEGORIES.find(c => c.id === topic)?.label}
        </h2>
        {items.length > 0 ? (
          <div className="rounded-[26px] px-7" style={{ backgroundColor: '#fffdf9', border: '1px solid #e8dfd2' }}>
            {items.map((f, i) => <Question key={f.q} faq={f} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />)}
          </div>
        ) : (
          <p className="text-lg" style={{ color: '#4a3f38' }}>Aucune question ne correspond à votre recherche.</p>
        )}
      </section>

      <section className="max-w-4xl mx-auto px-6 pb-24">
        <div className="rounded-[30px] px-8 py-8 flex flex-wrap items-center justify-between gap-5" style={{ backgroundColor: INK, color: '#fff' }} data-reveal>
          <div>
            <span className="block font-serif text-[26px] font-extrabold">Besoin d’aide supplémentaire ?</span>
            <span style={{ color: '#d8c9bf' }}>Nous répondons en général sous 24 h, du lundi au vendredi.</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/contact" className="rounded-full px-6 py-3.5 font-extrabold" style={{ backgroundColor: PAPER, color: INK }}>Écrire au support</Link>
            <a href={`https://wa.me/${WHATSAPP.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="rounded-full px-6 py-3.5 font-extrabold border-[1.5px] border-white/50 text-white hover:bg-white/10">WhatsApp</a>
          </div>
        </div>
      </section>
    </div>
  )
}
