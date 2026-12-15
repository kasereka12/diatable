// E-mails sent at the milestones of an account:
//   - welcome, when a profile is created (client or restaurant owner), or
//     when a phone account adds its first e-mail;
//   - "your table is online", when a restaurant becomes verified;
//   - "your driver account is validated", when a driver is activated.
//
// Called by Database Webhooks, not by the apps. Setup (dashboard, once):
//   1. Edge Functions → Secrets: RESEND_API_KEY and ORDER_EMAIL_SECRET
//      (the same ones as order-email).
//   2. Database → Webhooks, three hooks, each of type "Supabase Edge
//      Functions" → account-email, method POST, HTTP header
//      x-email-secret: <ORDER_EMAIL_SECRET>:
//        public.profiles          INSERT and UPDATE
//        public.restaurants       UPDATE
//        public.delivery_drivers  UPDATE
// verify_jwt is off (supabase/config.toml): the shared secret header is what
// authenticates the webhook. Resend's idempotency key keeps a webhook
// delivered twice to one mail.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { esc, firstNameOf, json, layout, sameSecret, sendEmail, SITE } from '../_shared/email.ts'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = ReturnType<typeof createClient>

/** E-mail and first name of a profile, or null without an address. */
async function personOf(db: Db, id: string | null | undefined): Promise<{ email: string; firstName: string } | null> {
  if (!id) return null
  const { data: p } = await db.from('profiles').select('email, full_name').eq('id', id).maybeSingle()
  let email = (p as any)?.email as string | null | undefined
  if (!email) {
    const { data } = await db.auth.admin.getUserById(id)
    email = data?.user?.email
  }
  return email ? { email, firstName: firstNameOf((p as any)?.full_name) } : null
}

const hello = (firstName: string) => (firstName ? `Bienvenue ${esc(firstName)} !` : 'Bienvenue !')

function welcomeClient(firstName: string) {
  return layout({
    title: hello(firstName),
    paragraphs: [
      'Votre compte DiaTable est prêt. Vous y trouverez les cuisines de la diaspora à Casablanca : des plats faits maison, préparés par celles et ceux qui les connaissent le mieux.',
      'Commandez en livraison ou à emporter, et suivez votre commande en direct jusqu’à votre porte.',
    ],
    button: { label: 'Découvrir les tables', href: `${SITE}/restaurants` },
  })
}

function welcomeVendor(firstName: string) {
  return layout({
    title: hello(firstName),
    paragraphs: [
      'Merci de rejoindre DiaTable. Prochaine étape : présentez votre table (nom, cuisine, adresse, photos) et ajoutez vos plats depuis votre tableau de bord.',
      'Notre équipe vérifie chaque table avant sa mise en ligne. Vous recevrez un e-mail dès qu’elle sera visible des clients.',
    ],
    button: { label: 'Ouvrir mon tableau de bord', href: `${SITE}/tableau-de-bord` },
  })
}

function restaurantLive(firstName: string, name: string) {
  return layout({
    title: `${esc(name)} est en ligne`,
    paragraphs: [
      `${firstName ? `${esc(firstName)}, bonne` : 'Bonne'} nouvelle : votre table a été validée par notre équipe. Les clients peuvent désormais la voir et commander.`,
      'Pensez à garder vos plats et vos horaires à jour, et à confirmer les commandes rapidement : c’est ce qui fait revenir les clients.',
    ],
    button: { label: 'Ouvrir mon tableau de bord', href: `${SITE}/tableau-de-bord` },
  })
}

function driverValidated(firstName: string) {
  return layout({
    title: `${firstName ? `${esc(firstName)}, votre` : 'Votre'} compte livreur est validé`,
    paragraphs: [
      'Notre équipe a vérifié votre dossier : vous pouvez maintenant recevoir des courses.',
      'Ouvrez l’application DiaTable, passez-vous en disponible, et les commandes prêtes près de vous apparaîtront.',
    ],
  })
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method Not Allowed' })

  const expected = Deno.env.get('ORDER_EMAIL_SECRET')
  const given = req.headers.get('x-email-secret') ?? ''
  if (!expected || !sameSecret(given, expected)) return json(401, { error: 'Unauthorized' })

  const apiKey = Deno.env.get('RESEND_API_KEY')
  if (!apiKey) return json(200, { sent: false, skipped: 'RESEND_API_KEY not set' })

  try {
    const payload = await req.json()
    const { table, type } = payload ?? {}
    const rec = payload?.record
    const old = payload?.old_record
    if (!rec?.id) return json(200, { skipped: 'no record' })

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Welcome: a new profile, client or restaurant owner; or a phone
    // account that just confirmed its first e-mail (no mail at sign-up).
    const firstEmail = table === 'profiles' && type === 'UPDATE' && !old?.email && !!rec.email
    if (table === 'profiles' && (type === 'INSERT' || firstEmail)) {
      if (rec.role !== 'client' && rec.role !== 'vendor') return json(200, { skipped: 'no welcome for this role' })
      // Drivers start as 'client' until their driver row exists; the ones a
      // restaurant creates carry role 'driver' in their metadata. They get
      // the "validated" mail instead.
      const { data } = await db.auth.admin.getUserById(rec.id)
      if (data?.user?.user_metadata?.role === 'driver') return json(200, { skipped: 'driver account' })
      const email = rec.email ?? data?.user?.email
      if (!email) return json(200, { sent: false, skipped: 'no e-mail' })
      const firstName = firstNameOf(rec.full_name)
      const vendor = rec.role === 'vendor'
      const ok = await sendEmail(apiKey, email,
        vendor ? 'Bienvenue sur DiaTable : présentez votre table' : 'Bienvenue sur DiaTable',
        vendor ? welcomeVendor(firstName) : welcomeClient(firstName),
        `welcome-${rec.id}`)
      return json(ok ? 200 : 502, { sent: ok })
    }

    // Restaurant verified: the owner hears that the table is online.
    if (table === 'restaurants' && type === 'UPDATE') {
      if (!rec.is_verified || old?.is_verified) return json(200, { skipped: 'not a verification' })
      const who = await personOf(db, rec.owner_id)
      if (!who) return json(200, { sent: false, skipped: 'owner has no e-mail' })
      const ok = await sendEmail(apiKey, who.email, `${rec.name ?? 'Votre table'} est en ligne sur DiaTable`,
        restaurantLive(who.firstName, rec.name ?? 'Votre table'), `restaurant-live-${rec.id}`)
      return json(ok ? 200 : 502, { sent: ok })
    }

    // Driver activated by the team (not a return from a suspension).
    if (table === 'delivery_drivers' && type === 'UPDATE') {
      if (!rec.is_active || old?.is_active || old?.deactivated_by_suspension) return json(200, { skipped: 'not a validation' })
      const who = await personOf(db, rec.profile_id)
      const email = who?.email ?? rec.email
      if (!email) return json(200, { sent: false, skipped: 'driver has no e-mail' })
      const ok = await sendEmail(apiKey, email, 'Votre compte livreur DiaTable est validé',
        driverValidated(who?.firstName || firstNameOf(rec.full_name)), `driver-validated-${rec.id}`)
      return json(ok ? 200 : 502, { sent: ok })
    }

    if (table === 'profiles') return json(200, { skipped: 'no new e-mail' })
    return json(200, { skipped: 'event not handled' })
  } catch (e) {
    console.error('account-email', e instanceof Error ? e.message : e)
    return json(500, { error: 'account_email_failed' })
  }
})
