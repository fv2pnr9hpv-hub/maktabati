'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { authClient } from '@/lib/auth-client'
import { CalligraphyTitle } from '@/components/calligraphy-title'

const inputClass =
  'h-12 w-full rounded-2xl bg-card px-4 text-[15px] shadow-sm ring-1 ring-border outline-none placeholder:text-muted-foreground focus:ring-2 focus:ring-ring'

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const isSignUp = mode === 'sign-up'

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    const password = String(form.get('password') ?? '')
    const name = String(form.get('name') ?? '').trim()
    setError(null)
    setLoading(true)

    const { error } = isSignUp
      ? await authClient.signUp.email({ email, password, name })
      : await authClient.signIn.email({ email, password })

    setLoading(false)
    if (error) {
      console.error('Auth failed:', error)
      setError(isSignUp ? 'تعذّر إنشاء الحساب. تحقق من البيانات وحاول مجددًا.' : 'البريد الإلكتروني أو كلمة المرور غير صحيحة.')
      return
    }
    router.push('/')
    router.refresh()
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-5 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <Image src="/icon-192.png" alt="" width={72} height={72} className="rounded-2xl shadow-md" />
        {isSignUp ? (
          <h1 className="text-2xl font-bold">أنشئ مكتبتك</h1>
        ) : (
          <CalligraphyTitle name="welcome" className="h-9 max-w-full" />
        )}
        <p className="text-sm text-muted-foreground text-pretty">
          {isSignUp ? 'سجّل لتُحفظ كتبك وقائمة مطلوباتك في حسابك.' : 'سجّل الدخول لتصل إلى مكتبتك.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {isSignUp && (
          <div className="flex flex-col gap-2">
            <label htmlFor="name" className="text-sm font-medium">الاسم</label>
            <input id="name" name="name" required autoComplete="name" className={inputClass} />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-medium">البريد الإلكتروني</label>
          <input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            className={inputClass}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="text-sm font-medium">كلمة المرور</label>
          <input
            id="password"
            name="password"
            type="password"
            dir="ltr"
            required
            minLength={8}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            className={inputClass}
          />
          {isSignUp && <p className="text-xs text-muted-foreground">٨ أحرف على الأقل</p>}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-2 h-12 rounded-2xl bg-primary font-semibold text-primary-foreground shadow-sm transition-opacity disabled:opacity-60"
        >
          {loading ? 'لحظة…' : isSignUp ? 'إنشاء الحساب' : 'تسجيل الدخول'}
        </button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {isSignUp ? 'لديك حساب؟ ' : 'ليس لديك حساب؟ '}
        <Link href={isSignUp ? '/sign-in' : '/sign-up'} className="font-medium text-foreground underline-offset-4 hover:underline">
          {isSignUp ? 'سجّل الدخول' : 'أنشئ حسابًا'}
        </Link>
      </p>
    </main>
  )
}
