import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Owner = { id: string; name: string; phone: string | null; email: string | null; fee_pct: number; notes: string | null }
export type Property = { id: string; owner_id: string; name: string; district: string | null; property_type: string; units: number | null }
export type Contract = {
  id: string; property_id: string; unit_label: string | null; tenant_name: string; tenant_phone: string | null
  start_date: string; end_date: string; annual_rent: number; payment_plan: string; status: 'active' | 'ended' | 'cancelled'
}
export type Payment = { id: string; contract_id: string; due_date: string; amount: number; paid_amount: number | null; paid_at: string | null; status: 'due' | 'paid' }
export type Maint = {
  id: string; property_id: string; title: string; status: string; priority: string; cost: number; created_at: string
}

export type Mgmt = {
  owners: Owner[]; properties: Property[]; contracts: Contract[]; payments: Payment[]; maints: Maint[]
}

const empty: Mgmt = { owners: [], properties: [], contracts: [], payments: [], maints: [] }

export function useMgmt(enabled: boolean) {
  const [data, setData] = useState<Mgmt>(empty)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setError(null)
    const q = (t: string, col: string, asc = true) => supabase.from(t).select('*').order(col, { ascending: asc })
    const [o, p, c, pay, m] = await Promise.all([
      q('owners', 'name'), q('managed_properties', 'name'), q('contracts', 'end_date'),
      q('payments', 'due_date'), q('maintenance_requests', 'created_at', false),
    ])
    const err = o.error || p.error || c.error || pay.error || m.error
    if (err) setError(err.message)
    else setData({ owners: o.data, properties: p.data, contracts: c.data, payments: pay.data, maints: m.data } as Mgmt)
    setLoading(false)
  }, [])

  useEffect(() => { if (enabled) void reload() }, [enabled, reload])
  return { data, loading, error, reload }
}

export const fmt = (n: number | string | null | undefined) =>
  Number(n ?? 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

const pad = (n: number) => String(n).padStart(2, '0')
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => ymd(new Date())
export const daysTo = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  const [ty, tm, td] = today().split('-').map(Number)
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(ty, tm - 1, td).getTime()) / 864e5)
}

export function waLink(phone: string, text: string) {
  let n = phone.replace(/\D/g, '')
  if (n.startsWith('05')) n = '966' + n.slice(1)
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`
}

export const isLate = (p: Payment) => p.status === 'due' && p.due_date < today()
export const isOpenMaint = (m: Maint) => ['new', 'in_progress', 'waiting'].includes(m.status)
