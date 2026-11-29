'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase'
import { frError } from '@/lib/errors'
import type { Role } from '@/lib/permissions'

export type FarmAccess = { id: string; name: string; role: Role }

type FarmCtx = {
  loading: boolean
  error: string
  email: string
  farms: FarmAccess[]
  farmId: string
  role: Role | null
  isOwnerSomewhere: boolean
  setFarmId: (id: string) => void
  reload: () => Promise<FarmAccess[]>
}

const Ctx = createContext<FarmCtx | null>(null)
const STORAGE_KEY = 'ks-farm'

function readStoredFarm(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [farms, setFarms] = useState<FarmAccess[]>([])
  const [farmId, setFarmIdState] = useState('')

  const setFarmId = useCallback((id: string) => {
    setFarmIdState(id)
    try {
      localStorage.setItem(STORAGE_KEY, id)
    } catch {}
  }, [])

  const reload = useCallback(async (): Promise<FarmAccess[]> => {
    setLoading(true)
    setError('')
    try {
      const s = supabaseBrowser()
      const {
        data: { user },
      } = await s.auth.getUser()
      if (!user) {
        // Filet de sécurité si la session a expiré : retour à la connexion.
        setFarms([])
        window.location.replace('/login')
        return []
      }
      setEmail(user.email || '')
      // Le rôle est lu dans la table des adhésions de l'utilisateur connecté.
      const { data, error } = await s
        .from('farm_memberships')
        .select('role, farm:farms(id,name)')
        .eq('user_id', user.id)
      if (error) throw error
      const list: FarmAccess[] = (data || [])
        .map((m: any) => {
          const f = Array.isArray(m.farm) ? m.farm[0] : m.farm
          return f ? { id: f.id, name: f.name, role: m.role as Role } : null
        })
        .filter(Boolean) as FarmAccess[]
      list.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      setFarms(list)
      setFarmIdState((current) => {
        const wanted = current || readStoredFarm()
        return list.some((f) => f.id === wanted) ? wanted : list[0]?.id || ''
      })
      return list
    } catch (e: any) {
      setError(frError(e, 'Impossible de charger vos exploitations'))
      return []
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // Déconnexion (ou session expirée) dans cet onglet ou un autre → page de connexion.
  useEffect(() => {
    try {
      const { data } = supabaseBrowser().auth.onAuthStateChange((event: string, session: unknown) => {
        if (event === 'SIGNED_OUT' || (!session && event !== 'INITIAL_SESSION')) {
          window.location.replace('/login')
        }
      })
      return () => data.subscription.unsubscribe()
    } catch {
      return undefined
    }
  }, [])

  const role = farms.find((f) => f.id === farmId)?.role ?? null
  const isOwnerSomewhere = farms.some((f) => f.role === 'owner')

  return (
    <Ctx.Provider
      value={{ loading, error, email, farms, farmId, role, isOwnerSomewhere, setFarmId, reload }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useFarm(): FarmCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useFarm doit être utilisé dans <FarmProvider>')
  return ctx
}
