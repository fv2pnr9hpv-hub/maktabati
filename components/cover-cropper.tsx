'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Cropper, { type Area } from 'react-easy-crop'
import { RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'

export function CoverCropper({
  src,
  onCancel,
  onConfirm,
}: {
  src: string
  onCancel: () => void
  onConfirm: (area: Area | null, rotation: number) => void
}) {
  const titleId = useId()
  const zoomId = useId()
  const straightenId = useId()
  const confirmRef = useRef<HTMLButtonElement>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [quarterTurns, setQuarterTurns] = useState(0)
  const [straighten, setStraighten] = useState(0)
  const [area, setArea] = useState<Area | null>(null)
  const rotation = quarterTurns * 90 + straighten

  const turn = (direction: 1 | -1) => setQuarterTurns((q) => (q + direction + 4) % 4)

  useEffect(() => {
    confirmRef.current?.focus()
  }, [])

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/60 p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onCancel()
        }
      }}
    >
      <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl bg-background p-5 shadow-xl">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-lg font-bold">
            قصّ صورة الغلاف
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">اسحب الصورة وكبّرها حتى يملأ الغلاف الإطار.</p>
        </div>

        <div className="relative h-[55dvh] max-h-[460px] w-full overflow-hidden rounded-2xl bg-foreground">
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            minZoom={1}
            maxZoom={4}
            aspect={2 / 3}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        </div>

        <div className="flex items-center gap-3">
          <ZoomOut className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <label htmlFor={zoomId} className="sr-only">
            التكبير
          </label>
          <input
            id={zoomId}
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-full accent-primary"
          />
          <ZoomIn className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => turn(1)}
            aria-label="تدوير 90 درجة باتجاه عقارب الساعة"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground ring-1 ring-border hover:bg-muted"
          >
            <RotateCw className="size-4" aria-hidden="true" />
          </button>
          <div className="flex flex-1 flex-col gap-1">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <label htmlFor={straightenId}>تعديل الميلان</label>
              <span dir="ltr" className="tabular-nums">
                {straighten > 0 ? `+${straighten}` : straighten}°
              </span>
            </div>
            <input
              id={straightenId}
              type="range"
              dir="ltr"
              min={-45}
              max={45}
              step={1}
              value={straighten}
              onChange={(e) => setStraighten(Number(e.target.value))}
              onDoubleClick={() => setStraighten(0)}
              className="w-full accent-primary"
            />
          </div>
          <button
            type="button"
            onClick={() => turn(-1)}
            aria-label="تدوير 90 درجة عكس عقارب الساعة"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground ring-1 ring-border hover:bg-muted"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <button
            ref={confirmRef}
            type="button"
            onClick={() => onConfirm(area, rotation)}
            disabled={!area}
            className="h-12 rounded-full bg-primary text-base font-semibold text-primary-foreground disabled:opacity-50"
          >
            استخدام الصورة
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onConfirm(null, rotation)}
              className="h-11 flex-1 rounded-full bg-secondary text-sm font-medium text-secondary-foreground"
            >
              بدون قصّ
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="h-11 flex-1 rounded-full bg-secondary text-sm font-medium text-secondary-foreground"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
