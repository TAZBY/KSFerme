'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { modules } from '@/lib/modules'
import ModuleIcon from '@/components/ModuleIcon'
import { FarmProvider, useFarm } from '@/components/farm-context'
import { ROLE_LABELS, canSeeReports, canView } from '@/lib/permissions'
import {
  LayoutDashboard,
  LogOut,
  ChartNoAxesCombined,
  Package,
  ShieldAlert,
  Eye,
  Menu,
  X,
} from 'lucide-react'
import { supabaseBrowser } from '@/lib/supabase'

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <FarmProvider>
      <ShellInner>{children}</ShellInner>
    </FarmProvider>
  )
}

type Theme = 'marine' | 'bordeaux'

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('marine')
  useEffect(() => {
    const t = document.documentElement.dataset.theme as Theme | undefined
    if (t === 'bordeaux') setTheme('bordeaux')
  }, [])
  function choose(t: Theme) {
    setTheme(t)
    document.documentElement.dataset.theme = t
    try {
      localStorage.setItem('ks-theme', t)
    } catch {}
  }
  return (
    <div className="themetoggle" role="group" aria-label="Thème de couleur">
      <button
        type="button"
        className={theme === 'marine' ? 'on' : ''}
        onClick={() => choose('marine')}
        title="Bleu marine"
      >
        <span className="swatch marine" />
      </button>
      <button
        type="button"
        className={theme === 'bordeaux' ? 'on' : ''}
        onClick={() => choose('bordeaux')}
        title="Rouge bordeaux"
      >
        <span className="swatch bordeaux" />
      </button>
    </div>
  )
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const router = useRouter()
  const { farms, farmId, setFarmId, role, email } = useFarm()
  // Menu mobile : le logo ouvre/ferme la barre latérale avec les libellés.
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    setMenuOpen(false) // referme après chaque navigation
  }, [path])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.classList.add('menu-open')
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.classList.remove('menu-open')
    }
  }, [menuOpen])

  async function logout() {
    try {
      await supabaseBrowser().auth.signOut()
    } finally {
      router.push('/login')
      router.refresh()
    }
  }

  const visibleModules = modules.filter((m) => canView(role, m.key))
  const initials = (email || 'KS').slice(0, 2).toUpperCase()

  return (
    <div className="shell">
      {menuOpen && <div className="sidebackdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <button
          type="button"
          className="brand"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
        >
          <div className="brandmark">
            KS
            <span className="brandhint">{menuOpen ? <X size={11} /> : <Menu size={11} />}</span>
          </div>
          <div>
            <strong>KSavicoGest</strong>
            <small>KS FERME INTÉGRÉE</small>
          </div>
        </button>

        <nav className="navgroup">
          <Link className={`navitem ${path === '/dashboard' ? 'active' : ''}`} href="/dashboard">
            <LayoutDashboard size={17} />
            <span>Vue d’ensemble</span>
          </Link>

          {visibleModules.map((m) => (
            <Link
              key={m.key}
              className={`navitem ${path === `/${m.key}` ? 'active' : ''}`}
              href={`/${m.key}`}
            >
              <ModuleIcon name={m.icon} size={17} />
              <span>{m.label}</span>
            </Link>
          ))}

          {role && (
            <Link className={`navitem ${path === '/stock' ? 'active' : ''}`} href="/stock">
              <Package size={17} />
              <span>État des stocks</span>
            </Link>
          )}

          {canSeeReports(role) && (
            <Link className={`navitem ${path === '/reports' ? 'active' : ''}`} href="/reports">
              <ChartNoAxesCombined size={17} />
              <span>Rapports & rentabilité</span>
            </Link>
          )}
        </nav>

        <div className="sidefoot">
          <button className="logout" onClick={logout}>
            <LogOut size={15} />
            Déconnexion
          </button>
          <div style={{ marginTop: 16 }}>© 2026 KS Ferme intégrée</div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topfarm">
            {farms.length > 0 ? (
              <select
                value={farmId}
                onChange={(e) => setFarmId(e.target.value)}
                aria-label="Exploitation"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="crumb">KSavicoGest / Gestion avicole</span>
            )}
          </div>
          <div className="userpill">
            <ThemeToggle />
            {role && <span className={`rolebadge role-${role}`}>{ROLE_LABELS[role]}</span>}
            <div className="avatar" title={email}>
              {initials}
            </div>
          </div>
        </header>

        {role === 'viewer' && (
          <div className="readonlybar">
            <Eye size={15} /> Mode consultation : vous pouvez consulter et exporter les données, sans
            les modifier.
          </div>
        )}

        {children}
      </main>
    </div>
  )
}

export function Forbidden({ what }: { what?: string }) {
  return (
    <div className="content">
      <section className="card forbidden">
        <ShieldAlert size={30} />
        <strong>Accès non autorisé</strong>
        <span>
          Votre rôle ne permet pas d’accéder {what ? `à ${what}` : 'à cette page'}. Contactez le
          propriétaire de l’exploitation si vous pensez que c’est une erreur.
        </span>
        <Link className="btn secondary" href="/dashboard">
          Retour à la vue d’ensemble
        </Link>
      </section>
    </div>
  )
}
