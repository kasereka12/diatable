import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FileText } from 'lucide-react'
import { getLegalDoc, LEGAL_DOC_IDS, type LegalDocId } from '@diatable/core'
import PageHero from '../components/ui/PageHero'

/** Route of each legal document. */
export const LEGAL_PATHS: Record<LegalDocId, string> = {
  cgu: '/cgu',
  cgv: '/cgv',
  mentions: '/mentions-legales',
}

const anchor = (i: number) => `article-${i + 1}`
const ucfirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Paragraphs in order, consecutive "- " lines grouped into one list. */
function blocks(body: string[]): (string | string[])[] {
  const out: (string | string[])[] = []
  for (const p of body) {
    const last = out[out.length - 1]
    if (p.startsWith('- ') && Array.isArray(last)) last.push(p.slice(2))
    else if (p.startsWith('- ')) out.push([p.slice(2)])
    else out.push(p)
  }
  return out
}

/**
 * Terms of use, terms of sale and legal notice. Text from @diatable/core
 * (content/legal.ts), the same as in the app; French prevails.
 */
export default function Legal({ doc: id }: { doc: LegalDocId }) {
  const { t, i18n } = useTranslation()
  const doc = getLegalDoc(id, i18n.language)
  const others = LEGAL_DOC_IDS.filter(d => d !== id)

  return (
    <>
      <PageHero variant="tall" eyebrow={t('mobile.settings.legal')} title={doc.title} subtitle={t('legal.updated', { date: doc.updated })} />
      <main style={{ backgroundColor: '#f7f2ea' }}>
        <div className="mx-auto max-w-3xl px-5 py-12 md:py-16">
          <p className="text-[16px] leading-relaxed text-[#3f3f46]">{doc.intro}</p>

          {doc.sections.length > 4 && (
            <nav aria-label={doc.title} className="mt-8 rounded-2xl bg-[#f4f4f5] p-5">
              <ol className="grid gap-1 sm:grid-cols-2 text-sm">
                {doc.sections.map((s, i) => (
                  <li key={s.title}><a href={`#${anchor(i)}`} className="text-[#c5611a] hover:underline">{s.title}</a></li>
                ))}
              </ol>
            </nav>
          )}

          {doc.sections.map((section, i) => (
            <section key={section.title} id={anchor(i)} aria-labelledby={`${anchor(i)}-t`} className="scroll-mt-28">
              <h2 id={`${anchor(i)}-t`} className="t-h3 text-dark mt-12 mb-4">{section.title}</h2>
              <div className="space-y-3 text-[15px] leading-relaxed text-[#3f3f46]">
                {blocks(section.body).map((b, j) => Array.isArray(b) ? (
                  <ul key={j} className="list-disc pl-5 space-y-1">{b.map(item => <li key={item}>{item}</li>)}</ul>
                ) : <p key={j}>{b}</p>)}
              </div>
            </section>
          ))}

          <nav aria-label={t('legal.other_docs')} className="mt-14 border-t border-black/10 pt-8">
            <p className="text-sm font-bold text-dark mb-3">{t('legal.other_docs')}</p>
            <ul className="flex flex-wrap gap-3">
              {others.map(d => (
                <li key={d}>
                  <Link to={LEGAL_PATHS[d]} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-dark border border-black/10 hover:border-[#c5611a]">
                    <FileText size={15} className="text-[#c5611a]" />{getLegalDoc(d, i18n.language).title}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/confidentialite" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-dark border border-black/10 hover:border-[#c5611a]">
                  <FileText size={15} className="text-[#c5611a]" />{ucfirst(t('legal.privacy_link'))}
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      </main>
    </>
  )
}
