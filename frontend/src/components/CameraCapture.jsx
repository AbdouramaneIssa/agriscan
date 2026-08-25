import { useRef, useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { Camera, X, SwitchCamera, Zap } from 'lucide-react'
import toast from 'react-hot-toast'

/**
 * Capture photo depuis la caméra (webcam ou caméra arrière du téléphone).
 * onCapture(file) reçoit un objet File (image/jpeg) prêt à être envoyé au backend.
 * onClose() ferme la vue caméra.
 */
export default function CameraCapture({ onCapture, onClose }) {
  const videoRef  = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const [facingMode, setFacingMode] = useState('environment') // 'environment' = caméra arrière (mobile)
  const [ready, setReady]           = useState(false)
  const [error, setError]           = useState(null)

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
  }, [])

  const startStream = useCallback(async (mode) => {
    stopStream()
    setReady(false)
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setReady(true)
    } catch (e) {
      console.error(e)
      setError("Impossible d'accéder à la caméra. Autorisez l'accès dans votre navigateur.")
    }
  }, [stopStream])

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("La caméra n'est pas prise en charge par ce navigateur.")
      return
    }
    startStream(facingMode)
    return stopStream
  }, [facingMode, startStream, stopStream])

  const basculerCamera = () => setFacingMode(m => (m === 'environment' ? 'user' : 'environment'))

  const capturer = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !ready) return
    const w = video.videoWidth, h = video.videoHeight
    if (!w || !h) return toast.error("La caméra n'est pas encore prête")
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d').drawImage(video, 0, 0, w, h)
    canvas.toBlob((blob) => {
      if (!blob) return toast.error('Échec de la capture')
      const file = new File([blob], `capture_${Date.now()}.jpg`, { type: 'image/jpeg' })
      stopStream()
      onCapture(file)
    }, 'image/jpeg', 0.92)
  }

  const fermer = () => { stopStream(); onClose() }

  return (
    <div className="fixed inset-0 z-[60] bg-black/90 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-between mb-3">
          <p className="text-white font-semibold flex items-center gap-2"><Camera size={18} /> Prise de vue</p>
          <button onClick={fermer} className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition">
            <X size={20} />
          </button>
        </div>

        <div className="relative rounded-2xl overflow-hidden bg-black aspect-square border border-white/10">
          {error ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 text-white/80 gap-3">
              <Camera size={36} className="opacity-50" />
              <p className="text-sm">{error}</p>
            </div>
          ) : (
            <>
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {/* Cadre de visée */}
              <div className="pointer-events-none absolute inset-6 border-2 border-white/40 rounded-2xl" />
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-10 h-10 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                </div>
              )}
            </>
          )}
        </div>

        <p className="text-center text-white/60 text-xs mt-3">
          Cadrez bien la feuille dans le carré, puis capturez.
        </p>

        {/* Contrôles */}
        <div className="flex items-center justify-center gap-6 mt-5">
          <button onClick={basculerCamera} disabled={!!error}
            className="flex flex-col items-center gap-1 text-white/80 hover:text-white disabled:opacity-30 transition">
            <span className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition">
              <SwitchCamera size={20} />
            </span>
            <span className="text-xs">Pivoter</span>
          </button>

          <motion.button whileTap={{ scale: 0.9 }} onClick={capturer} disabled={!ready || !!error}
            className="w-18 h-18 p-1 rounded-full bg-white disabled:opacity-40 shadow-lg"
            style={{ width: 72, height: 72 }}>
            <span className="block w-full h-full rounded-full border-4 border-leaf-600 flex items-center justify-center">
              <Zap size={26} className="text-leaf-600" />
            </span>
          </motion.button>

          <button onClick={fermer}
            className="flex flex-col items-center gap-1 text-white/80 hover:text-white transition">
            <span className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition">
              <X size={20} />
            </span>
            <span className="text-xs">Annuler</span>
          </button>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  )
}
