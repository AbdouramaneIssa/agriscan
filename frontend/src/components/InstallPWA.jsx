import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Download, X, Leaf } from 'lucide-react'
import { useLang } from '../i18n'

/**
 * Invite d'installation PWA (« Ajouter à l'écran d'accueil »).
 * Apparaît quand le navigateur émet `beforeinstallprompt` (Android/Chrome/Edge).
 * Sur iOS, l'installation se fait via Partager → « Sur l'écran d'accueil » (pas d'event).
 */
export default function InstallPWA() {
  const { t } = useLang()
  const [deferred, setDeferred] = useState(null)
  const [visible, setVisible]   = useState(false)

  useEffect(() => {
    // Déjà installée (mode standalone) → ne rien afficher
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone
    if (standalone) return
    if (localStorage.getItem('pwaInstallDismissed') === '1') return

    const onPrompt = (e) => {
      e.preventDefault()
      setDeferred(e)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)

    const onInstalled = () => { setVisible(false); setDeferred(null) }
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const installer = async () => {
    if (!deferred) return
    deferred.prompt()
    try { await deferred.userChoice } catch {}
    setDeferred(null)
    setVisible(false)
  }

  const fermer = () => {
    setVisible(false)
    localStorage.setItem('pwaInstallDismissed', '1')
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }}
          className="fixed bottom-4 left-4 z-50 max-w-[320px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 bg-leaf-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <Leaf size={22} className="text-white" />
            </div>
            <div className="flex-1">
              <p className="font-bold text-slate-800 text-sm leading-tight">{t('pwa.install')}</p>
              <p className="text-xs text-slate-500 mt-0.5">{t('pwa.desc')}</p>
              <div className="flex items-center gap-2 mt-3">
                <button onClick={installer}
                  className="flex items-center gap-1.5 bg-leaf-600 hover:bg-leaf-700 text-white text-sm font-semibold px-3.5 py-2 rounded-xl transition">
                  <Download size={15} /> {t('pwa.install')}
                </button>
                <button onClick={fermer}
                  className="text-sm text-slate-500 hover:text-slate-700 px-2 py-2">
                  {t('pwa.later')}
                </button>
              </div>
            </div>
            <button onClick={fermer} className="text-slate-400 hover:text-slate-600 p-1 -mt-1 -mr-1">
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
