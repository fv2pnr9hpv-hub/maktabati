'use client'

import { useId, useRef, useState } from 'react'
import { Camera, ImagePlus, Trash2 } from 'lucide-react'
import type { Area } from 'react-easy-crop'
import { CoverCropper } from '@/components/cover-cropper'
import { MultiShotCapture } from '@/components/multi-shot-capture'

const MAX_MULTI_SHOTS = 15

const MAX_FILE_BYTES = 15 * 1024 * 1024
const MAX_COVER_WIDTH = 480
const MAX_SCAN_SIDE = 1280
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

type ImageSource = ImageBitmap | HTMLCanvasElement

function drawToDataUrl(source: ImageSource, area: Area, scale: number, quality: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(area.width * scale))
  canvas.height = Math.max(1, Math.round(area.height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', quality)
}

// react-easy-crop reports crop pixels relative to the rotated image's bounding box,
// so the image is rotated into that box before the crop area is cut out.
function rotateImage(bitmap: ImageBitmap, degrees: number): ImageSource {
  const normalized = ((degrees % 360) + 360) % 360
  if (normalized === 0) return bitmap
  const radians = (normalized * Math.PI) / 180
  const sin = Math.abs(Math.sin(radians))
  const cos = Math.abs(Math.cos(radians))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * cos + bitmap.height * sin)
  canvas.height = Math.round(bitmap.width * sin + bitmap.height * cos)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate(radians)
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2)
  return canvas
}

export function validateImageFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return 'الصيغ المدعومة: JPG أو PNG أو WebP.'
  if (file.size > MAX_FILE_BYTES) return 'حجم الصورة كبير جداً (الحد الأقصى 15 ميغابايت).'
  return null
}

export async function prepareImages(file: File, crop: Area | null, rotation: number) {
  const bitmap = await createImageBitmap(file)
  try {
    const source = rotateImage(bitmap, rotation)
    const area = crop
      ? {
          x: Math.max(0, Math.round(crop.x)),
          y: Math.max(0, Math.round(crop.y)),
          width: Math.min(source.width, Math.round(crop.width)),
          height: Math.min(source.height, Math.round(crop.height)),
        }
      : { x: 0, y: 0, width: source.width, height: source.height }
    const cover = drawToDataUrl(source, area, Math.min(1, MAX_COVER_WIDTH / area.width), 0.82)
    const scan = drawToDataUrl(source, area, Math.min(1, MAX_SCAN_SIDE / Math.max(area.width, area.height)), 0.85)
    return { cover, scan }
  } finally {
    bitmap.close()
  }
}

const buttonClass =
  'flex cursor-pointer items-center gap-1.5 rounded-xl bg-secondary px-3 py-2 text-sm font-medium text-secondary-foreground ring-1 ring-border transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50'

export function CoverPicker({
  value,
  onChange,
  onImage,
  onMultipleFiles,
  disabled,
  hint,
}: {
  value?: string
  onChange: (url?: string) => void
  onImage?: (scanDataUrl: string) => void
  onMultipleFiles?: (files: File[]) => void
  disabled?: boolean
  hint?: string
}) {
  const uploadId = useId()
  const cameraId = useId()
  const errorId = useId()
  const hintId = useId()
  const uploadRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<{ file: File; url: string } | null>(null)
  const [multiShot, setMultiShot] = useState<File[] | null>(null)
  const inactive = busy || disabled || pending !== null || multiShot !== null

  const resetInputs = () => {
    if (uploadRef.current) uploadRef.current.value = ''
    if (cameraRef.current) cameraRef.current.value = ''
  }

  const closeCropper = () => {
    if (pending) URL.revokeObjectURL(pending.url)
    setPending(null)
    resetInputs()
  }

  const handleFiles = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    if (files.length === 0) return
    setError(null)
    if (files.length > 1 && onMultipleFiles) {
      resetInputs()
      onMultipleFiles(files)
      return
    }
    const file = files[0]
    const invalid = validateImageFile(file)
    if (invalid) {
      setError(invalid)
      resetInputs()
      return
    }
    setPending({ file, url: URL.createObjectURL(file) })
  }

  const handleCameraShot = (list: FileList | null) => {
    if (!onMultipleFiles) return handleFiles(list)
    const file = list?.[0]
    resetInputs()
    if (!file) return
    setError(null)
    const invalid = validateImageFile(file)
    if (invalid) {
      setError(invalid)
      return
    }
    setMultiShot([file])
  }

  const finishMultiShot = (files: File[]) => {
    setMultiShot(null)
    if (files.length === 0) return
    if (files.length > 1) {
      onMultipleFiles?.(files)
      return
    }
    setPending({ file: files[0], url: URL.createObjectURL(files[0]) })
  }

  const applyCrop = async (area: Area | null, rotation: number) => {
    if (!pending) return
    const { file } = pending
    closeCropper()
    setBusy(true)
    try {
      const { cover, scan } = await prepareImages(file, area, rotation)
      onChange(cover)
      onImage?.(scan)
    } catch {
      setError('تعذّرت قراءة الصورة. جرّب صورة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">
        صورة الغلاف <span className="font-normal text-muted-foreground">(اختياري)</span>
      </span>
      <div className="flex items-center gap-3">
        <div className="flex aspect-[2/3] w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary ring-1 ring-border">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
            <img src={value} alt="معاينة صورة الغلاف" className="size-full object-cover" />
          ) : (
            <ImagePlus className="size-5 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap gap-2">
            <label htmlFor={cameraId} className={buttonClass}>
              <Camera className="size-4" aria-hidden="true" />
              تصوير الغلاف
              <input
                ref={cameraRef}
                id={cameraId}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                capture="environment"
                className="sr-only"
                disabled={inactive}
                aria-describedby={describedBy}
                onChange={(e) => handleCameraShot(e.target.files)}
              />
            </label>
            <label htmlFor={uploadId} className={buttonClass}>
              <ImagePlus className="size-4" aria-hidden="true" />
              {busy ? 'جارٍ التحميل…' : value ? 'تغيير الصورة' : 'رفع صورة الغلاف'}
              <input
                ref={uploadRef}
                id={uploadId}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                multiple={Boolean(onMultipleFiles)}
                className="sr-only"
                disabled={inactive}
                aria-describedby={describedBy}
                onChange={(e) => handleFiles(e.target.files)}
              />
            </label>
          </div>
          {value && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              disabled={inactive}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              إزالة
            </button>
          )}
        </div>
      </div>
      {multiShot && onMultipleFiles && (
        <MultiShotCapture
          accept={ACCEPTED_TYPES.join(',')}
          max={MAX_MULTI_SHOTS}
          validate={validateImageFile}
          initial={multiShot}
          onCancel={() => setMultiShot(null)}
          onDone={finishMultiShot}
        />
      )}
      {hint && (
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {pending && <CoverCropper src={pending.url} onCancel={closeCropper} onConfirm={applyCrop} />}
    </div>
  )
}
