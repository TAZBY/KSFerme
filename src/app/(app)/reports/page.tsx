'use client'

import { useEffect, useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase'
import { frError } from '@/lib/errors'
import { useFarm } from '@/components/farm-context'
import { Forbidden } from '@/components/shell'
import { canSeeReports } from '@/lib/permissions'
import { Download, Printer, ChartNoAxesCombined } from 'lucide-react'

const STATUS: Record<string, string> = { planned: 'Planifié', active: 'En cours', completed: 'Terminé', archived: 'Archivé' }

const money = (n: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0)

export default function Reports() {
  const { farmId, role, loading } = useFarm()
  const allowed = canSeeReports(role)
  const [rows, setRows] = useState<any[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!farmId || !allowed) return
    ;(async () => {
      setError('')
      const { data, error } = await supabaseBrowser()
        .from('cycle_financial_summary')
        .select('*')
        .eq('farm_id', farmId)
        .order('start_date', { ascending: false })
      if (error) setError(frError(error))
      else setRows(data || [])
    })()
  }, [farmId, allowed])

  if (!loading && !allowed) return <Forbidden what="« Rapports & rentabilité »" />

  function csv() {
    const keys = ['name', 'start_date', 'status', 'initial_count', 'current_count', 'sales_amount', 'sales_collected', 'cash_expenses', 'cash_income']
    const heads = ['Cycle', 'Démarrage', 'Statut', 'Effectif initial', 'Effectif actuel', 'Ventes totales', 'Encaissé ventes', 'Dépenses trésorerie', 'Recettes trésorerie']
    const out = [heads.join(';'), ...rows.map((r) => keys.map((k) => JSON.stringify(k === 'status' ? STATUS[r[k]] || r[k] : r[k] ?? '')).join(';'))].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['﻿' + out], { type: 'text/csv;charset=utf-8' }))
    a.download = 'ksavicogest-rentabilite-cycles.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="content">
      <div className="pagehead">
        <div>
          <div className="eyebrow">ANALYSE & PILOTAGE</div>
          <h1>Rapports & rentabilité</h1>
          <div className="sub">Synthèse financière par cycle à partir des ventes et transactions affectées.</div>
        </div>
        <div className="actions">
          <button className="btn secondary" onClick={csv}>
            <Download size={16} /> Export CSV
          </button>
          <button className="btn" onClick={() => window.print()}>
            <Printer size={16} /> Imprimer / PDF
          </button>
        </div>
      </div>
      <section className="card">
        {error && <div className="errorbox">{error}</div>}
        {rows.length === 0 ? (
          <div className="empty">
            <ChartNoAxesCombined />
            <strong>Aucune donnée de cycle</strong>
            <span>Créez un cycle puis associez ventes et dépenses à celui-ci.</span>
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Cycle</th>
                  <th>Démarrage</th>
                  <th>Statut</th>
                  <th>Effectif initial</th>
                  <th>Actuel</th>
                  <th>Ventes totales</th>
                  <th>Encaissé ventes</th>
                  <th>Dépenses trésorerie</th>
                  <th>Recettes trésorerie</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.cycle_id}>
                    <td>{r.name}</td>
                    <td>{r.start_date ? r.start_date.split('-').reverse().join('/') : '—'}</td>
                    <td>{STATUS[r.status] || r.status}</td>
                    <td>{r.initial_count}</td>
                    <td>{r.current_count}</td>
                    <td>{money(r.sales_amount)}</td>
                    <td>{money(r.sales_collected)}</td>
                    <td>{money(r.cash_expenses)}</td>
                    <td>{money(r.cash_income)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="sub" style={{ marginTop: 14 }}>
          Attention : ce rapport est une synthèse de gestion, pas une comptabilité certifiée. Les dépenses non affectées à
          un cycle et les investissements doivent être analysés séparément.
        </p>
      </section>
    </div>
  )
}
