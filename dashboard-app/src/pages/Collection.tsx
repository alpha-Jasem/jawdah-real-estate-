import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { supabase } from '@/lib/supabase'
import { daysTo, fmt, isLate, today, waLink, type Mgmt, type Payment } from '@/lib/data'

const FILTERS: Record<string, string> = { open: 'غير المدفوعة', late: 'المتأخرة', month: 'هذا الشهر', paid: 'المدفوعة', all: 'الكل' }

export default function Collection({ d, reload }: { d: Mgmt; reload: () => Promise<void> }) {
  const [f, setF] = useState('open')
  const ym = today().slice(0, 7)
  const rows = d.payments
    .filter((p) => f === 'all' || (f === 'open' && p.status === 'due') || (f === 'late' && isLate(p)) ||
      (f === 'month' && p.due_date.slice(0, 7) === ym) || (f === 'paid' && p.status === 'paid'))
    .slice(0, 300)

  async function setPaid(p: Payment, paid: boolean) {
    const patch = paid ? { status: 'paid', paid_at: today(), paid_amount: p.amount } : { status: 'due', paid_at: null, paid_amount: null }
    const { error } = await supabase.from('payments').update(patch).eq('id', p.id)
    if (error) return toast.error('تعذّر التحديث: ' + error.message)
    await reload()
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>الدفعات</CardTitle>
        <Select value={f} onValueChange={(v) => v && setF(v)}>
          <SelectTrigger className="w-44" aria-label="تصفية الدفعات"><SelectValue>{FILTERS[f]}</SelectValue></SelectTrigger>
          <SelectContent>{Object.entries(FILTERS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader><TableRow><TableHead>الاستحقاق</TableHead><TableHead>المستأجر</TableHead><TableHead>العقار</TableHead><TableHead>المبلغ</TableHead><TableHead>الحالة</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>
            {rows.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">لا توجد دفعات في هذا العرض.</TableCell></TableRow>}
            {rows.map((p) => {
              const c = d.contracts.find((x) => x.id === p.contract_id)
              const pr = c && d.properties.find((x) => x.id === c.property_id)
              const msg = c ? `السلام عليكم ${c.tenant_name}، نذكّركم بسداد إيجار ${pr?.name ?? 'العقار'}${c.unit_label ? ` (${c.unit_label})` : ''} بمبلغ ${fmt(p.amount)} ر.س المستحق بتاريخ ${p.due_date}. شكراً لكم، جودة العقارية.` : ''
              return (
                <TableRow key={p.id}>
                  <TableCell><bdi>{p.due_date}</bdi></TableCell>
                  <TableCell>{c?.tenant_name ?? '-'}</TableCell>
                  <TableCell>{pr?.name ?? '-'}{c?.unit_label && <div className="text-xs text-muted-foreground">{c.unit_label}</div>}</TableCell>
                  <TableCell className="font-medium tabular-nums">{fmt(p.amount)}</TableCell>
                  <TableCell>
                    {p.status === 'paid' ? <Badge className="bg-emerald-100 text-emerald-800">مدفوعة <bdi>{p.paid_at}</bdi></Badge>
                      : isLate(p) ? <Badge variant="destructive">متأخرة {-daysTo(p.due_date)} يوم</Badge>
                      : <Badge variant="secondary">مستحقة</Badge>}
                  </TableCell>
                  <TableCell className="flex justify-end gap-2">
                    {p.status === 'paid'
                      ? <Button variant="outline" size="sm" onClick={() => setPaid(p, false)}>تراجع</Button>
                      : <>
                          <Button size="sm" onClick={() => setPaid(p, true)}>تم الدفع</Button>
                          {c?.tenant_phone && <a className="inline-flex h-7 items-center rounded-lg border px-2.5 text-[0.8rem] hover:bg-muted" target="_blank" rel="noopener noreferrer" href={waLink(c.tenant_phone, msg)}>تذكير</a>}
                        </>}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
