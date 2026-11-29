'use client'

import { useEffect, useMemo, useState } from 'react'
import { Download, Plus, RefreshCw, Search, Trash2, Pencil, X, Save, Printer } from 'lucide-react'
import { supabaseBrowser } from '@/lib/supabase'
import { optionLabel, type Field, type ModuleDef } from '@/lib/modules'
import { frError } from '@/lib/errors'
import ModuleIcon from '@/components/ModuleIcon'
import { useFarm } from '@/components/farm-context'
import { Forbidden } from '@/components/shell'
import { canDelete, canExport, canView, canWrite, canSeeFinance } from '@/lib/permissions'

const db = supabaseBrowser

// Relations proposées en liste déroulante ; les comptes de trésorerie ne sont
// chargés que pour les rôles qui ont accès à la finance.
const RELATIONS: Record<string, [string, string, boolean?]> = {
  building_id: ['buildings', 'name'],
  cycle_id: ['cycles', 'name'],
  feed_type_id: ['feed_types', 'name'],
  supplier_id: ['suppliers', 'name'],
  customer_id: ['customers', 'name'],
  account_id: ['cash_accounts', 'name', true],
}

export function ModuleManager({ module: m }: { module: ModuleDef }) {
  const { farmId: farm, farms, role, isOwnerSomewhere, reload, setFarmId, loading } = useFarm()
  const [rows, setRows] = useState<any[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<any | null>(null)
  const [form, setForm] = useState<Record<string, any> | null>(null)
  const [relations, setRelations] = useState<Record<string, any[]>>({})
  const [attachment, setAttachment] = useState<File | null>(null)

  const isFarms = m.table === 'farms'
  // Création de ferme : propriétaire d'au moins une ferme, ou premier accès.
  const allowCreate = isFarms ? isOwnerSomewhere || farms.length === 0 : canWrite(role, m.key)
  const allowEdit = isFarms
    ? (row: any) => {
        const r = farms.find((f) => f.id === row.id)?.role ?? null
        return canWrite(r, 'farms')
      }
    : () => canWrite(role, m.key)
  const allowDelete = !isFarms && canDelete(role)
  const allowExport = isFarms || canExport(role, m.key)

  async function load() {
    if (!farm && !isFarms) return
    setBusy(true)
    setError('')
    try {
      let q = db().from(m.table).select('*')
      if (!isFarms) q = q.eq('farm_id', farm)
      q = q.order(m.order, { ascending: false }).limit(300)
      const { data, error } = await q
      if (error) setError(frError(error))
      else setRows(data || [])
    } catch (e: any) {
      setError(frError(e, 'Erreur de chargement'))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [farm, m.table])

  useEffect(() => {
    if (!farm) return
    ;(async () => {
      try {
        const s = db()
        const entries = await Promise.all(
          Object.entries(RELATIONS)
            .filter(([key, [, , finance]]) => m.fields.some((f) => f.key === key) && (!finance || canSeeFinance(role)))
            .map(async ([key, [table, label]]) => {
              const { data } = await s.from(table).select(`id,${label}`).eq('farm_id', farm).limit(500)
              return [key, data || []] as const
            })
        )
        setRelations(Object.fromEntries(entries))
      } catch {
        setRelations({})
      }
    })()
  }, [farm, role, m.fields])

  const filtered = useMemo(
    () => rows.filter((r) => JSON.stringify(r).toLowerCase().includes(query.toLowerCase())),
    [rows, query]
  )

  if (!loading && !canView(role, m.key)) return <Forbidden what={`« ${m.label} »`} />

  function open(row?: any) {
    setAttachment(null)
    setEditing(row || null)
    const v: Record<string, any> = {}
    m.fields.forEach(
      (f) => {
        const val = row?.[f.key]
        v[f.key] =
          val === null || val === undefined
            ? f.type === 'date' && !row
              ? new Date().toISOString().slice(0, 10)
              : ''
            : typeof val === 'boolean'
              ? String(val)
              : val
      }
    )
    setForm(v)
  }

  function close() {
    setEditing(null)
    setForm(null)
    setAttachment(null)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!form) return
    if (!farm && !isFarms) return
    if (editing ? !allowEdit(editing) : !allowCreate) {
      setError('Votre rôle ne permet pas cette opération.')
      return
    }
    setBusy(true)
    setError('')
    const payload: any = { ...form, farm_id: farm }
    if (attachment && m.table === 'cash_transactions') {
      const path = `${farm}/${Date.now()}-${attachment.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
      const { error: uploadError } = await db()
        .storage.from('farm-documents')
        .upload(path, attachment, { upsert: false })
      if (uploadError) {
        setError(frError(uploadError))
        setBusy(false)
        return
      }
      payload.attachment_path = path
    }
    Object.keys(payload).forEach((k) => {
      if (payload[k] === '' || payload[k] === undefined) payload[k] = null
    })
    if (isFarms) delete payload.farm_id
    const s = db()
    let result: any
    if (isFarms && !editing) {
      result = await s.rpc('create_farm_with_owner', {
        p_name: payload.name,
        p_code: payload.code,
        p_country: payload.country,
      })
    } else {
      result = editing
        ? await s.from(m.table).update(payload).eq('id', editing.id)
        : await s.from(m.table).insert(payload)
    }
    if (result.error) setError(frError(result.error))
    else {
      close()
      if (isFarms && result.data) {
        await reload()
        setFarmId(result.data)
      }
      await load()
    }
    setBusy(false)
  }

  async function remove(row: any) {
    if (!allowDelete) return
    if (!confirm('Supprimer définitivement cet enregistrement ?')) return
    const { error } = await db().from(m.table).delete().eq('id', row.id)
    if (error) setError(frError(error))
    else load()
  }

  function exportCsv() {
    const csv = [
      m.fields.map((f) => JSON.stringify(f.label)).join(';'),
      ...filtered.map((r) => m.fields.map((f) => JSON.stringify(display(f, r[f.key], true))).join(';')),
    ].join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `ksavicogest-${m.key}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  // Valeur lisible en français : libellé de liste, nom lié, Oui/Non, date JJ/MM/AAAA.
  function display(f: Field, value: any, forCsv = false): string {
    const empty = forCsv ? '' : '—'
    if (value === null || value === undefined || value === '') return empty
    const fromList = optionLabel(f, value)
    if (fromList) return fromList
    const linked = relations[f.key]?.find((o) => o.id === value)
    if (linked) return linked.name
    if (typeof value === 'boolean') return value ? 'Oui' : 'Non'
    if (f.type === 'date' && /^\d{4}-\d{2}-\d{2}/.test(String(value))) {
      const [y, mo, d] = String(value).slice(0, 10).split('-')
      return `${d}/${mo}/${y}`
    }
    if (f.type === 'number' && !forCsv && !isNaN(Number(value))) return Number(value).toLocaleString('fr-FR')
    return String(value)
  }

  const showActions = filtered.some((r) => allowEdit(r)) || allowDelete

  return (
    <div className="content">
      <div className="pagehead">
        <div>
          <div className="eyebrow">KS Ferme intégrée / Gestion</div>
          <h1>{m.label}</h1>
          <div className="sub">{m.description}</div>
        </div>
        <div className="actions">
          {allowExport && (
            <>
              <button className="btn secondary" onClick={exportCsv}>
                <Download size={16} /> Export CSV
              </button>
              <button className="btn secondary" onClick={() => window.print()}>
                <Printer size={16} /> Imprimer / PDF
              </button>
            </>
          )}
          {allowCreate && (
            <button className="btn" onClick={() => open()}>
              <Plus size={16} /> Ajouter
            </button>
          )}
        </div>
      </div>

      <section className="card">
        <div className="toolbar">
          <div className="searchbox">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher dans les enregistrements…"
            />
          </div>
          <button className="iconbtn" onClick={load} title="Actualiser">
            <RefreshCw size={17} />
          </button>
        </div>

        {error && <div className="errorbox">{error}</div>}

        {!farm && !isFarms ? (
          <div className="empty">
            Aucune ferme accessible. Créez d’abord une exploitation dans le module Fermes.
          </div>
        ) : busy ? (
          <div className="empty">Chargement…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <ModuleIcon name={m.icon} size={28} />
            <strong>Aucune donnée pour le moment</strong>
            {allowCreate && <span>Ajoutez votre premier enregistrement pour commencer.</span>}
          </div>
        ) : (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  {m.fields.slice(0, 6).map((f) => (
                    <th key={f.key}>{f.label}</th>
                  ))}
                  {showActions && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    {m.fields.slice(0, 6).map((f) => (
                      <td key={f.key}>{display(f, r[f.key])}</td>
                    ))}
                    {showActions && (
                      <td>
                        <div className="rowactions">
                          {allowEdit(r) && (
                            <button className="iconbtn" onClick={() => open(r)} title="Modifier">
                              <Pencil size={15} />
                            </button>
                          )}
                          {allowDelete && (
                            <button className="iconbtn danger" onClick={() => remove(r)} title="Supprimer">
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="tablefoot">{filtered.length} enregistrement(s) affiché(s) · Maximum 300</div>
      </section>

      {form && (
        <div
          className="modalback"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close()
          }}
        >
          <form className="modal" onSubmit={save}>
            <div className="modalhead">
              <div>
                <div className="eyebrow">KSavicoGest / {m.label}</div>
                <h2>{editing ? 'Modifier' : 'Nouvel enregistrement'}</h2>
              </div>
              <button type="button" className="iconbtn" onClick={close}>
                <X size={18} />
              </button>
            </div>
            <div className="formgrid">
              {m.fields.map((f) => (
                <label key={f.key} className={f.type === 'textarea' ? 'span2' : ''}>
                  {f.label}
                  {relations[f.key] ? (
                    <select
                      required={f.required}
                      value={form[f.key] ?? ''}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    >
                      <option value="">Sélectionner…</option>
                      {relations[f.key].map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'select' ? (
                    <select
                      required={f.required}
                      value={form[f.key] ?? ''}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    >
                      <option value="">Sélectionner…</option>
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={form[f.key] ?? ''}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    />
                  ) : (
                    <input
                      required={f.required}
                      type={f.type || 'text'}
                      step={f.step}
                      value={form[f.key] ?? ''}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    />
                  )}
                </label>
              ))}
              {m.table === 'cash_transactions' ? (
                <label className="span2">
                  Justificatif (PDF, image ou tableur)
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png,.csv,.xlsx"
                    onChange={(e) => setAttachment(e.target.files?.[0] || null)}
                  />
                  {editing?.attachment_path && <small>Fichier déjà joint : {editing.attachment_path}</small>}
                </label>
              ) : null}
            </div>
            <div className="modalfoot">
              <button type="button" className="btn secondary" onClick={close}>
                Annuler
              </button>
              <button className="btn" disabled={busy}>
                <Save size={16} /> Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
