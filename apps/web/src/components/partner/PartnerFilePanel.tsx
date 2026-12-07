import { useCallback, useEffect, useState } from 'react'
import { Check, Clock, Copy, Upload } from 'lucide-react'
import {
  acceptPartnerTerms, fetchDepositAccounts, fetchDepositMovements, fetchIdentity, fetchMyDeposits, fetchMyRefunds,
  fetchPartnerStatus, partnerRules, requestDepositRefund, submitDeposit, submitIdentity, TRUST_BUCKET, trustPath,
  type DepositAccount, type DepositMovement, type IdentityDocuments, type PartnerDeposit, type PartnerRole, type PartnerStatus,
} from '@diatable/core'
import { supabase } from '../../lib/supabase'

// "Mon dossier" on the web (drivers, DiaTable Home Chef): identity, deposit,
// rules, balance and history. Same data as the app (migration 20261220).

const card = 'rounded-2xl p-5 bg-white border border-black/[0.06] shadow-sm'
const input = 'w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-[#c5611a]/40'
const btn = 'inline-flex items-center gap-2 bg-[#c5611a] text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-[#b5561a] disabled:opacity-50'
const mad = (n: number) => `${Number(n).toFixed(2)} MAD`

async function upload(userId: string, name: string, file: File): Promise<string> {
  const path = trustPath(userId, name)
  const { error } = await supabase.storage.from(TRUST_BUCKET).upload(path, file, { contentType: file.type || 'image/jpeg', upsert: true })
  if (error) throw error
  return path
}

function FileField({ label, file, onFile }: { label: string; file: File | null; onFile: (f: File | null) => void }) {
  return (
    <label className="flex items-center gap-3 rounded-xl border-[1.5px] border-dashed border-gray-300 px-3 py-3 cursor-pointer hover:border-[#c5611a]">
      <Upload size={16} className="text-[#c5611a] flex-none" />
      <span className="text-sm text-dark flex-1 truncate">{file ? file.name : label}</span>
      <input type="file" accept="image/*" className="sr-only" onChange={e => onFile(e.target.files?.[0] ?? null)} />
    </label>
  )
}

function Step({ done, review, title, children }: { done: boolean; review?: boolean; title: string; children?: React.ReactNode }) {
  return (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span className={`w-8 h-8 rounded-full flex items-center justify-center flex-none ${done ? 'bg-green-100 text-green-700' : review ? 'bg-orange-100 text-[#c5611a]' : 'bg-gray-100 text-gray-500'}`}>
          {done ? <Check size={16} /> : review ? <Clock size={16} /> : <span className="w-2 h-2 rounded-full bg-current" />}
        </span>
        <h3 className="font-bold text-dark flex-1">{title}</h3>
        <span className={`text-xs font-semibold ${done ? 'text-green-700' : review ? 'text-[#c5611a]' : 'text-gray-500'}`}>{done ? 'Validé' : review ? 'En vérification' : 'À faire'}</span>
      </div>
      {children && <div className="mt-4 space-y-3">{children}</div>}
    </div>
  )
}

/** The rules with the accept box (also used as the login gate). */
export function PartnerRulesCard({ role, version, userId, onAccepted }: { role: PartnerRole; version: number; userId: string; onAccepted: () => void }) {
  const rules = partnerRules(role, 'fr')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const accept = async () => {
    setBusy(true); setError(null)
    try { await acceptPartnerTerms(supabase, userId, role, version); onAccepted() } catch { setError('Impossible d’enregistrer. Réessayez.') } finally { setBusy(false) }
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{rules.intro}</p>
      <ol className="space-y-2">
        {rules.rules.map((r, i) => <li key={i} className="flex gap-3 text-sm text-dark"><span className="font-bold text-[#c5611a] w-4">{i + 1}</span><span>{r}</span></li>)}
      </ol>
      <div className="rounded-xl bg-orange-50 p-3 text-sm">
        <p className="font-bold text-[#7a3210]">{rules.sanctionsTitle}</p>
        {rules.sanctions.map((s, i) => <p key={i} className="text-[#44403c]">• {s}</p>)}
      </div>
      <label className="flex items-center gap-3 text-sm text-dark cursor-pointer">
        <input type="checkbox" className="h-5 w-5 accent-[#c5611a]" checked={checked} onChange={e => setChecked(e.target.checked)} />
        {rules.accept}
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button className={btn} disabled={!checked || busy} onClick={() => void accept()}>J’accepte</button>
    </div>
  )
}

/** Blocking rules dialog at login while the current version is not accepted. */
export function PartnerRulesGate({ role, userId }: { role: PartnerRole; userId: string }) {
  const [status, setStatus] = useState<PartnerStatus | null>(null)
  const load = useCallback(() => { fetchPartnerStatus(supabase, role).then(setStatus).catch(() => setStatus(null)) }, [role])
  useEffect(load, [load])
  if (!status || status.terms_accepted) return null
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="rules-title">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6">
        <h2 id="rules-title" className="font-serif text-2xl font-bold text-dark mb-3">{partnerRules(role, 'fr').title}</h2>
        <PartnerRulesCard role={role} version={status.terms_version} userId={userId} onAccepted={load} />
      </div>
    </div>
  )
}

export default function PartnerFilePanel({ role, userId }: { role: PartnerRole; userId: string }) {
  const [status, setStatus] = useState<PartnerStatus | null | undefined>(undefined)
  const [identity, setIdentity] = useState<IdentityDocuments | null>(null)
  const [accounts, setAccounts] = useState<DepositAccount[]>([])
  const [deposits, setDeposits] = useState<PartnerDeposit[]>([])
  const [movements, setMovements] = useState<DepositMovement[]>([])
  const [refundOpen, setRefundOpen] = useState(false)
  const [idNumber, setIdNumber] = useState('')
  const [files, setFiles] = useState<{ front: File | null; back: File | null; selfie: File | null; proof: File | null }>({ front: null, back: null, selfie: null, proof: null })
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(() => {
    fetchPartnerStatus(supabase, role).then(setStatus).catch(() => setStatus(null))
    fetchIdentity(supabase, userId).then(d => { setIdentity(d); if (d?.id_number) setIdNumber(d.id_number) }).catch(() => {})
    fetchDepositAccounts(supabase).then(setAccounts).catch(() => {})
    fetchMyDeposits(supabase, userId, role).then(setDeposits).catch(() => {})
    fetchDepositMovements(supabase, userId, role).then(setMovements).catch(() => {})
    fetchMyRefunds(supabase, userId, role).then(r => setRefundOpen(r.some(x => x.status === 'requested'))).catch(() => {})
  }, [role, userId])
  useEffect(load, [load])

  if (status === undefined) return null
  if (status === null) return <div className={card}><p className="text-sm text-muted">Ce dossier n’est pas encore disponible.</p></div>

  const due = Math.max(0, Math.round((status.deposit_required - status.deposit_balance) * 100) / 100)

  const sendIdentity = async () => {
    setMessage(null)
    if (!idNumber.trim()) { setMessage({ ok: false, text: 'Indiquez le numéro de votre CIN.' }); return }
    const need = (k: 'front' | 'back' | 'selfie', stored: string | null | undefined) => files[k] || stored
    if (!need('front', identity?.front_path) || !need('back', identity?.back_path) || !need('selfie', identity?.selfie_path)) { setMessage({ ok: false, text: 'Ajoutez les 3 photos.' }); return }
    setBusy('identity')
    try {
      const front = files.front ? await upload(userId, 'id_front', files.front) : identity?.front_path as string
      const back = files.back ? await upload(userId, 'id_back', files.back) : identity?.back_path as string
      const selfie = files.selfie ? await upload(userId, 'id_selfie', files.selfie) : identity?.selfie_path as string
      await submitIdentity(supabase, { idNumber, front, back, selfie })
      setMessage({ ok: true, text: 'Envoyé. Nous vérifions et revenons vers vous.' })
      setFiles(f => ({ ...f, front: null, back: null, selfie: null }))
      load()
    } catch { setMessage({ ok: false, text: 'Impossible d’envoyer. Réessayez.' }) } finally { setBusy(null) }
  }

  const sendDeposit = async () => {
    setMessage(null)
    if (!reference.trim()) { setMessage({ ok: false, text: 'Indiquez la référence du versement.' }); return }
    if (!files.proof) { setMessage({ ok: false, text: 'Ajoutez la photo du reçu.' }); return }
    setBusy('deposit')
    try {
      const path = await upload(userId, `deposit_${role}`, files.proof)
      await submitDeposit(supabase, { profileId: userId, role, amount: due, reference, proofPath: path })
      setMessage({ ok: true, text: 'Envoyé. Nous vérifions et revenons vers vous.' })
      setReference(''); setFiles(f => ({ ...f, proof: null }))
      load()
    } catch { setMessage({ ok: false, text: 'Impossible d’envoyer. Réessayez.' }) } finally { setBusy(null) }
  }

  const askRefund = async () => {
    if (!window.confirm(role === 'driver'
      ? 'Vous ne recevrez plus de courses. L’équipe vérifie qu’il ne reste pas d’argent à reverser, puis rembourse le solde de votre caution. Continuer ?'
      : 'Votre table sera fermée. L’équipe rembourse ensuite le solde de votre caution. Continuer ?')) return
    await requestDepositRefund(supabase, userId, role).then(load).catch(() => setMessage({ ok: false, text: 'Impossible d’envoyer. Réessayez.' }))
  }

  const pendingDeposits = deposits.filter(d => d.status === 'pending')
  const refusedDeposit = !pendingDeposits.length ? deposits.find(d => d.status === 'rejected') : undefined

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-serif text-2xl font-bold text-dark">Mon dossier</h2>
        <p className="text-sm text-muted mt-1">
          {role === 'driver' ? 'Identité, caution et règles du livreur. Livraison à moto uniquement.' : 'Identité, caution et règles de qualité DiaTable Home Chef.'}
          {status.enforced && !status.ready && (role === 'driver' ? ' Obligatoire pour recevoir des courses.' : ' Obligatoire pour ouvrir votre table.')}
        </p>
      </div>
      {message && <p className={`text-sm ${message.ok ? 'text-green-700' : 'text-red-600'}`} role="status">{message.text}</p>}

      <Step done={status.identity_status === 'approved'} review={status.identity_status === 'pending'} title="Identité">
        {status.identity_status !== 'approved' && (
          <>
            {identity?.status === 'rejected' && <p className="text-sm text-red-600">Documents refusés{identity.reject_reason ? ` : ${identity.reject_reason}` : ''}</p>}
            <p className="text-sm text-muted">Votre CIN des deux côtés, puis un selfie en la tenant à côté de votre visage. Ces photos restent privées.</p>
            <input className={input} placeholder="Numéro de CIN" value={idNumber} onChange={e => setIdNumber(e.target.value)} />
            <div className="grid sm:grid-cols-3 gap-2">
              <FileField label={identity?.front_path ? 'Recto (envoyé)' : 'Recto de la CIN'} file={files.front} onFile={f => setFiles(x => ({ ...x, front: f }))} />
              <FileField label={identity?.back_path ? 'Verso (envoyé)' : 'Verso de la CIN'} file={files.back} onFile={f => setFiles(x => ({ ...x, back: f }))} />
              <FileField label={identity?.selfie_path ? 'Selfie (envoyé)' : 'Selfie avec la CIN'} file={files.selfie} onFile={f => setFiles(x => ({ ...x, selfie: f }))} />
            </div>
            <button className={btn} disabled={busy === 'identity'} onClick={() => void sendIdentity()}>Envoyer pour vérification</button>
          </>
        )}
      </Step>

      <Step done={status.deposit_balance >= status.deposit_min} review={status.deposit_pending} title={`Caution · ${mad(status.deposit_balance)} sur ${mad(status.deposit_required)}`}>
        {pendingDeposits.length > 0 && <p className="text-sm text-[#c5611a]">{pendingDeposits.length} dépôt(s) en cours de vérification.</p>}
        {refusedDeposit && <p className="text-sm text-red-600">Dernier dépôt refusé{refusedDeposit.reject_reason ? ` : ${refusedDeposit.reject_reason}` : ''}</p>}
        {due > 0 && (
          <>
            <p className="text-sm text-dark">Montant à verser : <strong>{mad(due)}</strong>. Remboursée quand vous arrêtez, moins les retenues éventuelles.</p>
            {accounts.length === 0 && <p className="text-sm text-muted">Les comptes ne sont pas encore renseignés. Contactez l’équipe DiaTable.</p>}
            {accounts.map(a => (
              <div key={a.id} className="flex items-center gap-3 rounded-xl border border-black/[0.06] px-3 py-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-dark">{a.label} · {a.holder}</p>
                  <p className="text-sm text-muted break-all">{a.number}{a.note ? ` · ${a.note}` : ''}</p>
                </div>
                <button onClick={() => void navigator.clipboard?.writeText(a.number)} aria-label={`Copier ${a.number}`} className="p-2 text-[#c5611a]"><Copy size={16} /></button>
              </div>
            ))}
            <input className={input} placeholder="N° de transaction ou référence" value={reference} onChange={e => setReference(e.target.value)} />
            <FileField label="Photo du reçu ou du virement" file={files.proof} onFile={f => setFiles(x => ({ ...x, proof: f }))} />
            <button className={btn} disabled={busy === 'deposit'} onClick={() => void sendDeposit()}>Envoyer pour vérification</button>
          </>
        )}
        {movements.length > 0 && (
          <div className="pt-2 border-t border-black/[0.06] space-y-1">
            {movements.map(m => (
              <p key={m.id} className="text-sm flex justify-between gap-3">
                <span className="text-dark">{new Date(m.created_at).toLocaleDateString('fr-FR')} · {m.kind === 'deposit' ? 'Dépôt validé' : m.kind === 'retention' ? 'Retenue' : m.kind === 'refund' ? 'Remboursement' : 'Ajustement'}{m.reason ? ` · ${m.reason}` : ''}</span>
                <span className={`tabular-nums font-semibold ${m.amount >= 0 ? 'text-green-700' : 'text-red-600'}`}>{m.amount >= 0 ? '+' : ''}{mad(m.amount)}</span>
              </p>
            ))}
          </div>
        )}
        {status.deposit_balance > 0 && (refundOpen
          ? <p className="text-sm text-[#c5611a]">Demande de remboursement en cours.</p>
          : <button onClick={() => void askRefund()} className="text-sm font-semibold text-gray-600 hover:underline">J’arrête : demander le remboursement</button>)}
      </Step>

      <Step done={status.terms_accepted} title={partnerRules(role, 'fr').title}>
        {!status.terms_accepted && <PartnerRulesCard role={role} version={status.terms_version} userId={userId} onAccepted={load} />}
      </Step>
    </div>
  )
}
