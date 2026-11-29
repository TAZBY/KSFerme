'use client'

import { useEffect, useState } from 'react'
import { supabaseBrowser } from '@/lib/supabase'
import { frError } from '@/lib/errors'
import { useFarm } from '@/components/farm-context'
import { Forbidden } from '@/components/shell'
import { Package, RefreshCw } from 'lucide-react'

export default function Stock() {
  const { farmId, role, loading } = useFarm()
  const [rows, setRows] = useState<any[]>([])
  const [error, setError] = useState('')

  async function load() {
    if (!farmId) return
    setError('')
    const { data, error } = await supabaseBrowser()
      .from('feed_stock_balances')
      .select('*')
      .eq('farm_id', farmId)
      .order('name')
    if (error) setError(frError(error))
    else setRows(data || [])
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farmId])

  if (!loading && !role) return <Forbidden what="l’état des stocks" />

  const low = rows.filter((r) => Number(r.current_stock) < Number(r.reorder_level))

  return (
    <div className="content">
      <div className="pagehead">
        <div>
          <div className="eyebrow">APPROVISIONNEMENT</div>
          <h1>État des stocks</h1>
          <div className="sub">Stock théorique calculé à partir des réceptions, sorties et ajustements.</div>
        </div>
        <button className="btn secondary" onClick={load}>
          <RefreshCw size={16} /> Actualiser
        </button>
      </div>
      <section className="card">
        {error && <div className="errorbox">{error}</div>}
        {low.length > 0 && <div className="alertline">{low.length} type(s) d’aliments sont sous leur seuil d’alerte.</div>}
        {rows.length === 0 ? (
          <div className="empty">
            <Package />
            <strong>Aucun type d’aliment</strong>
            <span>Créez les types d’aliments puis saisissez les mouvements de stock.</span>
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th>Aliment</th>
                  <th>Unité</th>
                  <th>Stock calculé</th>
                  <th>Seuil d’alerte</th>
                  <th>État</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.feed_type_id}>
                    <td>{r.name}</td>
                    <td>{r.unit}</td>
                    <td>{Number(r.current_stock).toLocaleString('fr-FR')}</td>
                    <td>{Number(r.reorder_level).toLocaleString('fr-FR')}</td>
                    <td>
                      {Number(r.current_stock) < Number(r.reorder_level) ? (
                        <span className="status warn">À réapprovisionner</span>
                      ) : (
                        <span className="status">Correct</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
