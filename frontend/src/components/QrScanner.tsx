import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode, Html5QrcodeScannerState, Html5QrcodeSupportedFormats } from 'html5-qrcode'

const ELEMENT_ID = 'qr-reader'

type Props = {
  /** Called with the raw text inside the QR every time one is decoded (several times a second). */
  onScan: (text: string) => void
}

/** Turns a getUserMedia / html5-qrcode failure into something door staff can act on. */
function describeCameraError(err: unknown): string {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err)
  if (/NotAllowed|Permission/i.test(text)) {
    return 'Camera access was blocked. Allow the camera for this site in the browser settings, then try again.'
  }
  if (/NotFound|Requested device not found|no camera/i.test(text)) {
    return 'No camera found on this device. Use "Type code" instead.'
  }
  if (/NotReadable|in use/i.test(text)) {
    return 'The camera is being used by another app. Close it and try again.'
  }
  return `Could not start the camera: ${text}`
}

/**
 * Live camera view that decodes QR codes with html5-qrcode.
 * Uses the back camera on phones. The camera stops when this component unmounts.
 */
export default function QrScanner({ onScan }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(true)

  // Keep the latest callback without restarting the camera on every render
  const onScanRef = useRef(onScan)
  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    // Browsers only allow the camera on https:// or localhost
    if (!window.isSecureContext) {
      setError('The camera only works over HTTPS (or on localhost). Use "Type code" instead.')
      setStarting(false)
      return
    }

    const scanner = new Html5Qrcode(ELEMENT_ID, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    })

    const started = scanner
      .start(
        { facingMode: 'environment' },
        {
          fps: 10,
          // square scan box at 70% of the shorter side of the video
          qrbox: (width, height) => {
            const size = Math.floor(Math.min(width, height) * 0.7)
            return { width: size, height: size }
          },
        },
        (decodedText) => onScanRef.current(decodedText),
        () => {}, // called for every frame with no QR in it; ignore
      )
      .then(() => true)
      .catch((err) => {
        setError(describeCameraError(err))
        return false
      })
      .finally(() => setStarting(false))

    // Cleanup runs on unmount (and twice in dev because of StrictMode).
    // Wait for start() to settle first, otherwise stop() throws "not running".
    return () => {
      started.then(async (ok) => {
        if (!ok) return
        const state = scanner.getState()
        if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
          await scanner.stop().catch(() => {})
        }
        scanner.clear()
      })
    }
  }, [])

  return (
    <div className="scanner">
      <div id={ELEMENT_ID} className="scanner-view" />
      {starting && !error && <p className="muted scanner-status">Starting camera…</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}
    </div>
  )
}
