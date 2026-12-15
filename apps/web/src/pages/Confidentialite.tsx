import { openConsentSettings } from '../lib/consent'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'

// Politique de confidentialité, publique (lien demandé par l'App Store et
// Google Play, et accessible depuis l'app : Paramètres). Contenu aligné sur
// ce que le site et l'app collectent réellement.
// À COMPLÉTER PAR LE PROPRIÉTAIRE AVANT PUBLICATION DANS LES STORES :
// raison sociale exacte, adresse du siège, numéro RC / ICE et numéro de
// récépissé de la déclaration à la CNDP (section 1).

const UPDATED = i18n.t('w.confidentialite.k1')
const CONTACT = 'contact@diatable.com'

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="scroll-mt-28">
      <h2 id={`${id}-t`} className="t-h3 text-dark mt-12 mb-4">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-[#3f3f46]">{children}</div>
    </section>
  )
}

const TOC = [
  ['responsable', i18n.t('w.confidentialite.k2')],
  ['donnees', i18n.t('w.confidentialite.k3')],
  ['finalites', i18n.t('w.confidentialite.k4')],
  ['destinataires', i18n.t('w.confidentialite.k5')],
  ['transferts', i18n.t('w.confidentialite.k6')],
  ['conservation', i18n.t('w.confidentialite.k7')],
  ['droits', i18n.t('w.confidentialite.k8')],
  ['permissions', i18n.t('w.confidentialite.k9')],
  ['cookies', i18n.t('w.cookies.toc')],
  ['securite', i18n.t('w.confidentialite.k10')],
  ['mineurs', i18n.t('w.confidentialite.k11')],
  ['modifications', i18n.t('w.confidentialite.k12')],
] as const

export default function Confidentialite() {
  const { t } = useTranslation()
  return (
    <>
      <PageHero variant="tall" eyebrow={t('w.confidentialite.k13')} title={t('w.confidentialite.k14')} subtitle={t('w.tpl.updated_on', { date: UPDATED })} />
      <main style={{ backgroundColor: '#f7f2ea' }}>
        <div className="mx-auto max-w-3xl px-5 py-12 md:py-16">
          <p className="text-[16px] leading-relaxed text-[#3f3f46]">
            {t('w.confidentialite.k15')}
          </p>

          <nav aria-label={t('w.confidentialite.k16')} className="mt-8 rounded-2xl bg-[#f4f4f5] p-5">
            <p className="text-sm font-bold text-dark mb-2">{t('w.confidentialite.k16')}</p>
            <ol className="grid gap-1 sm:grid-cols-2 text-sm">
              {TOC.map(([id, label], i) => (
                <li key={id}><a href={`#${id}`} className="text-[#c5611a] hover:underline">{i + 1}. {label}</a></li>
              ))}
            </ol>
          </nav>

          <Section id="responsable" title={t('w.confidentialite.k17')}>
            <p>
              {t('w.confidentialite.k18')}
            </p>
            <p>{t('w.confidentialite.k19')} <a className="text-[#c5611a] underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
          </Section>

          <Section id="donnees" title={t('w.confidentialite.k20')}>
            <p><strong>{t('w.confidentialite.k21')}</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>{t('w.confidentialite.k22')}</li>
              <li>{t('w.confidentialite.k23')}</li>
              <li>{t('w.confidentialite.k24')}</li>
              <li>{t('w.confidentialite.k25')}</li>
            </ul>
            <p><strong>{t('w.confidentialite.k26')}</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>{t('w.confidentialite.k27')}</li>
              <li>{t('w.confidentialite.k28')}</li>
              <li>{t('w.confidentialite.k29')}</li>
            </ul>
            <p><strong>{t('w.confidentialite.k30')}</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>{t('w.confidentialite.k31')}</li>
              <li>{t('w.confidentialite.k32')}</li>
            </ul>
            <p><strong>{t('w.confidentialite.k33')}</strong></p>
            <ul className="list-disc pl-5 space-y-1">
              <li>{t('w.confidentialite.k34')}</li>
              <li>{t('w.confidentialite.k35')}</li>
              <li>{t('w.confidentialite.k36')}</li>
            </ul>
            <p>
              {t('w.confidentialite.k37')}
            </p>
          </Section>

          <Section id="finalites" title={t('w.confidentialite.k38')}>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>{t('w.confidentialite.k39')}</strong> {t('w.confidentialite.k40')}</li>
              <li><strong>{t('w.confidentialite.k41')}</strong> {t('w.confidentialite.k42')}</li>
              <li><strong>{t('w.confidentialite.k43')}</strong> {t('w.confidentialite.k44')}</li>
              <li><strong>{t('w.confidentialite.k45')}</strong> {t('w.confidentialite.k46')}</li>
              <li><strong>{t('w.confidentialite.k47')}</strong> {t('w.confidentialite.k48')}</li>
            </ul>
            <p>{t('w.confidentialite.k49')}</p>
          </Section>

          <Section id="destinataires" title={t('w.confidentialite.k50')}>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>{t('w.confidentialite.k51')}</strong> {t('w.confidentialite.k52')}</li>
              <li><strong>{t('w.confidentialite.k53')}</strong> {t('w.confidentialite.k54')}</li>
              <li><strong>{t('w.confidentialite.k55')}</strong> {t('w.confidentialite.k56')}</li>
              <li><strong>{t('w.confidentialite.k57')}</strong> {t('w.confidentialite.k58')}</li>
              <li><strong>{t('w.confidentialite.k59')}</strong>{t('w.confidentialite.k60')}</li>
              <li>
                <strong>{t('w.confidentialite.k61')}</strong>{t('w.confidentialite.k62')}
              </li>
              <li><strong>{t('w.confidentialite.k63')}</strong>{t('w.confidentialite.k64')}</li>
            </ul>
          </Section>

          <Section id="transferts" title={t('w.confidentialite.k65')}>
            <p>
              {t('w.confidentialite.k66')}
            </p>
          </Section>

          <Section id="conservation" title={t('w.confidentialite.k67')}>
            <ul className="list-disc pl-5 space-y-1">
              <li>{t('w.confidentialite.k68')}</li>
              <li>{t('w.confidentialite.k69')}</li>
              <li>{t('w.confidentialite.k70')}</li>
              <li>{t('w.confidentialite.k71')}</li>
              <li>{t('w.confidentialite.k72')}</li>
            </ul>
          </Section>

          <Section id="droits" title={t('w.confidentialite.k73')}>
            <p>
              {t('w.confidentialite.k74')}
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>{t('w.confidentialite.k75')}</li>
              <li>
                <strong>{t('w.confidentialite.k76')}</strong> {t('w.confidentialite.k77')}
              </li>
              <li>{t('w.confidentialite.k78')} <a className="text-[#c5611a] underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>{t('w.confidentialite.k79')}</li>
            </ul>
            <p>
              {t('w.confidentialite.k80')} <a className="text-[#c5611a] underline" href="https://www.cndp.ma" target="_blank" rel="noreferrer">www.cndp.ma</a>.
            </p>
          </Section>

          <Section id="permissions" title={t('w.confidentialite.k82')}>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>{t('w.confidentialite.k83')}</strong> {t('w.confidentialite.k84')}</li>
              <li><strong>{t('w.confidentialite.k85')}</strong> {t('w.confidentialite.k86')}</li>
              <li><strong>{t('w.confidentialite.k87')}</strong> {t('w.confidentialite.k88')}</li>
              <li><strong>{t('w.confidentialite.k89')}</strong> {t('w.confidentialite.k90')}</li>
              <li><strong>{t('w.confidentialite.k91')}</strong> {t('w.confidentialite.k92')}</li>
            </ul>
          </Section>

          <Section id="cookies" title={t('w.cookies.title')}>
            <p>{t('w.cookies.intro')}</p>
            <div className="overflow-x-auto rounded-2xl border border-black/[0.08]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left bg-black/[0.03]">
                    <th className="px-3 py-2 font-semibold">{t('w.cookies.c_what')}</th>
                    <th className="px-3 py-2 font-semibold">{t('w.cookies.c_why')}</th>
                    <th className="px-3 py-2 font-semibold">{t('w.cookies.c_how_long')}</th>
                    <th className="px-3 py-2 font-semibold">{t('w.cookies.c_consent')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(['session', 'lang', 'cart', 'cache', 'choice', 'ga'] as const).map(k => (
                    <tr key={k} className="border-t border-black/[0.06] align-top">
                      <td className="px-3 py-2 font-medium">{t(`w.cookies.${k}_what`)}</td>
                      <td className="px-3 py-2">{t(`w.cookies.${k}_why`)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{t(`w.cookies.${k}_time`)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{k === 'ga' ? t('w.cookies.yes') : t('w.cookies.no')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{t('w.cookies.third')}</p>
            <p>
              {t('w.cookies.change')}{' '}
              <button type="button" onClick={openConsentSettings} className="font-semibold underline underline-offset-4">{t('consent.manage')}</button>
            </p>
          </Section>

          <Section id="securite" title={t('w.confidentialite.k93')}>
            <p>
              {t('w.confidentialite.k94')}
            </p>
          </Section>

          <Section id="mineurs" title={t('w.confidentialite.k95')}>
            <p>{t('w.confidentialite.k96')}</p>
          </Section>

          <Section id="modifications" title={t('w.confidentialite.k97')}>
            <p>
              {t('w.confidentialite.k98')}
            </p>
          </Section>

          <p className="mt-12 text-sm text-[#71717a]">
            {t('w.confidentialite.k99')} <Link to="/aide" className="text-[#c5611a] underline">{t('w.confidentialite.k100')}</Link> {t('w.confidentialite.k101')}{' '}
            <a className="text-[#c5611a] underline" href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </div>
      </main>
    </>
  )
}
