'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { Camera, Check, X } from 'lucide-react'

type Shot = { file: File; url: string }

export function MultiShotCapture({
  accept,
  max,
  validate,
  initial = [],
  onDone,
  onCancel,
}: {
  accept: string
  max: number
  validate: (file: File) => string | null
  initial?: File[]
  onDone: (files: File[]) => void
  onCancel: () => void
}) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [shots, setShots] = useState<Shot[]>(() =>
    initial.slice(0, max).map((file) => ({ file, url: URL.createObjectURL(file) })),
  )
  const [error, setError] = useState<string | null>(null)
  const shotsRef = useRef(shots)
  shotsRef.current = shots

  useEffect(() => () => shotsRef.current.forEach((s) => URL.revokeObjectURL(s.url)), [])

  const full = shots.length >= max

  const addShot = (list: FileList | null) => {
    const file = list?.[0]
    if (inputRef.current) inputRef.current.value = ''
    if (!file) return
    const invalid = validate(file)
    if (invalid) {
      setError(invalid)
      return
    }
    setError(null)
    setShots((prev) => (prev.length >= max ? prev : [...prev, { file, url: URL.createObjectURL(file) }]))
  }

  const removeShot = (index: number) => {
    setShots((prev) => {
      URL.revokeObjectURL(prev[index].url)
      return prev.filter((_, i) => i !== index)
    })
  }

  const finish = () => {
    const files = shots.map((s) => s.file)
    shots.forEach((s) => URL.revokeObjectURL(s.url))
    setShots([])
    onDone(files)
  }

  return (
    <section
      aria-label="تصوير عدة كتب"
      className="flex flex-col gap-3 rounded-xl bg-secondary/60 p-3 ring-1 ring-border"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {shots.length === 0
            ? 'صوّر غلاف الكتاب الأول'
            : `تم تصوير ${shots.length} من ${max} — يمكنك تصوير كتب أخرى`}
        </p>
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
          إلغاء
        </button>
      </div>

      {shots.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {shots.map((shot, i) => (
            <li key={shot.url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
              <img
                src={shot.url}
                alt={`صورة الكتاب ${i + 1}`}
                className="aspect-[2/3] w-14 rounded-md object-cover ring-1 ring-border"
              />
              <button
                type="button"
                onClick={() => removeShot(i)}
                aria-label={`حذف صورة الكتاب ${i + 1}`}
                className="absolute -top-1.5 -start-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        <label
          htmlFor={inputId}
          className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-background px-3 py-2 text-sm font-medium ring-1 ring-border transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
        >
          <Camera className="size-4" aria-hidden="true" />
          {shots.length === 0 ? 'التقاط صورة' : 'تصوير كتاب آخر'}
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={accept}
            capture="environment"
            className="sr-only"
            disabled={full}
            onChange={(e) => addShot(e.target.files)}
          />
        </label>
        <button
          type="button"
          onClick={finish}
          disabled={shots.length === 0}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Check className="size-4" aria-hidden="true" />
          {shots.length > 1 ? `مراجعة ${shots.length} كتب` : 'متابعة بكتاب واحد'}
        </button>
      </div>

      {full && <p className="text-xs text-muted-foreground">{`وصلت للحد الأقصى (${max} صور).`}</p>}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}
