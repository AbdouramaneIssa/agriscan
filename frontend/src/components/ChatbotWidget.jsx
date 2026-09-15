import { useState, useRef, useEffect } from 'react'
import { X, Send, Bot, User, Mic, MicOff, RotateCcw, Minimize2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { BACKEND_URL, QUESTIONS_SUGGEREES } from '../constants'
import { useLang } from '../i18n'
import ChatMarkdown from './ChatMarkdown'
import SvgRobot from './SvgRobot'

// Positions où le robot se promène (le long du bord droit)
const POSITIONS = [
  { bottom: 24,  right: 24 },
  { bottom: 150, right: 24 },
  { bottom: 300, right: 24 },
  { bottom: 110, right: 24 },
]

// Sur téléphone le robot reste dans le coin : en se promenant il masquait le contenu
const POSITION_MOBILE = { bottom: 16, right: 12 }
const MQ_MOBILE = '(max-width: 639px)'

// Décale une position de la zone sûre (barre d'accueil de l'iPhone, encoche en paysage)
const avecZoneSure = ({ bottom, right }) => ({
  bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))`,
  right:  `calc(${right}px + env(safe-area-inset-right, 0px))`,
})

function useEstMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(MQ_MOBILE).matches)
  useEffect(() => {
    const mq = window.matchMedia(MQ_MOBILE)
    const onChange = e => setMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return mobile
}

const BIENVENUE = "Bonjour 👋 Je suis AgriBot, votre conseiller agricole. Je peux vous aider sur les maladies du maïs et du manioc, la prévention et les bonnes pratiques. Comment puis-je vous aider ?"

const BULLES = [
  "Pose-moi une question ! 🌱",
  "Besoin d'un conseil ? 🤖",
  "Parlons de tes cultures 🌽",
  "Une maladie t'inquiète ?",
  "Je suis là pour t'aider 👋",
]

export default function ChatbotWidget() {
  const { t } = useLang()
  const estMobile               = useEstMobile()
  const [open, setOpen]         = useState(false)
  const [messages, setMessages] = useState([{ role: 'model', content: BIENVENUE }])
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [listening, setListening] = useState(false)
  const [inclureContexte, setInclureContexte] = useState(false)
  const [touched, setTouched]   = useState(false)
  const [marche, setMarche]     = useState(false)
  const [posIdx, setPosIdx]     = useState(0)
  const [bulleIdx, setBulleIdx] = useState(0)
  const [menuOuvert, setMenuOuvert] = useState(false)
  const messagesRef             = useRef(null)
  const recognitionRef          = useRef(null)

  useEffect(() => {
    if (open) return
    const id = setInterval(() => setBulleIdx(i => (i + 1) % BULLES.length), 3500)
    return () => clearInterval(id)
  }, [open])

  useEffect(() => {
    if (open || estMobile) return
    const id = setInterval(() => {
      setMarche(true)
      setPosIdx(p => (p + 1) % POSITIONS.length)
      setTimeout(() => setMarche(false), 1400)
    }, 11000)
    return () => clearInterval(id)
  }, [open, estMobile])

  // Sur téléphone le chat couvre tout l'écran : on bloque le défilement de la page dessous
  useEffect(() => {
    if (!(open && estMobile)) return
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = avant }
  }, [open, estMobile])

  useEffect(() => {
    const el = messagesRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading])

  // Ouverture déclenchée depuis un résultat de diagnostic → on active le contexte
  useEffect(() => {
    const handler = () => { setOpen(true); setInclureContexte(true) }
    window.addEventListener('openChatbot', handler)
    return () => window.removeEventListener('openChatbot', handler)
  }, [])

  // Menu burger ouvert : le robot se masque pour ne pas chevaucher ses boutons
  useEffect(() => {
    const handler = e => setMenuOuvert(Boolean(e.detail))
    window.addEventListener('menuMobile', handler)
    return () => window.removeEventListener('menuMobile', handler)
  }, [])

  const contexteSession = () => {
    try { return sessionStorage.getItem('dernierDiagnostic') } catch { return null }
  }
  const diag = contexteSession()

  const envoyer = async (texte) => {
    const msg = texte || input.trim()
    if (!msg) return
    setInput('')
    const newMessages = [...messages, { role: 'user', content: msg }]
    setMessages(newMessages)
    setLoading(true)
    try {
      const contexte = inclureContexte ? diag : null
      const historique = newMessages.slice(1, -1).map(m => ({ role: m.role, content: m.content }))
      const res = await fetch(`${BACKEND_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, contexte, historique }),
      })
      const data = await res.json()
      setMessages(prev => [...prev, { role: 'model', content: data.reponse || "Désolé, je n'ai pas pu répondre." }])
    } catch {
      setMessages(prev => [...prev, { role: 'model', content: "Erreur de connexion au serveur. Vérifiez que le backend est en ligne." }])
    } finally {
      setLoading(false)
    }
  }

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return
    const r = new SR()
    r.lang = 'fr-FR'
    r.onresult = e => { setInput(e.results[0][0].transcript); setListening(false) }
    r.onerror = () => setListening(false)
    r.onend = () => setListening(false)
    recognitionRef.current = r
    r.start()
    setListening(true)
  }

  const reset = () => setMessages([{ role: 'model', content: BIENVENUE }])

  return (
    <>
      {/* Robot mascotte — sur téléphone, le chat ouvert a son propre bouton de fermeture */}
      {!(open && estMobile) && !(menuOuvert && !open) && (
      <div
        className="robot-widget fixed z-50 flex flex-col items-end gap-1"
        style={avecZoneSure(open ? { bottom: 24, right: 24 } : estMobile ? POSITION_MOBILE : POSITIONS[posIdx])}>

        <AnimatePresence mode="wait">
          {!open && (
            <motion.div
              key={bulleIdx}
              initial={{ opacity: 0, y: 8, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.85 }}
              transition={{ duration: 0.35 }}
              className="relative mr-2 max-w-[150px] sm:max-w-[190px] bg-white text-slate-700 text-xs sm:text-sm font-semibold px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl shadow-lg border border-slate-100">
              {BULLES[bulleIdx]}
              <span className="absolute -bottom-1.5 right-5 sm:right-7 w-3 h-3 bg-white border-r border-b border-slate-100 rotate-45" />
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setOpen(!open)}
          onMouseEnter={() => setTouched(true)}
          onMouseLeave={() => setTouched(false)}
          aria-label={open ? 'Fermer le chat' : 'Ouvrir AgriBot'}
          className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none">
          {open
            ? <span className="flex items-center justify-center w-14 h-14 rounded-full bg-leaf-600 text-white shadow-lg"><X size={24} /></span>
            : <SvgRobot marche={marche} touched={touched} width={estMobile ? 64 : 88} />
          }
        </button>
      </div>
      )}

      {/* Chat panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed z-[60] inset-0 h-[100dvh] w-full sm:inset-auto sm:bottom-24 sm:right-6 sm:w-96 sm:h-[520px] sm:max-h-[calc(100dvh-7rem)] bg-white sm:rounded-2xl shadow-2xl sm:border border-slate-200 flex flex-col overflow-hidden">

            {/* Header */}
            <div className="bg-gradient-to-r from-leaf-700 to-leaf-600 p-4 pt-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
                  <Bot size={18} className="text-white" />
                </div>
                <div>
                  <p className="text-white font-semibold text-sm">{t('widget.headerName')}</p>
                  <p className="text-leaf-200 text-xs">{t('widget.headerSub')}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={reset} className="p-2 sm:p-1.5 hover:bg-white/10 rounded-lg transition text-white/80 hover:text-white" title="Réinitialiser">
                  <RotateCcw size={estMobile ? 18 : 15} />
                </button>
                <button onClick={() => setOpen(false)} aria-label="Fermer le chat"
                  className="p-2 sm:p-1.5 hover:bg-white/10 rounded-lg transition text-white/80 hover:text-white">
                  {estMobile ? <X size={20} /> : <Minimize2 size={15} />}
                </button>
              </div>
            </div>

            {/* Questions suggérées */}
            <div className="px-3 py-2 border-b border-slate-100 flex gap-2 overflow-x-auto scrollbar-hide">
              {QUESTIONS_SUGGEREES.slice(0, 4).map((q, i) => (
                <button key={i} onClick={() => envoyer(q)}
                  className="flex-shrink-0 text-xs bg-leaf-50 text-leaf-700 px-3 py-1.5 rounded-full hover:bg-leaf-100 transition font-medium">
                  {q.slice(0, 28)}…
                </button>
              ))}
            </div>

            {/* Toggle contexte du dernier diagnostic */}
            {diag && (
              <button onClick={() => setInclureContexte(v => !v)}
                className={`mx-3 mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs transition ${inclureContexte ? 'bg-leaf-50 border-leaf-200 text-leaf-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                <span className="truncate">{inclureContexte ? `✓ ${t('widget.contextOn')}` : t('widget.contextOff')}</span>
                <span className={`relative w-8 h-4 rounded-full flex-shrink-0 transition ${inclureContexte ? 'bg-leaf-600' : 'bg-slate-300'}`}>
                  <span className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform ${inclureContexte ? 'translate-x-4' : ''}`} />
                </span>
              </button>
            )}

            {/* Messages */}
            <div ref={messagesRef} className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide">
              {messages.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center
                    ${m.role === 'user' ? 'bg-leaf-600' : 'bg-leaf-100'}`}>
                    {m.role === 'user' ? <User size={13} className="text-white" /> : <Bot size={13} className="text-leaf-700" />}
                  </div>
                  <div className={`max-w-[75%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed
                    ${m.role === 'user'
                      ? 'bg-leaf-600 text-white rounded-tr-sm whitespace-pre-wrap'
                      : 'bg-slate-100 text-slate-700 rounded-tl-sm'}`}>
                    {m.role === 'user' ? m.content : <ChatMarkdown>{m.content}</ChatMarkdown>}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex gap-2">
                  <div className="w-7 h-7 bg-leaf-100 rounded-full flex items-center justify-center">
                    <Bot size={13} className="text-leaf-700" />
                  </div>
                  <div className="bg-slate-100 px-4 py-3 rounded-2xl rounded-tl-sm flex gap-1">
                    {[0, 1, 2].map(i => (
                      <motion.div key={i} className="w-1.5 h-1.5 bg-leaf-400 rounded-full"
                        animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Input zone */}
            <div className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-100 bg-white">
              <div className="flex items-end gap-2 bg-slate-50 rounded-xl p-2 border border-slate-200 focus-within:border-leaf-400 transition">
                <textarea
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoyer() } }}
                  placeholder={t('widget.inputPh')}
                  rows={1}
                  // 16 px minimum sur téléphone : en dessous, Safari iOS zoome sur le champ au focus
                  className="flex-1 bg-transparent text-base sm:text-sm text-slate-700 resize-none outline-none placeholder-slate-400 leading-6 sm:leading-5 max-h-24"
                  style={{ minHeight: '20px' }}
                />
                <div className="flex gap-1">
                  <button onClick={listening ? () => { recognitionRef.current?.stop(); setListening(false) } : startVoice}
                    className={`p-1.5 rounded-lg transition ${listening ? 'bg-red-100 text-red-600 animate-pulse' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200'}`}>
                    {listening ? <MicOff size={16} /> : <Mic size={16} />}
                  </button>
                  <button onClick={() => envoyer()} disabled={!input.trim() || loading}
                    className="p-1.5 bg-leaf-600 text-white rounded-lg hover:bg-leaf-700 transition disabled:opacity-40 disabled:cursor-not-allowed">
                    <Send size={15} />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
