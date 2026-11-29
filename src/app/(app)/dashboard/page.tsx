'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabaseBrowser } from '@/lib/supabase'
import { frError } from '@/lib/errors'
import { useFarm } from '@/components/farm-context'
import { canSeeFinance, canView } from '@/lib/permissions'
import { Bird, Egg, Wallet, Package, HeartPulse, TrendingUp, AlertTriangle } from 'lucide-react'

const money = (n: number) =>
  new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)

export default function Dashboard() {
  const { farmId, farms, role, loading, error: farmError } = useFarm()
  const farm = farms.find((f) => f.id === farmId)
  const finance = canSeeFinance(role)
  const [stats, setStats] = useState<any>({})
  const [alerts, setAlerts] = useState<string[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!farmId) return
    ;(async () => {
      try {
        setError('')
        const s = supabaseBrowser()
        const q = (t: string) => s.from(t).select('*').eq('farm_id', farmId).limit(1000)
        const [c, e, f, h] = await Promise.all([q('cycles'), q('egg_records'), q('feed_movements'), q('health_events')])
        for (const x of [c, e, f, h]) if (x.error) throw x.error
        let income = 0
        let expense = 0
        let sales = 0
        if (finance) {
          const [ct, sa] = await Promise.all([q('cash_transactions'), q('sales')])
          for (const x of [ct, sa]) if (x.error) throw x.error
          income = (ct.data || []).filter((x) => x.kind === 'income').reduce((a, x) => a + Number(x.amount), 0)
          expense = (ct.data || []).filter((x) => x.kind === 'expense').reduce((a, x) => a + Number(x.amount), 0)
          sales = (sa.data || []).reduce((a, x) => a + Number(x.quantity || 0) * Number(x.unit_price || 0), 0)
        }
        const activeCycles = (c.data || []).filter((x) => x.status === 'active')
        setStats({
          active: activeCycles.length,
          birds: activeCycles.reduce((a, x) => a + Number(x.current_count || 0), 0),
          eggs: (e.data || []).reduce((a, x) => a + Number(x.total_eggs || 0), 0),
          income,
          expense,
          margin: income - expense,
          sales,
        })
        const a: string[] = []
        if (
          (h.data || []).some(
            (x) =>
              x.status === 'planned' &&
              x.planned_date &&
              new Date(x.planned_date + 'T00:00:00') <= new Date(Date.now() + 7 * 86400000)
          )
        )
          a.push('Une ou plusieurs interventions sanitaires sont prévues dans les 7 prochains jours.')
        if ((f.data || []).some((x) => x.movement_type === 'issue'))
          a.push('Vérifiez les niveaux de stock : les sorties doivent être rapprochées des réceptions.')
        setAlerts(a)
      } catch (e: any) {
        setError(frError(e, 'Erreur de chargement'))
      }
    })()
  }, [farmId, finance])

  const quick = [
    { key: 'daily_records', icon: <Bird />, label: 'Suivi matin / soir' },
    { key: 'feed_movements', icon: <Package />, label: 'Mouvements aliments' },
    { key: 'health_events', icon: <HeartPulse />, label: 'Calendrier sanitaire' },
    { key: 'egg_records', icon: <Egg />, label: 'Ponte quotidienne' },
    { key: 'cash_transactions', icon: <Wallet />, label: 'Trésorerie' },
  ].filter((l) => canView(role, l.key))

  const noFarm = !loading && farms.length === 0

  return (
    <div className="content">
      <div className="pagehead">
        <div>
          <div className="eyebrow">TABLEAU DE PILOTAGE</div>
          <h1>Vue d’ensemble</h1>
          <div className="sub">{farm?.name || 'KS Ferme intégrée'} · Synthèse des données enregistrées</div>
        </div>
      </div>

      {(farmError || error) && <div className="errorbox">{farmError || error}</div>}
      {noFarm && (
        <div className="errorbox">
          Aucune ferme accessible. Créez votre première ferme dans le menu <Link href="/farms">Fermes</Link>.
        </div>
      )}

      <div className="statgrid">
        <div className="statcard">
          <div className="staticon"><Bird /></div>
          <span>Cycles actifs</span>
          <strong>{stats.active ?? '—'}</strong>
          <small>{stats.birds ?? 0} volailles déclarées</small>
        </div>
        <div className="statcard">
          <div className="staticon gold"><Egg /></div>
          <span>Œufs enregistrés</span>
          <strong>{(stats.eggs || 0).toLocaleString('fr-FR')}</strong>
          <small>Production cumulée</small>
        </div>
        {finance && (
          <>
            <div className="statcard">
              <div className="staticon"><TrendingUp /></div>
              <span>Recettes de trésorerie</span>
              <strong>{money(stats.income || 0)}</strong>
              <small>Sur les transactions saisies</small>
            </div>
            <div className="statcard">
              <div className="staticon accent"><Wallet /></div>
              <span>Dépenses de trésorerie</span>
              <strong>{money(stats.expense || 0)}</strong>
              <small>Investissements séparés</small>
            </div>
          </>
        )}
      </div>

      <div className={finance ? 'dashgrid' : 'dashgrid single'}>
        {finance && (
          <section className="card">
            <div className="cardhead">
              <div>
                <h2>Situation financière</h2>
                <p>Recettes moins dépenses enregistrées</p>
              </div>
              <Wallet />
            </div>
            <div className="balance">{money(stats.margin || 0)}</div>
            <div className="sub">
              Solde net calculé à partir du journal de trésorerie, hors valorisation des stocks et amortissements.
            </div>
          </section>
        )}
        <section className="card">
          <div className="cardhead">
            <div>
              <h2>Alertes & vigilance</h2>
              <p>Points nécessitant une vérification</p>
            </div>
            <AlertTriangle />
          </div>
          {alerts.length ? (
            alerts.map((a, i) => (
              <div className="alertline" key={i}>
                {a}
              </div>
            ))
          ) : (
            <div className="notice">Aucune alerte calculée à partir des données actuellement saisies.</div>
          )}
        </section>
      </div>

      {quick.length > 0 && (
        <section className="card">
          <div className="cardhead">
            <div>
              <h2>Commencer la journée</h2>
              <p>Les modules essentiels de votre exploitation</p>
            </div>
          </div>
          <div className="quicklinks">
            {quick.map((l) => (
              <Link key={l.key} href={`/${l.key}`}>
                {l.icon}
                {l.label}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
