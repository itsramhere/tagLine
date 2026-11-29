import { useCallback, useEffect, useId, useRef, useState, type ChangeEvent } from 'react'
import { useAnnounce } from '../../components/useAnnounce.ts'
import { getIncident } from '../../data/incidents.ts'
import { importRelayedTag } from '../../relay/importTag.ts'
import { decodeTag } from '../../relay/tagCode.ts'
import { STRINGS } from '../../strings.ts'

export interface ScanPanelProps {
  isOpen: boolean
  onClose: () => void
}

type CameraErrorKind = 'blocked' | 'missing'

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to decode image'))
    img.src = url
  })
}

export default function ScanPanel({ isOpen, onClose }: ScanPanelProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const lastScanRef = useRef<{ text: string; at: number }>({ text: '', at: 0 })

  const fileInputId = useId()
  const announce = useAnnounce()

  const [cameraError, setCameraError] = useState<CameraErrorKind | null>(null)
  const [statusText, setStatusText] = useState<string>('')
  const [retryCount, setRetryCount] = useState(0)

  const getCanvas = useCallback(() => {
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas')
    }
    return canvasRef.current
  }, [])

  const stopCamera = useCallback(() => {
    const stream = streamRef.current
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop()
      }
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const processDecodedText = useCallback(
    (text: string, fromFile: boolean) => {
      const now = Date.now()
      if (!fromFile && text === lastScanRef.current.text && now - lastScanRef.current.at < 3000) {
        return
      }
      lastScanRef.current = { text, at: now }

      const decoded = decodeTag(text)
      let message: string
      if (!decoded.ok) {
        message = STRINGS.relay.notATag
      } else {
        const outcome = importRelayedTag(decoded, getIncident().id, now)
        switch (outcome) {
          case 'added':
            message = STRINGS.relay.added(
              decoded.patient.tagNumber,
              STRINGS.categories[decoded.patient.category],
            )
            break
          case 'updated':
            message = STRINGS.relay.updated(decoded.patient.tagNumber)
            break
          case 'unchanged':
            message = STRINGS.relay.alreadyOnBoard(decoded.patient.tagNumber)
            break
          case 'wrong-incident':
            message = STRINGS.relay.wrongIncident
            break
          case 'rules-mismatch':
            message = STRINGS.relay.rulesMismatch(decoded.patient.tagNumber)
            break
        }
      }

      setStatusText(message)
      announce(message)
    },
    [announce],
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      stopCamera()
      return
    }

    let cancelled = false
    let timer: number | null = null

    async function start() {
      const { default: jsQR } = await import('jsqr')
      if (cancelled) return
      setCameraError(null)

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('missing')
        return
      }

      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        })
      } catch (error) {
        if (cancelled) return
        const name = error instanceof Error ? error.name : ''
        setCameraError(name === 'NotAllowedError' ? 'blocked' : 'missing')
        return
      }

      if (cancelled) {
        for (const track of stream.getTracks()) track.stop()
        return
      }

      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        void video.play().catch(() => undefined)
      }

      timer = window.setInterval(() => {
        const vid = videoRef.current
        if (!vid || vid.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) return
        if (vid.videoWidth === 0 || vid.videoHeight === 0) return

        const canvas = getCanvas()
        canvas.width = vid.videoWidth
        canvas.height = vid.videoHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) return

        ctx.drawImage(vid, 0, 0, canvas.width, canvas.height)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code?.data) {
          processDecodedText(code.data, false)
        }
      }, 200)
    }

    void start()

    return () => {
      cancelled = true
      if (timer !== null) window.clearInterval(timer)
      stopCamera()
    }
  }, [isOpen, retryCount, getCanvas, processDecodedText, stopCamera])

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const url = URL.createObjectURL(file)
    try {
      const [{ default: jsQR }, img] = await Promise.all([import('jsqr'), loadImage(url)])
      const width = img.naturalWidth || img.width
      const height = img.naturalHeight || img.height
      if (width === 0 || height === 0) {
        setStatusText(STRINGS.relay.noQrInPhoto)
        announce(STRINGS.relay.noQrInPhoto)
        return
      }

      const canvas = getCanvas()
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, 0, 0, width, height)

      const imageData = ctx.getImageData(0, 0, width, height)
      const code = jsQR(imageData.data, imageData.width, imageData.height)
      if (code?.data) {
        processDecodedText(code.data, true)
      } else {
        setStatusText(STRINGS.relay.noQrInPhoto)
        announce(STRINGS.relay.noQrInPhoto)
      }
    } catch {
      setStatusText(STRINGS.relay.noQrInPhoto)
      announce(STRINGS.relay.noQrInPhoto)
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="fixed inset-y-0 right-0 z-50 m-0 ml-auto h-full w-full max-w-lg flex-col gap-5 overflow-y-auto border-l border-line bg-bg p-6 text-text open:flex backdrop:bg-black/70"
    >
      <div className="flex items-center justify-between border-b border-line pb-4">
        <h2 className="text-[22px] font-bold">{STRINGS.relay.scanTitle}</h2>
        <button
          type="button"
          onClick={onClose}
          className="h-9 w-9 cursor-pointer border border-line2 text-[16px] hover:bg-raise"
          aria-label={STRINGS.common.close}
        >
          ✕
        </button>
      </div>

      {cameraError === 'blocked' ? (
        <div className="flex flex-col gap-3 border border-warn bg-warn-bg p-4 text-[15px] text-warn">
          <p>{STRINGS.relay.cameraBlocked}</p>
          <button
            type="button"
            onClick={() => {
              setCameraError(null)
              setRetryCount((n) => n + 1)
            }}
            className="h-10 self-start cursor-pointer border border-line2 bg-bg px-4 text-[14px] font-bold text-text hover:bg-raise"
          >
            {STRINGS.common.tryAgain}
          </button>
        </div>
      ) : cameraError === 'missing' ? (
        <div className="border border-line px-4 py-4 text-[15px] text-muted">
          {STRINGS.relay.noCamera}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            className="aspect-square w-full border border-line bg-black object-cover"
          />
          <p className="text-[14px] text-muted">{STRINGS.relay.scanning}</p>
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className={
          statusText
            ? 'min-h-[44px] border border-line px-3 py-2.5 text-[15px] font-semibold'
            : 'sr-only'
        }
      >
        {statusText}
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <label htmlFor={fileInputId} className="text-[14px] font-semibold text-muted">
          {STRINGS.relay.choosePhoto}
        </label>
        <input
          id={fileInputId}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="block w-full cursor-pointer border border-line2 p-2 text-[14px] text-text file:mr-3 file:cursor-pointer file:border-0 file:bg-raise file:px-3 file:py-1.5 file:text-[14px] file:font-semibold file:text-text"
        />
      </div>
    </dialog>
  )
}
