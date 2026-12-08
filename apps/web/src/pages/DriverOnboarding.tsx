import { useState } from 'react'
import type React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Bike, Check, Eye, EyeOff, MapPin, Minus, Plus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'

const INK = '#1f1a17'
const PAPER = '#f7f2ea'
const TERRA = '#a8481c'

const STEPS = [
  { title: 'Créez votre compte', desc: 'Nom, téléphone et e-mail. Deux minutes.' },
  { title: 'Envoyez vos documents', desc: 'Photos de votre CIN, de votre permis et de votre moto.' },
  { title: 'Versez la caution', desc: 'Sur un des comptes indiqués, avec la photo du reçu. Elle vous est rendue quand vous arrêtez.' },
  { title: 'Recevez des courses', desc: 'Après validation par l’équipe, en général sous 24 h.' },
]

const NEEDS = ['Une moto en état de rouler', 'Un permis de conduire valide', 'Votre carte d’identité (CIN)', 'Un smartphone avec internet']

const FAQ = [
  { q: 'Combien je gagne par course ?', a: 'Vous gardez le prix complet de la course, calculé selon la distance. Le montant s’affiche avant que vous acceptiez.' },
  { q: 'Combien de courses à la fois ?', a: 'Trois au maximum. Vous les remettez dans l’ordre où vous les avez reçues.' },
  { q: 'À quoi sert la caution ?', a: 'Elle garantit le bon déroulement des livraisons. Une partie peut être retenue en cas de faute, avec le motif. Le solde vous est remboursé quand vous arrêtez.' },
  { q: 'Comment se passe le paiement en espèces ?', a: 'Vous encaissez le client, gardez le prix de votre course et reversez le reste à la table. L’application fait le calcul pour vous.' },
  { q: 'Où peut-on livrer ?', a: 'À Casablanca pour l’instant. D’autres villes suivront.' },
  { q: 'Que se passe-t-il si mon dossier est refusé ?', a: 'Vous recevez le motif et pouvez renvoyer les documents corrigés.' },
]

/**
 * "Devenir livreur", in the site's layout (navbar, logo, footer) and its
 * editorial look: what the job is, a preview of a run as the driver sees it,
 * the four steps (account, documents, deposit, runs), what is needed, the
 * sign-up form, the questions people actually ask.
 */
export default function DriverOnboarding() {
  const { user, signUp } = useAuth()
  const navigate = useNavigate()
  // Already signed in: only the delivery profile (phone) is missing.
  const hasAccount = !!user

  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '', confirm: '' })
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const set = (field: keyof typeof form, value: string) => setForm(prev => ({ ...prev, [field]: value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!hasAccount) {
      if (!form.full_name.trim()) return setError('Indiquez votre nom complet.')
      if (!form.email.trim()) return setError('Indiquez votre adresse e-mail.')
      if (form.password.length < 6) return setError('Le mot de passe doit contenir au moins 6 caractères.')
      if (form.password !== form.confirm) return setError('Les mots de passe ne correspondent pas.')
    }
    if (!form.phone.trim()) return setError('Indiquez votre numéro de téléphone.')

    setLoading(true)
    let driverId: string
    let driverEmail: string
    if (hasAccount) {
      driverId = user!.id
      driverEmail = user!.email || ''
    } else {
      const { error: signUpErr } = await signUp(form.email.trim(), form.password, form.full_name.trim(), 'driver')
      if (signUpErr) { setLoading(false); return setError(signUpErr.message) }
      const { data: { user: newUser } } = await supabase.auth.getUser()
      if (!newUser) { setLoading(false); return setError('Le compte n’a pas pu être créé. Réessayez.') }
      driverId = newUser.id
      driverEmail = newUser.email || form.email.trim()
    }

    const { error: dbErr } = await (supabase.from('delivery_drivers') as any).insert({ // eslint-disable-line @typescript-eslint/no-explicit-any
      profile_id: driverId,
      full_name: (hasAccount ? user!.user_metadata?.full_name : form.full_name.trim()) || '',
      phone: form.phone.trim(),
      email: driverEmail,
      vehicle_type: 'moto',
      type: 'external',
      is_active: false,
      is_available: true,
    })
    if (dbErr) { setLoading(false); return setError(dbErr.message) }
    await (supabase.from('profiles') as any).update({ role: 'driver' }).eq('id', driverId) // eslint-disable-line @typescript-eslint/no-explicit-any
    setLoading(false)
    navigate('/livreur', { replace: true })
  }

  const field = 'w-full rounded-2xl border-[1.5px] bg-white px-4 py-3.5 text-base outline-none transition-colors focus:border-[#1f1a17]'
  const label = 'flex flex-col gap-2 text-sm font-bold'

  return (
    <div style={{ backgroundColor: PAPER, color: INK }}>
      {/* Intro + a run as the driver sees it */}
      <section className="max-w-7xl mx-auto px-6 md:px-12 pt-36 md:pt-44 pb-20 grid gap-14 lg:grid-cols-2 items-center">
        <div className="flex flex-col gap-6">
          <span className="inline-flex items-center gap-2 self-start rounded-full px-4 py-2 text-sm font-bold" style={{ backgroundColor: '#efe4d6', color: TERRA }}>
            <Bike size={16} /> Livreurs indépendants · Casablanca
          </span>
          <h1 className="font-serif font-black leading-[1.04] tracking-[-0.02em]" style={{ fontSize: 'clamp(2.6rem, 5vw, 4.4rem)' }}>
            Livrez avec DiaTable, à votre rythme
          </h1>
          <p className="text-xl leading-relaxed max-w-xl" style={{ color: '#3a302a' }}>
            Vous livrez à moto les commandes des restaurants et des cuisiniers à domicile de la diaspora. Vous choisissez quand vous travaillez et vous gardez le prix de chaque course.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#inscription" className="rounded-full px-6 py-3.5 font-bold text-white transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>Commencer l’inscription</a>
            {!hasAccount && <Link to="/connexion-livreur" className="rounded-full px-6 py-3.5 font-bold border-[1.5px] hover:bg-black/5" style={{ borderColor: INK }}>J’ai déjà un compte</Link>}
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[420px]" aria-hidden="true">
          <div className="rounded-[32px] p-6 shadow-[0_30px_60px_-30px_rgba(31,26,23,0.55)]" style={{ backgroundColor: INK, color: '#fff' }}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold" style={{ color: '#f0a37e' }}>Nouvelle course</span>
              <span className="text-sm" style={{ color: '#d8c9bf' }}>Expire dans 0:42</span>
            </div>
            <div className="mt-5 flex gap-4">
              <div className="flex flex-col items-center pt-1.5">
                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: '#f0a37e' }} />
                <span className="w-0.5 flex-1 my-1 bg-white/20" />
                <MapPin size={16} color="#fff" />
              </div>
              <div className="flex-1 flex flex-col gap-5">
                <div><div className="font-bold">Chez Aminata</div><div className="text-sm" style={{ color: '#d8c9bf' }}>Maârif · récupération</div></div>
                <div><div className="font-bold">Livraison · Gauthier</div><div className="text-sm" style={{ color: '#d8c9bf' }}>2,4 km · paiement en espèces</div></div>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between rounded-2xl px-4 py-3 bg-white/[0.07]">
              <span style={{ color: '#d8c9bf' }}>Vous gagnez</span>
              <span className="font-serif text-2xl font-black">28 MAD</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <span className="col-span-1 rounded-xl py-3 text-center font-bold border border-white/30">Refuser</span>
              <span className="col-span-2 rounded-xl py-3 text-center font-bold" style={{ backgroundColor: '#f7f2ea', color: INK }}>Accepter</span>
            </div>
          </div>
          <p className="mt-3 text-center text-sm" style={{ color: '#6b5d54' }}>Aperçu d’une course dans l’application</p>
        </div>
      </section>

      {/* Steps */}
      <section style={{ backgroundColor: '#fffdf9', borderTop: '1px solid #e8dfd2', borderBottom: '1px solid #e8dfd2' }}>
        <div className="max-w-7xl mx-auto px-6 md:px-12 py-20">
          <h2 className="font-serif font-black text-4xl md:text-[2.6rem] mb-10">Comment devenir livreur</h2>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-[26px] p-6 border flex flex-col gap-4" style={{ borderColor: '#e8dfd2', backgroundColor: i === STEPS.length - 1 ? INK : PAPER, color: i === STEPS.length - 1 ? '#fff' : INK }}>
                <span className="w-10 h-10 rounded-full flex items-center justify-center font-black" style={{ backgroundColor: i === STEPS.length - 1 ? '#f0a37e' : INK, color: i === STEPS.length - 1 ? INK : '#fff' }}>
                  {i === STEPS.length - 1 ? <Check size={18} /> : i + 1}
                </span>
                <div>
                  <h3 className="text-lg font-bold mb-1">{s.title}</h3>
                  <p className="text-[15px] leading-relaxed" style={{ color: i === STEPS.length - 1 ? '#d8c9bf' : '#4a3f38' }}>{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* What you need + the form */}
      <section id="inscription" className="max-w-7xl mx-auto px-6 md:px-12 py-20 flex flex-wrap gap-6 items-start scroll-mt-28">
        <aside className="flex-[1_1_320px] rounded-[32px] p-7 md:p-8" style={{ backgroundColor: INK, color: '#fff' }}>
          <h2 className="font-serif text-3xl font-black mb-5">Il vous faut</h2>
          <ul className="flex flex-col gap-4">
            {NEEDS.map(n => (
              <li key={n} className="flex items-center gap-3 text-lg">
                <span className="w-7 h-7 rounded-full flex items-center justify-center flex-none" style={{ backgroundColor: TERRA }}><Check size={15} /></span>
                {n}
              </li>
            ))}
          </ul>
          <p className="mt-7 text-[15px] leading-relaxed" style={{ color: '#d8c9bf' }}>
            Les règles du livreur s’affichent dans l’application avant votre première course. Vous les acceptez une fois, puis à chaque mise à jour.
          </p>
        </aside>

        <div className="flex-[2_1_480px] rounded-[32px] p-7 md:p-9" style={{ backgroundColor: '#fffdf9', border: '1px solid #e8dfd2' }}>
          <h2 className="font-serif text-3xl font-black">{hasAccount ? 'Votre profil livreur' : 'Créer votre compte livreur'}</h2>
          <p className="mt-2 mb-7" style={{ color: '#4a3f38' }}>
            {hasAccount ? 'Ajoutez votre numéro de téléphone pour continuer.' : 'Vous ajouterez vos documents juste après.'}
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
            {!hasAccount && (
              <label className={label}>Nom complet
                <input value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Youssef Benali" autoComplete="name" className={field} style={{ borderColor: '#d9cfc2' }} />
              </label>
            )}
            <label className={label}>Téléphone
              <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="06 12 34 56 78" autoComplete="tel" className={field} style={{ borderColor: '#d9cfc2' }} />
            </label>
            {!hasAccount && (
              <>
                <label className={label}>E-mail
                  <input type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="vous@exemple.com" autoComplete="email" className={field} style={{ borderColor: '#d9cfc2' }} />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className={label}>Mot de passe
                    <span className="relative">
                      <input type={showPwd ? 'text' : 'password'} value={form.password} onChange={e => set('password', e.target.value)} autoComplete="new-password" className={`${field} pr-12`} style={{ borderColor: '#d9cfc2' }} />
                      <button type="button" onClick={() => setShowPwd(v => !v)} aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-3 top-1/2 -translate-y-1/2 p-1" style={{ color: '#6b5d54' }}>
                        {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </span>
                  </label>
                  <label className={label}>Confirmer le mot de passe
                    <input type="password" value={form.confirm} onChange={e => set('confirm', e.target.value)} autoComplete="new-password" className={field} style={{ borderColor: form.confirm && form.confirm !== form.password ? '#dc2626' : '#d9cfc2' }} />
                  </label>
                </div>
              </>
            )}
            <div className="flex items-center gap-2 text-sm font-bold" style={{ color: '#4a3f38' }}><Bike size={16} /> Véhicule : moto</div>
            {error && (
              <p className="flex items-center gap-2 rounded-2xl px-4 py-3 text-sm" style={{ backgroundColor: '#fdecea', color: '#b42318' }} role="alert">
                <AlertCircle size={16} className="flex-none" /> {error}
              </p>
            )}
            <button type="submit" disabled={loading} className="rounded-full px-7 py-4 text-base font-extrabold text-white disabled:opacity-60 transition-transform hover:-translate-y-0.5" style={{ backgroundColor: TERRA }}>
              {loading ? (hasAccount ? 'Enregistrement…' : 'Création du compte…') : (hasAccount ? 'Continuer' : 'Créer mon compte')}
            </button>
          </form>
        </div>
      </section>

      {/* Questions */}
      <section className="max-w-4xl mx-auto px-6 pb-24">
        <h2 className="font-serif font-black text-4xl mb-5">Questions fréquentes</h2>
        <div className="rounded-[26px] px-7" style={{ backgroundColor: '#fffdf9', border: '1px solid #e8dfd2' }}>
          {FAQ.map((f, i) => {
            const open = openFaq === i
            return (
              <div key={f.q} className="border-b last:border-b-0" style={{ borderColor: '#ece3d6' }}>
                <button type="button" onClick={() => setOpenFaq(open ? null : i)} aria-expanded={open} className="w-full flex items-start justify-between gap-6 py-5 text-left">
                  <span className="text-lg font-bold leading-snug">{f.q}</span>
                  <span className="mt-0.5 flex-none" style={{ color: TERRA }}>{open ? <Minus size={22} /> : <Plus size={22} />}</span>
                </button>
                {open && <p className="pb-6 -mt-1 text-base leading-[1.7]" style={{ color: '#4a3f38' }}>{f.a}</p>}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
