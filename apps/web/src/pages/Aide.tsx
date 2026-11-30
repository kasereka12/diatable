import { useState } from 'react'
import { useScrollReveal } from '../hooks/useScrollReveal'
import SectionHeader from '../components/ui/SectionHeader'
import { Link } from 'react-router-dom'
import { Search, ShoppingBag, ChefHat, CreditCard, User, MessageCircle, ChevronDown, ChevronUp, Mail, Phone, ArrowRight, LifeBuoy } from 'lucide-react'
import PageHero from '../components/ui/PageHero'
import { FAQ_CATEGORIES, FAQS, type FaqEntry } from '../data/faq'

const CATEGORY_ICONS: Record<string, typeof ShoppingBag> = {
  commander: ShoppingBag,
  vendeurs:  ChefHat,
  paiement:  CreditCard,
  compte:    User,
}
const CATEGORIES = FAQ_CATEGORIES.map(c => ({ ...c, Icon: CATEGORY_ICONS[c.id] }))

function FAQList({ items }: { items: FaqEntry[] }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="space-y-3">
      {items.map((faq, i) => (
        <div key={i} className="bg-white rounded-xl border border-black/[0.06] overflow-hidden">
          <button
            onClick={() => setOpen(open === i ? null : i)}
            className="w-full text-left px-5 py-4 flex items-center justify-between gap-3"
          >
            <span className="font-medium text-dark text-sm">{faq.q}</span>
            {open === i
              ? <ChevronUp size={16} className="text-muted flex-shrink-0" />
              : <ChevronDown size={16} className="text-muted flex-shrink-0" />}
          </button>
          {open === i && (
            <div className="px-5 pb-4 text-dark/60 text-sm leading-relaxed border-t border-black/[0.05] pt-4">
              {faq.a}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function Aide() {
  const ref = useScrollReveal()
  const [activeCategory, setActiveCategory] = useState('commander')
  const [search, setSearch] = useState('')

  const allFaqs = Object.values(FAQS).flat()
  const filteredFaqs = search.trim()
    ? allFaqs.filter(f => f.q.toLowerCase().includes(search.toLowerCase()) || f.a.toLowerCase().includes(search.toLowerCase()))
    : FAQS[activeCategory]

  return (
    <div ref={ref}>
      <PageHero variant="tall" icon={LifeBuoy} eyebrow="Support"
        title={<>Aide &amp; <em style={{ color: '#f4a828', fontStyle: 'italic' }}>Support</em></>}>
        <div className="relative max-w-xl">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/70" aria-hidden="true" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cherchez une question…"
            aria-label="Cherchez une question"
            className="w-full bg-white/15 border border-white/25 rounded-2xl pl-11 pr-5 py-3.5 text-white placeholder:text-white/70 text-sm focus:outline-none focus:border-white/60 transition-all"
          />
        </div>
      </PageHero>

      {/* FAQ */}
      <section className="bg-cream py-24">
        <div className="max-w-4xl mx-auto px-6">
          {!search.trim() && (
            <>
              <SectionHeader label="Centre d'aide" title="Questions <em>fréquentes</em>" />
              {/* Category tabs */}
              <div className="flex flex-wrap gap-3 mb-10" data-reveal>
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-200
                      ${activeCategory === cat.id
                        ? 'bg-gold text-dark shadow-md'
                        : 'bg-white text-dark/60 border border-black/10 hover:border-gold/30 hover:text-gold'}`}
                  >
                    <cat.Icon size={15} />
                    {cat.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {search.trim() && (
            <div className="mb-8">
              <p className="text-muted text-sm">
                {filteredFaqs.length} résultat{filteredFaqs.length !== 1 ? 's' : ''} pour <strong className="text-dark">"{search}"</strong>
              </p>
            </div>
          )}

          <FAQList items={filteredFaqs} />

          {search.trim() && filteredFaqs.length === 0 && (
            <div className="text-center py-12">
              <p className="text-muted mb-4">Aucun résultat trouvé. Contactez-nous directement.</p>
              <Link to="/contact" className="btn btn-gold">Nous contacter <ArrowRight size={15} /></Link>
            </div>
          )}
        </div>
      </section>

      {/* Contact rapide */}
      <section className="bg-dark2 py-24">
        <div className="max-w-4xl mx-auto px-6" ref={useScrollReveal()}>
          <SectionHeader label="Besoin d'aide" title="Contactez <em>notre équipe</em>" light />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              { Icon: MessageCircle, title: 'WhatsApp', val: '+212 6 00 00 00 00', cta: 'Écrire sur WhatsApp', href: '#' },
              { Icon: Mail,          title: 'Email',    val: 'hello@datable.ma',   cta: 'Envoyer un email',  href: 'mailto:hello@datable.ma' },
              { Icon: Phone,         title: 'Téléphone', val: '+212 5 22 00 00 00', cta: 'Appeler',          href: 'tel:+212522000000' },
            ].map((c, i) => (
              <div key={c.title} data-reveal data-delay={`${i * 0.1}s`}
                className="bg-white/[0.03] border border-white/[0.07] rounded-2xl p-7 text-center hover:bg-gold/[0.05] hover:border-gold/20 transition-all duration-300">
                <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center mx-auto mb-4">
                  <c.Icon size={24} className="text-gold" />
                </div>
                <div className="font-serif font-bold text-white text-base mb-1">{c.title}</div>
                <div className="text-muted text-sm mb-4">{c.val}</div>
                <a href={c.href}
                  className="inline-block text-xs font-semibold text-gold border border-gold/30 px-4 py-2 rounded-full
                             hover:bg-gold hover:text-dark transition-all duration-200">
                  {c.cta}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-cream py-20 text-center" ref={useScrollReveal()}>
        <div className="max-w-xl mx-auto px-6" data-reveal>
          <h2 className="font-serif text-2xl font-bold text-dark mb-3">Pas encore trouvé votre réponse ?</h2>
          <p className="text-muted text-sm mb-6">Notre équipe répond dans les 24h en jours ouvrés.</p>
          <Link to="/contact" className="btn btn-gold">
            Formulaire de contact <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  )
}
