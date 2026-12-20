import { isStrongPassword } from '@diatable/core'
import { useTranslation } from 'react-i18next'
import { useState, useEffect } from 'react'
import type React from 'react'
import { supabase, callEdgeFunction } from '../../lib/supabase'
import { useToast } from '../../context/ToastContext'
import { isAllowedPhoto, photoExt } from '../../lib/photoFile'
import { Bike, Plus, Phone, CheckCircle, Clock, X, AlertCircle, Camera, FileText, PauseCircle, PlayCircle, Trash2, Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { VEHICLE_LABEL } from '../../hooks/useDeliveryDrivers'
import { useConfirm } from '../../context/ConfirmContext'
import PaginationControls from '../ui/PaginationControls'

type DocKey = 'license' | 'front' | 'back' | 'left' | 'right'

interface Driver {
  id: string
  full_name: string
  phone: string | null
  vehicle_type: string | null
  is_available: boolean
  is_active: boolean
  is_suspended: boolean
  license_number: string | null
  license_photo_url: string | null
  vehicle_brand: string | null
  vehicle_plate: string | null
  photo_front: string | null
  photo_back: string | null
  photo_left: string | null
  photo_right: string | null
}

function PhotoPicker({ label, preview, onChange, compact }: {
  label: string; preview?: string | null; onChange: (f: File | null) => void; compact?: boolean
}) {
  const { t } = useTranslation()
  const toast = useToast()
  const inputId = 'vendor-driver-doc-' + label.replace(/\s+/g, '-').toLowerCase()
  return (
    <div>
      {!compact && (
        <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{label}</label>
      )}
      <label htmlFor={inputId}
        className="relative flex flex-col items-center justify-center rounded-xl border border-dashed cursor-pointer overflow-hidden transition-all hover:border-[#a8481c]/50 border-black/15 bg-black/[0.02]"
        style={{ height: compact ? 80 : 100 }}>
        {preview ? (
          <img src={preview} alt={label} className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <>
            {compact ? <Camera size={16} className="text-gray-300" /> : <FileText size={20} className="text-gray-300" />}
            {compact && <span className="text-[0.6rem] mt-1 text-gray-400">{label}</span>}
          </>
        )}
        <input id={inputId} type="file" accept="image/*" className="hidden"
          onChange={e => { const f = e.target.files?.[0] || null; e.target.value = ''; if (f && !isAllowedPhoto(f)) { toast.error(t('common.image_invalid')); return } onChange(f) }} />
      </label>
    </div>
  )
}

export default function VendorDrivers({ restaurantId }: { restaurantId: string }) {
  const toast = useToast()
  const { t } = useTranslation()
  const confirm = useConfirm()
  const [drivers, setDrivers]   = useState<Driver[]>([])
  const [driverPage, setDriverPage] = useState(0)
  const [loading, setLoading]   = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving]     = useState(false)
  const [error, setError]       = useState('')
  const [toggling, setToggling] = useState<string | null>(null)

  const [form, setForm] = useState({
    full_name: '', phone: '', vehicle_type: 'moto',
    vehicle_brand: '', vehicle_plate: '', license_number: '',
    email: '', password: '',
  })
  const [showPwd, setShowPwd] = useState(false)
  const [files, setFiles] = useState<Record<DocKey, File | null>>({
    license: null, front: null, back: null, left: null, right: null,
  })
  const [previews, setPreviews] = useState<Partial<Record<DocKey, string>>>({})

  useEffect(() => { load() }, [restaurantId])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('delivery_drivers')
      .select('id, full_name, phone, vehicle_type, is_available, is_active, is_suspended, license_number, license_photo_url, vehicle_brand, vehicle_plate, photo_front, photo_back, photo_left, photo_right')
      .eq('restaurant_id', restaurantId)
      .eq('type', 'restaurant')
      .order('full_name')
    setDrivers((data || []) as Driver[])
    setLoading(false)
  }

  function pick(key: DocKey, file: File | null) {
    setFiles(prev => ({ ...prev, [key]: file }))
    if (file) setPreviews(prev => ({ ...prev, [key]: URL.createObjectURL(file) }))
  }

  async function uploadDoc(tempId: string, key: DocKey, file: File): Promise<string> {
    const path = `${tempId}/${key}_${Date.now()}.${photoExt(file)}`
    const { error: upErr } = await supabase.storage.from('driver-documents').upload(path, file, { contentType: file.type, upsert: true })
    if (upErr) throw upErr
    // Private bucket: the row stores the path, shown through signed URLs.
    return path
  }

  async function addDriver(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.full_name.trim())      return setError(t('w.vendorDrivers.k1'))
    if (!form.email.trim())          return setError(t('w.vendorDrivers.k2'))
    if (!isStrongPassword(form.password))    return setError(t('w.vendorDrivers.k3'))
    if (!form.vehicle_brand.trim())  return setError(t('w.vendorDrivers.k4'))
    if (!form.vehicle_plate.trim())  return setError(t('w.vendorDrivers.k5'))
    if (!form.license_number.trim()) return setError(t('w.vendorDrivers.k6'))
    if (!files.license) return setError(t('w.vendorDrivers.k7'))
    if (!files.front || !files.back || !files.left || !files.right) {
      return setError(t('w.vendorDrivers.k8'))
    }

    setSaving(true)
    try {
      const tempId = crypto.randomUUID()
      const [license_photo_url, photo_front, photo_back, photo_left, photo_right] = await Promise.all([
        uploadDoc(tempId, 'license', files.license),
        uploadDoc(tempId, 'front', files.front),
        uploadDoc(tempId, 'back', files.back),
        uploadDoc(tempId, 'left', files.left),
        uploadDoc(tempId, 'right', files.right),
      ])

      const { data: { session } } = await supabase.auth.getSession()
      const res = await callEdgeFunction('create-internal-driver', {
        restaurant_id: restaurantId,
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim(),
        password: form.password,
        vehicle_type: form.vehicle_type,
        vehicle_brand: form.vehicle_brand.trim(),
        vehicle_plate: form.vehicle_plate.trim(),
        license_number: form.license_number.trim(),
        license_photo_url, photo_front, photo_back, photo_left, photo_right,
      }, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })

      const data = await res.json()
      if (!res.ok) {
        const planErrors: Record<string, string> = {
          plan_no_own_drivers: t('vd.plans.err_no_own_drivers'),
          plan_driver_limit: t('vd.plans.err_driver_limit'),
        }
        throw new Error(planErrors[data.code] || data.error || 'Erreur lors de la création du livreur.')
      }

      setForm({ full_name: '', phone: '', vehicle_type: 'moto', vehicle_brand: '', vehicle_plate: '', license_number: '', email: '', password: '' })
      setFiles({ license: null, front: null, back: null, left: null, right: null })
      setPreviews({})
      setShowForm(false)
      load()
    } catch (err) {
      setError((err as Error).message || t('w.vendorDrivers.k9'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleAvailable(id: string, current: boolean) {
    // Optimistic: switched at once, put back if the server refuses.
    const set = (value: boolean) => setDrivers(prev => prev.map(d => d.id === id ? { ...d, is_available: value } : d))
    set(!current)
    const { error } = await (supabase.from('delivery_drivers') as any).update({ is_available: !current }).eq('id', id)
    if (error) { set(current); toast.error(t('common.action_failed')) }
  }

  async function toggleSuspend(id: string, current: boolean) {
    setToggling(id + '_susp')
    const { error } = await (supabase.from('delivery_drivers') as any).update({ is_suspended: !current }).eq('id', id)
    setToggling(null)
    if (error) { toast.error(t('common.action_failed')); return }
    setDrivers(prev => prev.map(d => d.id === id ? { ...d, is_suspended: !current } : d))
  }

  async function deleteDriver(id: string, name: string) {
    if (!(await confirm(t('w.tpl.driver_delete', { name })))) return
    setToggling(id + '_del')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await callEdgeFunction('delete-internal-driver', { driver_id: id }, {
        headers: { Authorization: `Bearer ${session?.access_token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la suppression.')
      setDrivers(prev => prev.filter(d => d.id !== id))
    } catch (err) {
      setError((err as Error).message || t('w.vendorDrivers.k9'))
    } finally {
      setToggling(null)
    }
  }

  const inputCls = 'w-full border border-black/[0.10] rounded-xl px-4 py-2.5 text-sm bg-white focus:outline-none focus:border-[#a8481c]/60 transition-all'
  const photoSlots: { key: DocKey; label: string }[] = [
    { key: 'front', label: t('w.vendorDrivers.k10') },
    { key: 'back',  label: t('w.vendorDrivers.k11') },
    { key: 'left',  label: t('w.vendorDrivers.k12') },
    { key: 'right', label: t('w.vendorDrivers.k13') },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="t-h2 text-[#1f1a17] flex items-center gap-2">
          <Bike size={24} className="text-[#a8481c]" /> {t('w.vendorDrivers.k14')}
        </h1>
        <button
          onClick={() => setShowForm(v => !v)}
          className="flex items-center gap-1.5 bg-[#a8481c] text-white text-sm font-semibold px-4 py-2 rounded-full hover:bg-[#b9562a] transition-colors"
        >
          {showForm ? <X size={14} /> : <Plus size={14} />}
          {showForm ? t('w.vendorDrivers.k15') : t('w.vendorDrivers.k16')}
        </button>
      </div>

      {/* Add form */}
      {showForm && (
        <form onSubmit={addDriver} className="bg-white rounded-[22px] border border-black/[0.06] p-5 space-y-4">
          <h3 className="font-semibold text-[#1f1a17] text-sm">{t('w.vendorDrivers.k17')}</h3>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl px-3 py-2.5">
              <AlertCircle size={14} /> {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k18')}</label>
              <input
                type="text"
                value={form.full_name}
                onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
                placeholder={t('w.vendorDrivers.k19')}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k20')}</label>
              <input
                type="tel"
                value={form.phone}
                onChange={e => setForm(p => ({ ...p, phone: e.target.value }))}
                placeholder="+212 6XX XXX XXX"
                className={inputCls}
              />
            </div>
          </div>

          <div className="bg-black/[0.02] border border-black/[0.06] rounded-xl p-3.5 space-y-3">
            <p className="text-xs font-semibold text-dark/60 uppercase tracking-wide">{t('w.vendorDrivers.k22')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k23')}</label>
                <div className="relative">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" />
                  <input
                    type="email"
                    value={form.email}
                    onChange={e => setForm(p => ({ ...p, email: e.target.value }))}
                    placeholder="livreur@email.com"
                    className={`${inputCls} pl-9`}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k24')}</label>
                <div className="relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                    placeholder="••••••••"
                    className={`${inputCls} pl-9 pr-9`}
                  />
                  <button type="button" onClick={() => setShowPwd(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-500 transition-colors">
                    {showPwd ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
            </div>
            <p className="text-[0.7rem] text-gray-400">{t('w.vendorDrivers.k25')}</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-dark/60 mb-2 uppercase tracking-wide">{t('w.vendorDrivers.k26')}</label>
            <div className="inline-flex items-center gap-2 py-2 px-3 rounded-full text-sm font-medium border border-black/10 bg-black/[0.02] text-dark/60">
              <Bike size={15} /> {t('w.vendorDrivers.k27')}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k28')}</label>
              <input
                type="text"
                value={form.vehicle_brand}
                onChange={e => setForm(p => ({ ...p, vehicle_brand: e.target.value }))}
                placeholder={t('w.vendorDrivers.k29')}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k30')}</label>
              <input
                type="text"
                value={form.vehicle_plate}
                onChange={e => setForm(p => ({ ...p, vehicle_plate: e.target.value }))}
                placeholder={t('w.vendorDrivers.k31')}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-dark/60 mb-1.5 uppercase tracking-wide">{t('w.vendorDrivers.k32')}</label>
            <input
              type="text"
              value={form.license_number}
              onChange={e => setForm(p => ({ ...p, license_number: e.target.value }))}
              placeholder={t('w.vendorDrivers.k33')}
              className={inputCls}
            />
          </div>

          <PhotoPicker
            label={t('w.vendorDrivers.k34')}
            preview={previews.license}
            onChange={f => pick('license', f)}
          />

          <div>
            <label className="block text-xs font-semibold text-dark/60 mb-2 uppercase tracking-wide">{t('w.vendorDrivers.k35')}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {photoSlots.map(s => (
                <PhotoPicker key={s.key} label={s.label} compact
                  preview={previews[s.key]}
                  onChange={f => pick(s.key, f)} />
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl px-3 py-2.5">
            <AlertCircle size={13} className="shrink-0 mt-0.5" />
            <span>{t('w.vendorDrivers.k36')}</span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bg-[#a8481c] text-white font-semibold px-5 py-2.5 rounded-full text-sm hover:bg-[#b9562a] transition-colors disabled:opacity-60"
          >
            {saving ? t('w.vendorDrivers.k37') : t('w.vendorDrivers.k38')}
          </button>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-16 bg-black/[0.04] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : drivers.length === 0 ? (
        <div className="bg-white rounded-[22px] p-12 text-center border border-black/[0.06]">
          <Bike size={36} className="text-gray-200 mx-auto mb-3" />
          <p className="font-semibold text-[#1f1a17] mb-1">{t('w.vendorDrivers.k39')}</p>
          <p className="text-sm text-gray-400">{t('w.vendorDrivers.k40')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {drivers.slice(driverPage * 8, driverPage * 8 + 8).map(d => (
            <div key={d.id} className={`bg-white rounded-xl border p-4 flex items-center gap-3 ${
              d.is_active && !d.is_suspended ? 'border-black/[0.06]' : 'border-black/[0.04] opacity-60'
            }`}>
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                d.is_available && d.is_active && !d.is_suspended ? 'bg-green-100 text-green-700' : 'bg-black/[0.06] text-gray-400'
              }`}>
                {d.full_name.charAt(0).toUpperCase()}
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#1f1a17] truncate">{d.full_name}</p>
                <div className="flex items-center gap-2 flex-wrap mt-0.5">
                  {d.phone && (
                    <span className="text-xs text-gray-400 flex items-center gap-0.5">
                      <Phone size={10} /> {d.phone}
                    </span>
                  )}
                  {d.vehicle_type && (
                    <span className="text-xs text-gray-400">{VEHICLE_LABEL[d.vehicle_type] ?? d.vehicle_type}</span>
                  )}
                  {d.is_suspended ? (
                    <span className="text-[0.62rem] font-bold flex items-center gap-0.5 text-red-600">
                      <PauseCircle size={9} /> {t('w.vendorDrivers.k41')}
                    </span>
                  ) : d.is_active ? (
                    <span className={`text-[0.62rem] font-bold flex items-center gap-0.5 ${
                      d.is_available ? 'text-green-600' : 'text-gray-400'
                    }`}>
                      {d.is_available ? <><CheckCircle size={9} /> {t('w.vendorDrivers.k42')}</> : <><Clock size={9} /> {t('w.vendorDrivers.k43')}</>}
                    </span>
                  ) : (
                    <span className="text-[0.62rem] font-bold flex items-center gap-0.5 text-amber-600">
                      <Clock size={9} /> {t('w.vendorDrivers.k44')}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-center">
                  <p className="text-[0.58rem] font-semibold text-gray-400 mb-1">{t('w.vendorDrivers.k45')}</p>
                  <button
                    onClick={() => toggleAvailable(d.id, d.is_available)}
                    disabled={!!toggling || !d.is_active || d.is_suspended}
                    className={`relative w-9 h-5 rounded-full transition-colors disabled:opacity-40 ${
                      d.is_available ? 'bg-green-500' : 'bg-black/15'
                    }`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                      d.is_available ? 'left-[calc(100%-1.125rem)]' : 'left-0.5'
                    }`} />
                  </button>
                </div>

                <button
                  onClick={() => toggleSuspend(d.id, d.is_suspended)}
                  disabled={toggling === d.id + '_susp'}
                  title={d.is_suspended ? 'Réactiver' : 'Suspendre'}
                  className={`p-2 rounded-lg border transition-all disabled:opacity-40 ${
                    d.is_suspended
                      ? 'border-green-200 text-green-600 hover:bg-green-50'
                      : 'border-amber-200 text-amber-600 hover:bg-amber-50'
                  }`}
                >
                  {d.is_suspended ? <PlayCircle size={15} /> : <PauseCircle size={15} />}
                </button>

                <button
                  onClick={() => deleteDriver(d.id, d.full_name)}
                  disabled={toggling === d.id + '_del'}
                  title={t('w.vendorDrivers.k46')}
                  className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-all disabled:opacity-40"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
          <PaginationControls page={driverPage} totalPages={Math.max(1, Math.ceil(drivers.length / 8))} onPageChange={setDriverPage} className="pt-2" />
        </div>
      )}
    </div>
  )
}
