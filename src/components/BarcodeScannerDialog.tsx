import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { AlertTriangle, Camera, ImageUp, Smartphone, Upload } from 'lucide-react'
import { BoldButton, BoldDialog, BoldSelect } from './index'

const SUPPORTED_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
]

function createBarcodeReader(tryHarder = false): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>()
  hints.set(DecodeHintType.POSSIBLE_FORMATS, SUPPORTED_FORMATS)
  if (tryHarder) {
    hints.set(DecodeHintType.TRY_HARDER, true)
  }
  return new BrowserMultiFormatReader(hints)
}

/**
 * Decodes a barcode from an image File entirely in the browser.
 * Falls back to canvas downscaling + contrast enhancement for large/dim phone photos.
 */
async function decodeBarcodeFromImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file)
  try {
    try {
      const res = await createBarcodeReader(false).decodeFromImageUrl(objectUrl)
      return res.getText()
    } catch {
      // Retry with TRY_HARDER + resized/high-contrast canvas pre-processing
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('Could not load image'))
        el.src = objectUrl
      })

      const maxDim = 1400
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1))
      const w = Math.max(1, Math.round((img.naturalWidth || 640) * scale))
      const h = Math.max(1, Math.round((img.naturalHeight || 480) * scale))

      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas unavailable')

      ctx.filter = 'grayscale(1) contrast(1.35)'
      ctx.drawImage(img, 0, 0, w, h)

      const res = createBarcodeReader(true).decodeFromCanvas(canvas)
      return res.getText()
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export interface ScannerStatusBanner {
  message: string
  tone?: 'success' | 'warning' | 'error'
  actionLabel?: string
  onAction?: () => void
}

interface BarcodeScannerDialogProps {
  open: boolean
  title?: string
  keepOpenOnScan?: boolean
  statusBanner?: ScannerStatusBanner | null
  onScan: (code: string) => void | Promise<void>
  onClose: () => void
}

type ActiveMode = 'camera' | 'upload'

export function BarcodeScannerDialog({
  open,
  title = 'Scan Barcode',
  keepOpenOnScan = false,
  statusBanner,
  onScan,
  onClose,
}: BarcodeScannerDialogProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const lastScannedRef = useRef<{ code: string; at: number } | null>(null)
  const uploadInputRef = useRef<HTMLInputElement | null>(null)
  const captureInputRef = useRef<HTMLInputElement | null>(null)
  const onScanRef = useRef(onScan)
  onScanRef.current = onScan

  const [mode, setMode] = useState<ActiveMode>('camera')
  const [cameraAttempt, setCameraAttempt] = useState(0)
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const [decodingImage, setDecodingImage] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop()
    } catch {
      // Ignore stop errors
    }
    controlsRef.current = null
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    const videoEl = videoRef.current
    if (videoEl) {
      if (videoEl.srcObject) {
        const s = videoEl.srcObject as MediaStream
        s.getTracks().forEach((track) => track.stop())
      }
      videoEl.srcObject = null
    }
  }, [])

  const handleDecoded = useCallback(
    (rawText: string) => {
      const code = rawText.trim()
      if (!code) return
      const now = Date.now()
      const last = lastScannedRef.current
      if (last && last.code === code && now - last.at < 1500) {
        return
      }
      lastScannedRef.current = { code, at: now }
      void onScanRef.current(code)
      if (!keepOpenOnScan) {
        stopCamera()
        onClose()
      }
    },
    [keepOpenOnScan, onClose, stopCamera]
  )

  // Reset state when dialog opens or closes
  useEffect(() => {
    if (!open) {
      stopCamera()
      lastScannedRef.current = null
      setCameraError(null)
      setImageError(null)
      setCameraStarting(false)
      return
    }
    setMode('camera')
    setCameraError(null)
    setImageError(null)
    setCameraAttempt((c) => c + 1)
  }, [open, stopCamera])

  // Stop camera if component unmounts (e.g. route change)
  useEffect(() => {
    return () => stopCamera()
  }, [stopCamera])

  // Start live camera when in camera mode
  useEffect(() => {
    if (!open || mode !== 'camera') {
      stopCamera()
      return
    }

    if (!window.isSecureContext) {
      setCameraError(
        'Live camera needs HTTPS or localhost. On this page, use "Take photo" or "Upload barcode image" below.'
      )
      return
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'This browser does not support live camera access. Use "Take photo" or "Upload barcode image" below.'
      )
      return
    }

    let cancelled = false
    setCameraError(null)
    setCameraStarting(true)

    const startCamera = async () => {
      stopCamera()
      try {
        const constraints: MediaStreamConstraints = selectedDeviceId
          ? { video: { deviceId: { exact: selectedDeviceId } }, audio: false }
          : { video: { facingMode: { ideal: 'environment' } }, audio: false }

        const stream = await navigator.mediaDevices.getUserMedia(constraints)
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream

        // Refresh device list now that permission is granted so labels and rear cameras are populated
        const devices = await BrowserMultiFormatReader.listVideoInputDevices().catch(() => [])
        if (!cancelled && devices.length > 0) {
          setCameras(devices)
          if (!selectedDeviceId) {
            const activeTrack = stream.getVideoTracks()[0]
            const activeId = activeTrack?.getSettings?.().deviceId
            const preferred =
              activeId ||
              devices.find((d) => /back|rear|environment/i.test(d.label))?.deviceId ||
              devices[0].deviceId
            if (preferred) setSelectedDeviceId(preferred)
          }
        }

        if (!videoRef.current) return
        const reader = createBarcodeReader(false)
        const controls = await reader.decodeFromStream(stream, videoRef.current, (result) => {
          if (cancelled || !result) return
          handleDecoded(result.getText())
        })
        if (cancelled) {
          controls.stop()
        } else {
          controlsRef.current = controls
        }
      } catch (err) {
        if (cancelled) return
        const name = err instanceof Error ? err.name : ''
        const msg = err instanceof Error ? err.message : ''
        if (name === 'NotAllowedError' || /denied|permission/i.test(msg)) {
          setCameraError(
            'Camera permission is blocked. Allow camera access in your browser settings and tap "Use camera" again, or use "Take photo" / "Upload barcode image".'
          )
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || /no.*device/i.test(msg)) {
          setCameraError(
            'No camera was found on this device. Use "Take photo" on a phone, "Upload barcode image", or a USB scanner.'
          )
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setCameraError(
            'Camera is currently in use by another app. Close the other app and tap "Use camera" again, or use "Take photo" / "Upload barcode image".'
          )
        } else {
          setCameraError(
            'Could not start the camera. Tap "Use camera" to retry, or use "Take photo" / "Upload barcode image".'
          )
        }
      } finally {
        if (!cancelled) setCameraStarting(false)
      }
    }

    void startCamera()

    return () => {
      cancelled = true
      stopCamera()
    }
  }, [open, mode, selectedDeviceId, cameraAttempt, handleDecoded, stopCamera])

  const processImageFile = async (file: File) => {
    setImageError(null)
    setDecodingImage(true)
    try {
      const code = await decodeBarcodeFromImageFile(file)
      handleDecoded(code)
    } catch {
      setImageError(
        'Could not detect a supported barcode (EAN-13, EAN-8, UPC-A, UPC-E, or Code 128) in this picture. Try a closer, well-lit photo.'
      )
    } finally {
      setDecodingImage(false)
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) {
      setMode('upload')
      void processImageFile(file)
    }
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) void processImageFile(file)
  }

  const bannerToneClass =
    statusBanner?.tone === 'error'
      ? 'bg-[#E5484D] text-white'
      : statusBanner?.tone === 'warning'
        ? 'bg-[#FFD6A5] text-[#0B1230]'
        : 'bg-[#C9F7D5] text-[#0B1230]'

  return (
    <BoldDialog
      open={open}
      onClose={() => {
        stopCamera()
        onClose()
      }}
      title={title}
      description="Supports EAN-13, EAN-8, UPC-A, UPC-E, and Code 128. Nothing is recorded or uploaded."
      maxWidthClass="max-w-lg"
      footer={
        <BoldButton
          size="sm"
          variant={keepOpenOnScan ? 'primary' : 'secondary'}
          onClick={() => {
            stopCamera()
            onClose()
          }}
        >
          {keepOpenOnScan ? 'Done' : 'Cancel'}
        </BoldButton>
      }
    >
      <div className="space-y-3">
        {statusBanner && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[var(--ss-border)] px-3 py-2 text-xs font-bold ${bannerToneClass}`}
          >
            <span>{statusBanner.message}</span>
            {statusBanner.actionLabel && statusBanner.onAction && (
              <BoldButton
                size="sm"
                variant="secondary"
                onClick={() => {
                  stopCamera()
                  statusBanner.onAction?.()
                }}
              >
                {statusBanner.actionLabel}
              </BoldButton>
            )}
          </div>
        )}

        {/* Always-visible 3 scan options */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <BoldButton
            size="sm"
            variant={mode === 'camera' ? 'primary' : 'secondary'}
            leftIcon={<Camera className="h-4 w-4 shrink-0" />}
            onClick={() => {
              setMode('camera')
              setCameraError(null)
              setImageError(null)
              setCameraAttempt((c) => c + 1)
            }}
            className="w-full"
          >
            Use camera
          </BoldButton>

          <BoldButton
            size="sm"
            variant="secondary"
            leftIcon={<Smartphone className="h-4 w-4 shrink-0" />}
            disabled={decodingImage}
            onClick={() => captureInputRef.current?.click()}
            className="w-full"
          >
            Take photo
          </BoldButton>

          <BoldButton
            size="sm"
            variant={mode === 'upload' ? 'primary' : 'secondary'}
            leftIcon={<ImageUp className="h-4 w-4 shrink-0" />}
            onClick={() => {
              stopCamera()
              setMode('upload')
              setImageError(null)
            }}
            className="w-full"
          >
            Upload barcode image
          </BoldButton>
        </div>

        {/* Hidden file inputs for Take photo (rear camera capture) and Upload image */}
        <input
          ref={captureInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />

        {mode === 'camera' && (
          <>
            {cameras.length > 1 && !cameraError && (
              <BoldSelect
                label="Camera"
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </BoldSelect>
            )}

            {cameraError ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-xl border-2 border-[var(--ss-border)] bg-[#FFD6A5] p-3 text-xs font-semibold text-[#0B1230]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{cameraError}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<Smartphone className="h-4 w-4" />}
                    onClick={() => captureInputRef.current?.click()}
                  >
                    Take photo
                  </BoldButton>
                  <BoldButton
                    size="sm"
                    variant="secondary"
                    leftIcon={<ImageUp className="h-4 w-4" />}
                    onClick={() => {
                      setMode('upload')
                      uploadInputRef.current?.click()
                    }}
                  >
                    Upload barcode image
                  </BoldButton>
                </div>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-2xl border-2 border-[var(--ss-border)] bg-black">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  autoPlay
                  className="h-56 w-full object-cover sm:h-64"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-28 w-4/5 max-w-xs rounded-xl border-2 border-[#FFC93C] shadow-[0_0_0_9999px_rgba(11,18,48,0.35)]" />
                </div>
                <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#0B1230]/80 px-3 py-1 text-[11px] font-semibold text-white">
                  <Camera className="h-3.5 w-3.5 text-[#FFC93C]" />
                  <span>{cameraStarting ? 'Starting camera...' : 'Align barcode inside the frame'}</span>
                </div>
              </div>
            )}
          </>
        )}

        {(mode === 'upload' || decodingImage || imageError) && (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`space-y-2 rounded-2xl border-2 border-dashed p-4 text-center transition-colors ${
              isDragging
                ? 'border-[var(--ss-blue)] bg-[var(--ss-pale-blue)]/40'
                : 'border-[var(--ss-border)] bg-[var(--ss-raised)]'
            }`}
          >
            <Upload className="mx-auto h-5 w-5 text-[var(--ss-blue)]" />
            <div className="text-xs font-bold">
              {decodingImage ? 'Reading barcode from picture...' : 'Drop a barcode image here, or choose a file'}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <BoldButton
                size="sm"
                variant="secondary"
                disabled={decodingImage}
                onClick={() => uploadInputRef.current?.click()}
              >
                Choose Image
              </BoldButton>
              <BoldButton
                size="sm"
                variant="secondary"
                disabled={decodingImage}
                onClick={() => captureInputRef.current?.click()}
              >
                Take Photo
              </BoldButton>
            </div>
            {imageError && <p className="text-xs font-semibold text-[#E5484D]">{imageError}</p>}
          </div>
        )}
      </div>
    </BoldDialog>
  )
}
