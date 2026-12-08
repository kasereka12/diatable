import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Minus, Plus, Search } from 'lucide-react'
import { useScrollReveal } from '../hooks/useScrollReveal'
import { FAQ_CATEGORIES, FAQS, type FaqEntry } from '../data/faq'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'
const WHATSAPP = '+21276184141'

/** One question, opened and closed in place. */
function Question({ faq, open, onToggle }: { faq: FaqEntry; open: boolean; onToggle: () => void }) {
  return (
    <div className="border-b last:border-b-0" style={{ borderColor: '#ece3d6' }}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full flex items-start justify-between gap-6 py-5 text-left">
        <span className="text-lg font-bold leading-snug">{faq.q}</span>
        <span className="mt-0.5 flex-none" style={{ color: TERRA }}>{open ? <Minus size={22} /> : <Plus size={22} />}</span>
      </button>
      {open && <p className="pb-6 -mt-1 text-base leading-[1.7] max-w-3xl" style={{ color: '#4a3f38' }}>{faq.a}</p>}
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
        <h1 className="font-serif font-black leading-none tracking-[-0.02em]" style={{ fontSize: 'clamp(2.8rem, 5.5vw, 4.6rem)' }}>
          Comment pouvons-nous <em className="italic font-extrabold" style={{ color: TERRA }}>aider</em> ?
        </h1>
        <label className="w-full max-w-2xl flex items-center gap-3 rounded-full border-[1.5px] pl-6 pr-2 py-2 bg-[#fffdf9] focus-within:border-[#1f1a17]" style={{ borderColor: '#d9cfc2' }}>
          <Search size={20} style={{ color: '#6b5d54' }} aria-hidden="true" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setOpen(0) }}
            placeholder="Livraison, paiement, code de remise…"
            aria-label="Chercher dans l'aide"
            className="flex-1 bg-transparent outline-none text-[17px] py-2.5"
          />
          <button type="button" onClick={() => document.getElementById('questions')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="rounded-full px-5 py-3 font-extrabold text-white" style={{ backgroundColor: INK }}>Chercher</button>
        </label>
      </section>

      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-4 pb-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FAQ_CATEGORIES.map((c, i) => {
          const tone = tones[i % tones.length]
          const active = !q && topic === c.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c.id)}
              aria-pressed={active}
              data-reveal data-delay={`${i * 0.06}s`}
              className="text-left rounded-[26px] p-6 min-h-[150px] flex flex-col justify-between border transition-transform hover:-translate-y-1"
              style={{ backgroundColor: tone.bg, color: tone.fg, borderColor: tone.border, outline: active ? `3px solid ${TERRA}` : 'none', outlineOffset: 3 }}
            >
              <span className="font-serif text-[26px] font-extrabold">{c.label}</span>
              <span className="text-[15px]" style={{ color: tone.sub }}>{(FAQS[c.id] ?? []).length} réponses</span>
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
          <p className="text-lg" style={{ color: '#4a3f38' }}>Aucune réponse ne correspond. Écrivez-nous, on vous répond vite.</p>
        )}
      </section>

      <section className="max-w-4xl mx-auto px-6 pb-24">
        <div className="rounded-[30px] px-8 py-8 flex flex-wrap items-center justify-between gap-5" style={{ backgroundColor: INK, color: '#fff' }} data-reveal>
          <div>
            <span className="block font-serif text-[28px] font-extrabold">Pas trouvé votre réponse ?</span>
            <span style={{ color: '#d8c9bf' }}>Notre équipe répond sous 24 h, du lundi au vendredi.</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/contact" className="rounded-full px-6 py-3.5 font-extrabold" style={{ backgroundColor: PAPER, color: INK }}>Nous écrire</Link>
            <a href={`https://wa.me/${WHATSAPP.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className="rounded-full px-6 py-3.5 font-extrabold border-[1.5px] border-white/50 text-white hover:bg-white/10">WhatsApp</a>
          </div>
        </div>
      </section>
    </div>
  )
}
