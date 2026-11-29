
'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { modules } from '@/lib/modules'
import ModuleIcon from '@/components/ModuleIcon'
import {
  LayoutDashboard,
  LogOut,
  ChartNoAxesCombined,
  Package,
} from 'lucide-react'
import { supabaseBrowser } from '@/lib/supabase'

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const router = useRouter()

  async function logout() {
    try {
      await supabaseBrowser().auth.signOut()
    } finally {
      router.push('/login')
      router.refresh()
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark">KS</div>
          <div>
            <strong>KSavicoGest</strong>
            <small>KS FERME INTÉGRÉE</small>
          </div>
        </div>

        <div className="navgroup">
          <Link
            className={`navitem ${path === '/dashboard' ? 'active' : ''}`}
            href="/dashboard"
          >
            <LayoutDashboard size={17} />
            <span>Vue d’ensemble</span>
          </Link>

          {modules.map((m) => (
            <Link
              key={m.key}
              className={`navitem ${path === `/${m.key}` ? 'active' : ''}`}
              href={`/${m.key}`}
            >
              <ModuleIcon name={m.icon} size={17} />
              <span>{m.label}</span>
            </Link>
          ))}

          <Link
            className={`navitem ${path === '/stock' ? 'active' : ''}`}
            href="/stock"
          >
            <Package size={17} />
            <span>État des stocks</span>
          </Link>

          <Link
            className={`navitem ${path === '/reports' ? 'active' : ''}`}
            href="/reports"
          >
            <ChartNoAxesCombined size={17} />
            <span>Rapports & rentabilité</span>
          </Link>
        </div>

        <div className="sidefoot">
          <button className="logout" onClick={logout}>
            <LogOut size={15} />
            Déconnexion
          </button>
          <div style={{ marginTop: 16 }}>
            © 2026 KS Ferme intégrée
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="crumb">
            KSavicoGest &nbsp; / &nbsp; Gestion avicole
          </div>
          <div className="userpill">
            <span className="muted">Espace exploitation</span>
            <div className="avatar">KS</div>
          </div>
        </header>

        {children}
      </main>
    </div>
  )
}
