import i18n from 'i18next'
import { useState, useEffect } from 'react'
import { fetchAssignableDrivers } from '@diatable/core'
import { supabase } from '../lib/supabase'

export interface DeliveryDriver {
  id: string
  full_name: string
  vehicle_type: 'moto' | 'voiture' | 'velo' | 'pieton' | null
  type: 'external' | 'restaurant'
  restaurant_id: string | null
  is_available: boolean
  is_active: boolean
  /** Runs in progress: at 3 the driver cannot take another one. */
  active_runs?: number
}

const VEHICLE_LABEL: Record<string, string> = {
  get moto() { return i18n.t('w.useDeliveryDrivers.k1') },
  get voiture() { return i18n.t('w.useDeliveryDrivers.k2') },
  get velo() { return i18n.t('w.useDeliveryDrivers.k3') },
  get pieton() { return i18n.t('w.useDeliveryDrivers.k4') },
}
export { VEHICLE_LABEL }

export function useDeliveryDrivers(restaurantId: string | null) {
  const [drivers, setDrivers]   = useState<DeliveryDriver[]>([])
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    if (!restaurantId) { setLoading(false); return }

    // Without contact details or positions (assignable_drivers, owner only).
    fetchAssignableDrivers(supabase, restaurantId)
      .then(data => setDrivers(data))
      .catch(err => console.error('useDeliveryDrivers', err))
      .finally(() => setLoading(false))
  }, [restaurantId])

  return { drivers, loading }
}
