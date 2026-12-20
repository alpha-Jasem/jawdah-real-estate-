import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { supabase } from '@/lib/supabase'
import type { Mgmt, Owner } from '@/lib/data'

type Draft = { id?: string; name: string; phone: string; email: string; fee_pct: string }
const blank: Draft = { name: '', phone: '', email: '', fee_pct: '0' }

export default function Owners({ d, reload }: { d: Mgmt; reload: () => Promise<void> }) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  const edit = (o: Owner) => setDraft({ id: o.id, name: o.name, phone: o.phone ?? '', email: o.email ?? '', fee_pct: String(o.fee_pct) })

  async function save() {
    if (!draft) return
    const fee = Number(draft.fee_pct)
    if (!draft.name.trim()) return toast.error('اكتب اسم المالك')
    if (!(fee >= 0 && fee <= 100)) return toast.error('نسبة الأتعاب بين 0 و100')
    setSaving(true)
    const row = { name: draft.name.trim(), phone: draft.phone.trim() || null, email: draft.email.trim() || null, fee_pct: fee }
    const { error } = draft.id ? await supabase.from('owners').update(row).eq('id', draft.id) : await supabase.from('owners').insert(row)
    setSaving(false)
    if (error) return toast.error('تعذّر الحفظ: ' + error.message)
    toast.success('تم الحفظ')
    setDraft(null)
    await reload()
  }

  async function remove(o: Owner) {
    const props = d.properties.filter((p) => p.owner_id === o.id)
    const msg = `حذف المالك «${o.name}»؟` + (props.length ? `\nسيُحذف معه ${props.length} عقار مع عقودها ودفعاتها، ولا يمكن التراجع.` : '')
    if (!confirm(msg)) return
    const { error } = await supabase.from('owners').delete().eq('id', o.id)
    if (error) return toast.error('تعذّر الحذف: ' + error.message)
    await reload()
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>الملّاك</CardTitle>
        <Button onClick={() => setDraft(blank)}>+ مالك جديد</Button>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow><TableHead>الاسم</TableHead><TableHead>الجوال</TableHead><TableHead>الأتعاب</TableHead><TableHead>العقارات</TableHead><TableHead /></TableRow>
          </TableHeader>
          <TableBody>
            {d.owners.length === 0 && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">لا يوجد ملّاك بعد. أضف أول مالك.</TableCell></TableRow>}
            {d.owners.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-medium">{o.name}</TableCell>
                <TableCell dir="ltr" className="text-end">{o.phone ?? '-'}</TableCell>
                <TableCell>{o.fee_pct}%</TableCell>
                <TableCell>{d.properties.filter((p) => p.owner_id === o.id).length}</TableCell>
                <TableCell className="flex justify-end gap-2">
                  <Button variant="outline" size="sm" onClick={() => edit(o)}>تعديل</Button>
                  <Button variant="outline" size="sm" className="text-destructive" onClick={() => remove(o)}>حذف</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{draft?.id ? 'تعديل مالك' : 'مالك جديد'}</DialogTitle></DialogHeader>
          {draft && (
            <div className="grid gap-3">
              <div className="grid gap-1.5"><Label htmlFor="o-name">الاسم</Label><Input id="o-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5"><Label htmlFor="o-phone">الجوال</Label><Input id="o-phone" dir="ltr" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></div>
                <div className="grid gap-1.5"><Label htmlFor="o-fee">نسبة الأتعاب %</Label><Input id="o-fee" type="number" min={0} max={100} step="0.1" value={draft.fee_pct} onChange={(e) => setDraft({ ...draft, fee_pct: e.target.value })} /></div>
              </div>
              <div className="grid gap-1.5"><Label htmlFor="o-email">البريد</Label><Input id="o-email" dir="ltr" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>إلغاء</Button>
            <Button onClick={save} disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
