import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, X, Camera, Mail, Leaf, ScanLine, Bot } from 'lucide-react'
import toast from 'react-hot-toast'
import { db } from '../firebase'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { BACKEND_URL, CULTURES } from '../constants'
import { useLang } from '../i18n'
import { fileToCompressedDataURL } from '../utils/image'
import ResultatDiagnostic from '../components/ResultatDiagnostic'
import CameraCapture from '../components/CameraCapture'
import LoadingSpinner from '../components/LoadingSpinner'

export default function Diagnostic() {
  const { t } = useLang()
  const [cultureId, setCultureId] = useState('mais')
  const [image, setImage]         = useState(null)
  const [preview, setPreview]     = useState(null)
  const [source, setSource]       = useState('upload')   // 'upload' | 'camera'
  const [email, setEmail]         = useState('')
  const [nom, setNom]             = useState('')
  const [loading, setLoading]     = useState(false)
  const [resultat, setResultat]   = useState(null)
  const [imageB64, setImageB64]   = useState(null)   // image scannée en base64 (pour partage communauté)
  const [showCamera, setShowCamera] = useState(false)

  const culture = CULTURES[cultureId]

  const definirImage = (file, src) => {
    setImage(file)
    setPreview(URL.createObjectURL(file))
    setResultat(null)
    setImageB64(null)
    setSource(src)
  }

  const onDrop = useCallback(files => {
    const f = files[0]
    if (f) definirImage(f, 'upload')
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop, accept: { 'image/*': ['.jpg', '.jpeg', '.png'] }, maxFiles: 1,
  })

  const reinitImage = () => { setImage(null); setPreview(null); setResultat(null); setImageB64(null) }

  const analyser = async () => {
    if (!image) return
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('image', image)
      // Route avec validation Gemini : vérifie que l'image correspond bien à la
      // culture sélectionnée (cultureId) avant de diagnostiquer.
      const res  = await fetch(`${BACKEND_URL}/predict/valide/${cultureId}`, { method: 'POST', body: formData })
      const data = await res.json()
      setResultat(data)

      if (data.valide) {
        const ctx = data.saine
          ? `Feuille de ${culture.nom} saine (confiance ${data.confiance}%).`
          : `Feuille de ${culture.nom} atteinte de : ${data.maladie} (confiance ${data.confiance}%).`
        sessionStorage.setItem('dernierDiagnostic', ctx)
        // Stocke l'image scannée en base64 (compressée) pour un éventuel partage communauté
        try {
          const b64 = await fileToCompressedDataURL(image)
          setImageB64(b64)
          sessionStorage.setItem('dernierDiagnosticImage', b64)
        } catch { /* image non stockée, non bloquant */ }
        toast.success(data.saine ? 'Feuille saine détectée' : `Détecté : ${data.maladie}`)
      } else if (data.type_rejet === 'mauvaise_culture') {
        toast.error('Mauvaise culture sélectionnée — voir le détail ci-dessous')
      } else {
        toast.error('Image non prise en charge — voir le détail ci-dessous')
      }

      // Sauvegarde Firestore (anonyme par défaut, email facultatif)
      await addDoc(collection(db, 'diagnostics'), {
        culture: cultureId,
        cultureNom: culture.nom,
        email: email || null,
        nom: nom || null,
        source,
        date: serverTimestamp(),
        valide: !!data.valide,
        saine: data.saine ?? null,
        classe: data.classe ?? null,
        maladie: data.maladie || null,
        confiance: data.confiance ?? null,
        cultureDetectee: data.culture_detectee ?? null,
        typeRejet: data.type_rejet ?? null,
        resultat: data,
      })
    } catch (e) {
      toast.error('Erreur de connexion au serveur. Vérifiez que le backend est en ligne.')
    } finally {
      setLoading(false)
    }
  }

  const envoyerRapport = async () => {
    if (!resultat?.valide) return toast.error('Aucun résultat valide à envoyer')
    if (!email) return toast.error('Veuillez renseigner votre email pour recevoir le rapport')
    const tid = toast.loading('Génération et envoi du rapport PDF...')
    try {
      const res = await fetch(`${BACKEND_URL}/rapport/envoyer`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nom_agriculteur: nom || 'Agriculteur',
          email,
          culture: cultureId,
          date_analyse: new Date().toLocaleDateString('fr-FR'),
          resultat,
        }),
      })
      const data = await res.json()
      if (res.ok) toast.success('Rapport PDF envoyé par mail !', { id: tid })
      else toast.error(data.detail || "Échec de l'envoi", { id: tid })
    } catch {
      toast.error("Erreur lors de l'envoi", { id: tid })
    }
  }

  const partagerCommunaute = async () => {
    if (!resultat?.valide) return
    try {
      await addDoc(collection(db, 'messages_agri'), {
        authorName: nom || 'Agriculteur',
        authorId: 'anon',
        content: resultat.saine
          ? `Diagnostic partagé : feuille de ${resultat.culture} saine (confiance ${resultat.confiance}%)`
          : `Diagnostic partagé : ${resultat.maladie} sur ${resultat.culture} (confiance ${resultat.confiance}%)`,
        image: imageB64 || sessionStorage.getItem('dernierDiagnosticImage') || null,
        timestamp: serverTimestamp(),
        diag: { culture: resultat.culture, maladie: resultat.maladie, confiance: resultat.confiance, saine: resultat.saine },
      })
      toast.success('Diagnostic partagé avec la communauté !')
    } catch { toast.error('Erreur lors du partage') }
  }

  const ouvrirChat = () => {
    window.dispatchEvent(new CustomEvent('openChatbot'))
    toast('AgriBot ouvert avec le contexte de votre diagnostic', { icon: <Bot size={18} className="text-leaf-600" /> })
  }

  return (
    <div className="min-h-screen bg-earth-50 py-10">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">{t('diag.title')}</h1>
          <p className="text-slate-500">{t('diag.subtitle')}</p>
        </div>

        {/* Sélecteur de culture */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {Object.values(CULTURES).map(c => {
            const active = cultureId === c.id
            const Icon = c.icon
            return (
              <button key={c.id} onClick={() => { setCultureId(c.id); setResultat(null) }}
                className={`flex items-center gap-3 p-4 rounded-2xl border-2 transition-all text-left
                  ${active ? 'border-leaf-600 bg-white shadow-md' : 'border-slate-200 bg-white/60 hover:border-leaf-300'}`}>
                <span className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${active ? 'bg-leaf-600' : 'bg-leaf-100'}`}>
                  <Icon size={24} className={active ? 'text-white' : 'text-leaf-700'} />
                </span>
                <div>
                  <p className={`font-bold ${active ? 'text-leaf-700' : 'text-slate-700'}`}>{t(`culture.${c.id}`)}</p>
                  <p className="text-xs text-slate-500 leading-snug">{t(`culture.${c.id}Desc`)}</p>
                </div>
              </button>
            )
          })}
        </div>

        {/* Carte principale */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          {/* Zone image : upload ou caméra */}
          {!preview ? (
            <div>
              <div {...getRootProps()}
                className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all
                  ${isDragActive ? 'border-leaf-500 bg-leaf-50' : 'border-slate-300 hover:border-leaf-400 hover:bg-leaf-50/30 bg-slate-50'}`}>
                <input {...getInputProps()} />
                <div className="w-16 h-16 bg-leaf-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Upload size={28} className="text-leaf-600" />
                </div>
                <p className="font-semibold text-slate-700 mb-1">{isDragActive ? t('diag.dropActive') : `${t('diag.dropTitle')} ${t(`culture.${cultureId}`)}`}</p>
                <p className="text-sm text-slate-500">{t('diag.dropOr')} <span className="text-leaf-600 font-medium">{t('diag.browse')}</span></p>
                <p className="text-xs text-slate-400 mt-2">{t('diag.formats')}</p>
              </div>

              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs text-slate-400 font-medium">{t('diag.or')}</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>

              <button onClick={() => setShowCamera(true)}
                className="w-full flex items-center justify-center gap-2 border-2 border-leaf-200 text-leaf-700 font-semibold py-3.5 rounded-2xl hover:bg-leaf-50 transition">
                <Camera size={18} /> {t('diag.cameraBtn')}
              </button>
            </div>
          ) : (
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
              <img src={preview} alt="Aperçu" className="w-full max-h-72 object-contain p-2" />
              <span className="absolute top-3 left-3 bg-black/60 text-white text-xs px-2.5 py-1 rounded-lg flex items-center gap-1">
                {source === 'camera' ? <Camera size={12} /> : <Upload size={12} />} {source === 'camera' ? t('diag.camera') : t('diag.file')}
              </span>
              <button onClick={reinitImage}
                className="absolute top-3 right-3 bg-red-500 text-white rounded-xl p-1.5 hover:bg-red-600 transition shadow">
                <X size={16} />
              </button>
            </div>
          )}

          {/* Email facultatif */}
          <div className="mt-5 bg-earth-50 border border-earth-200 rounded-2xl p-4">
            <p className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-2">
              <Mail size={15} className="text-leaf-600" /> {t('diag.emailTitle')} <span className="text-xs font-normal text-slate-400">{t('diag.emailOptional')}</span>
            </p>
            <p className="text-xs text-slate-500 mb-3">{t('diag.emailDesc')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={nom} onChange={e => setNom(e.target.value)} placeholder={t('diag.namePh')}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-leaf-400 bg-white" />
              <input value={email} onChange={e => setEmail(e.target.value)} type="email" placeholder={t('diag.emailPh')}
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-leaf-400 bg-white" />
            </div>
          </div>

          {/* Bouton analyser */}
          <button onClick={analyser} disabled={!image || loading}
            className="mt-5 w-full flex items-center justify-center gap-2 bg-leaf-600 hover:bg-leaf-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold py-4 rounded-2xl transition text-base">
            {loading ? <LoadingSpinner size="sm" /> : <ScanLine size={20} />}
            {loading ? t('diag.analyzing') : t('diag.analyze')}
          </button>

          {loading && (
            <div className="mt-6 flex flex-col items-center gap-3 py-4">
              <LoadingSpinner size="lg" text={t('diag.loading')} />
              <p className="text-sm text-slate-400 text-center">{t('diag.loadingSub')}</p>
            </div>
          )}

          <ResultatDiagnostic
            resultat={resultat} cultureId={cultureId}
            onChat={ouvrirChat} onShare={partagerCommunaute} onRapport={envoyerRapport} />
        </div>

        {/* Note */}
        <div className="mt-6 flex items-start gap-2 text-xs text-slate-400">
          <Leaf size={14} className="flex-shrink-0 mt-0.5 text-leaf-500" />
          {t('diag.note')}
        </div>
      </div>

      {/* Vue caméra plein écran */}
      <AnimatePresence>
        {showCamera && (
          <CameraCapture
            onCapture={(file) => { definirImage(file, 'camera'); setShowCamera(false) }}
            onClose={() => setShowCamera(false)} />
        )}
      </AnimatePresence>
    </div>
  )
}
