import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { daysTo, fmt, isLate, isOpenMaint, today, type Mgmt } from '@/lib/data'

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'bad' | 'good' }) {
  return (
    <Card>
      <CardHeader className="pb-1"><CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle></CardHeader>
      <CardContent>
        <div className={`text-3xl font-semibold tabular-nums ${tone === 'bad' ? 'text-destructive' : tone === 'good' ? 'text-emerald-700' : ''}`}>{value}</div>
        {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function Overview({ d }: { d: Mgmt }) {
  const ym = today().slice(0, 7)
  const late = d.payments.filter(isLate)
  const lateSum = late.reduce((s, p) => s + Number(p.amount), 0)
  const active = d.contracts.filter((c) => c.status === 'active')
  const ending = active.filter((c) => daysTo(c.end_date) <= 60)
  const paidMonth = d.payments
    .filter((p) => p.status === 'paid' && (p.paid_at ?? '').slice(0, 7) === ym)
    .reduce((s, p) => s + Number(p.paid_amount ?? p.amount), 0)
  const dueMonth = d.payments
    .filter((p) => p.status === 'due' && p.due_date.slice(0, 7) === ym)
    .reduce((s, p) => s + Number(p.amount), 0)
  const openMaint = d.maints.filter(isOpenMaint)

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="متأخرات التحصيل (ر.س)" value={fmt(lateSum)} hint={late.length ? `${late.length} دفعة متأخرة` : 'لا متأخرات'} tone={late.length ? 'bad' : 'good'} />
      <Stat label="مستحق هذا الشهر (ر.س)" value={fmt(dueMonth)} />
      <Stat label="محصّل هذا الشهر (ر.س)" value={fmt(paidMonth)} tone="good" />
      <Stat label="عقود تنتهي خلال 60 يوم" value={String(ending.length)} hint={`من ${active.length} عقد ساري`} />
      <Stat label="الملّاك" value={String(d.owners.length)} />
      <Stat label="العقارات المُدارة" value={String(d.properties.length)} />
      <Stat label="الإيجار السنوي (ر.س)" value={fmt(active.reduce((s, c) => s + Number(c.annual_rent), 0))} />
      <Stat label="بلاغات صيانة مفتوحة" value={String(openMaint.length)} hint={`${openMaint.filter((m) => m.priority === 'urgent').length} عاجل`} tone={openMaint.length ? 'bad' : 'good'} />
    </div>
  )
}
