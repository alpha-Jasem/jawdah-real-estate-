import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Toaster, toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { isLate, useMgmt } from '@/lib/data'
import Overview from '@/pages/Overview'
import Owners from '@/pages/Owners'
import Collection from '@/pages/Collection'

const TABS = [
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'owners', label: 'الملّاك' },
  { id: 'collection', label: 'التحصيل' },
] as const
type Tab = (typeof TABS)[number]['id']

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (error) toast.error('تعذّر تسجيل الدخول، تحقق من البريد وكلمة المرور')
  }

  return (
    <div className="grid min-h-svh place-items-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="جودة العقارية" className="mb-2 h-10 w-auto self-start" />
          <CardTitle className="text-xl">لوحة التحكم</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5"><Label htmlFor="email">البريد الإلكتروني</Label><Input id="email" type="email" dir="ltr" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="grid gap-1.5"><Label htmlFor="pw">كلمة المرور</Label><Input id="pw" type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <Button type="submit" disabled={busy}>{busy ? 'جارٍ الدخول...' : 'دخول'}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function Shell({ session }: { session: Session }) {
  const [tab, setTab] = useState<Tab>((location.hash.slice(1) as Tab) || 'overview')
  const { data, loading, error, reload } = useMgmt(true)
  const lateN = data.payments.filter(isLate).length

  useEffect(() => { location.hash = tab }, [tab])

  return (
    <div className="min-h-svh bg-muted/30">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <img src={`${import.meta.env.BASE_URL}logo.png`} alt="جودة العقارية" className="h-8 w-auto" />
          <nav aria-label="الأقسام" className="flex flex-1 gap-1 overflow-x-auto">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors ${tab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
                {t.label}
                {t.id === 'collection' && lateN > 0 && <span className="rounded-full bg-destructive px-1.5 text-[11px] text-white">{lateN}</span>}
              </button>
            ))}
          </nav>
          <span className="hidden text-xs text-muted-foreground sm:inline" dir="ltr">{session.user.email}</span>
          <Button variant="outline" size="sm" onClick={() => supabase.auth.signOut()}>خروج</Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4">
        {error && <p role="alert" className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">تعذّر تحميل البيانات: {error}</p>}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
        ) : tab === 'overview' ? <Overview d={data} />
          : tab === 'owners' ? <Owners d={data} reload={reload} />
          : <Collection d={data} reload={reload} />}
      </main>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <>
      {session === undefined ? <div className="grid min-h-svh place-items-center text-muted-foreground">جارٍ التحميل...</div> : session ? <Shell session={session} /> : <Login />}
      <Toaster position="top-center" dir="rtl" />
    </>
  )
}
