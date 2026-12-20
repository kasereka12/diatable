import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AdminMfaGate from './admin/AdminMfaGate'

interface Props { children: ReactNode }

export default function AdminRoute({ children }: Props) {
  const { user, profile, loading, canAccessAdmin } = useAuth()
  // Wait for both session AND profile to load
  if (loading || (user && profile === null)) return null
  if (!user || !canAccessAdmin) return <Navigate to="/" replace />
  // Admin and staff rights need a session confirmed with a 2FA code.
  return <AdminMfaGate>{children}</AdminMfaGate>
}
