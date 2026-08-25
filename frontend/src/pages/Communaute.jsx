import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, LogOut, Users, Share2, Lock, Leaf, LogIn, Sprout, ImagePlus, X } from 'lucide-react'
import { auth, db } from '../firebase'
import {
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  updateProfile, signOut, onAuthStateChanged,
} from 'firebase/auth'
import {
  collection, addDoc, onSnapshot, orderBy, query, limit, serverTimestamp,
} from 'firebase/firestore'
import toast from 'react-hot-toast'
import LoadingSpinner from '../components/LoadingSpinner'
import { useLang } from '../i18n'
import { fileToCompressedDataURL } from '../utils/image'

function getInitiales(nom) {
  return (nom || 'A').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}
function hashCouleur(str) {
  const couleurs = ['bg-leaf-500', 'bg-emerald-500', 'bg-maize-500', 'bg-amber-600', 'bg-lime-600', 'bg-green-600', 'bg-teal-500', 'bg-yellow-600']
  let hash = 0
  for (let i = 0; i < (str || '').length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash)
  return couleurs[Math.abs(hash) % couleurs.length]
}
function tempsRelatif(ts) {
  if (!ts) return ''
  const diff = (Date.now() - ts.toDate().getTime()) / 1000
  if (diff < 60)    return "à l'instant"
  if (diff < 3600)  return `il y a ${Math.floor(diff / 60)} min`
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)}h`
  return ts.toDate().toLocaleDateString('fr-FR')
}

/* ── Formulaire de connexion inline ── */
function LoginInline({ onLogin }) {
  const { t } = useLang()
  const [form, setForm]       = useState({ nom: '', email: '', mdp: '' })
  const [loading, setLoading] = useState(false)
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }))

  const submit = async () => {
    if (!form.email || !form.mdp) return toast.error('Email et mot de passe requis')
    setLoading(true)
    try {
      // Le compte existe → connexion
      const cred = await signInWithEmailAndPassword(auth, form.email, form.mdp)
      toast.success(`Bienvenue, ${cred.user.displayName || form.email} !`)
      onLogin(cred.user)
    } catch (err) {
      // Le compte n'existe pas → création puis connexion automatique
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        try {
          const cred = await createUserWithEmailAndPassword(auth, form.email, form.mdp)
          if (form.nom) await updateProfile(cred.user, { displayName: form.nom })
          toast.success(`Compte créé ! Bienvenue, ${form.nom || form.email} !`)
          onLogin(cred.user)
        } catch (err2) {
          toast.error(err2.code === 'auth/weak-password' ? 'Mot de passe trop court (min. 6 caractères)' : (err2.message || 'Erreur lors de la création du compte'))
        }
      } else {
        toast.error(err.code === 'auth/wrong-password' ? 'Mot de passe incorrect' : (err.message || 'Identifiants incorrects'))
      }
    } finally {
      setLoading(false)
    }
  }

  const champ = "px-3.5 py-2.5 border border-leaf-200 rounded-xl text-sm bg-leaf-50/40 focus:outline-none focus:border-leaf-500 focus:ring-2 focus:ring-leaf-500/25 focus:bg-white transition placeholder-slate-400"

  return (
    <div className="bg-gradient-to-b from-leaf-50 to-white border-t border-leaf-100 p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-9 h-9 bg-leaf-600 rounded-xl flex items-center justify-center flex-shrink-0">
          <LogIn size={17} className="text-white" />
        </div>
        <div>
          <p className="font-bold text-slate-800 text-sm leading-tight">{t('comm.loginPrompt')}</p>
          <p className="text-xs text-slate-500">{t('comm.loginBtn')}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <input value={form.nom} onChange={e => set('nom', e.target.value)} placeholder={t('comm.namePh')} className={champ} />
        <input value={form.email} onChange={e => set('email', e.target.value)} type="email" placeholder={t('comm.emailPh')} className={champ} />
        <input value={form.mdp} onChange={e => set('mdp', e.target.value)} type="password" placeholder={t('comm.mdpPh')}
          onKeyDown={e => e.key === 'Enter' && submit()} className={champ} />
      </div>
      <button onClick={submit} disabled={loading}
        className="mt-3.5 w-full flex items-center justify-center gap-2 bg-leaf-600 hover:bg-leaf-700 disabled:bg-slate-300 text-white font-bold py-3 rounded-xl transition shadow-sm">
        {loading ? <LoadingSpinner size="sm" /> : <LogIn size={17} />}
        {loading ? t('comm.loggingIn') : t('comm.loginBtn')}
      </button>
      <p className="text-center text-xs text-slate-400 mt-2.5 flex items-center justify-center gap-1">
        <Lock size={11} /> {t('comm.loginHint')}
      </p>
    </div>
  )
}

export default function Communaute() {
  const { t } = useLang()
  const [user, setUser]         = useState(null)
  const [checking, setChecking] = useState(true)
  const [messages, setMessages] = useState([])
  const [input, setInput]       = useState('')
  const [sending, setSending]   = useState(false)
  const [attach, setAttach]     = useState(null)   // image jointe (base64)
  const [attaching, setAttaching] = useState(false)
  const bottomRef = useRef(null)
  const fileRef   = useRef(null)

  const dernierDiag = (() => { try { return sessionStorage.getItem('dernierDiagnostic') } catch { return null } })()

  // Session persistante (Firebase conserve la session jusqu'à déconnexion)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => { setUser(u); setChecking(false) })
    return unsub
  }, [])

  // Messages en temps réel (visibles même sans connexion)
  useEffect(() => {
    localStorage.setItem('lastVisitCommunaute', new Date().toISOString())
    const q = query(collection(db, 'messages_agri'), orderBy('timestamp', 'asc'), limit(100))
    const unsub = onSnapshot(q, snap => setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
    return unsub
  }, [])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])

  const logout = async () => {
    await signOut(auth)
    setUser(null)
    toast.success('Déconnexion réussie')
  }

  const posterMessage = async ({ content = '', image = null, diag = null }) => {
    await addDoc(collection(db, 'messages_agri'), {
      authorName: user.displayName || user.email,
      authorId:   user.uid,
      content,
      image:      image || null,
      timestamp:  serverTimestamp(),
      diag,
    })
  }

  const envoyer = async () => {
    const msg = input.trim()
    if (!user) return toast.error('Connectez-vous pour écrire')
    if (!msg && !attach) return
    setSending(true)
    const img = attach
    setInput(''); setAttach(null)
    try {
      await posterMessage({ content: msg, image: img })
    } catch { toast.error("Erreur lors de l'envoi") }
    finally { setSending(false) }
  }

  const choisirImage = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) return toast.error('Fichier image uniquement')
    setAttaching(true)
    try {
      setAttach(await fileToCompressedDataURL(f))
    } catch { toast.error('Image invalide') }
    finally { setAttaching(false) }
  }

  const partager = async () => {
    if (!user) return toast.error('Connectez-vous pour partager')
    if (!dernierDiag) return toast.error('Aucun diagnostic récent dans cette session')
    let img = null
    try { img = sessionStorage.getItem('dernierDiagnosticImage') } catch {}
    try {
      await posterMessage({ content: `Diagnostic partagé : ${dernierDiag}`, image: img, diag: { info: dernierDiag } })
      toast.success('Diagnostic partagé !')
    } catch { toast.error("Erreur lors de l'envoi") }
  }

  if (checking) return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner size="lg" text={t('comm.checking')} />
    </div>
  )

  return (
    <div className="min-h-screen bg-earth-50 py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">{t('comm.title')}</h1>
          <p className="text-slate-500">{t('comm.subtitle')}</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col" style={{ height: '72vh' }}>
          {/* Header */}
          <div className="bg-gradient-to-r from-leaf-700 to-leaf-600 px-5 py-4 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <Users size={20} className="text-white" />
              </div>
              <div>
                <p className="text-white font-bold">{t('comm.header')}</p>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 bg-leaf-300 rounded-full animate-pulse" />
                  <p className="text-leaf-200 text-xs">{messages.length} {t('comm.messages')}</p>
                </div>
              </div>
            </div>
            {user && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 ${hashCouleur(user.displayName || user.email)} rounded-xl flex items-center justify-center text-white text-xs font-bold`}>
                    {getInitiales(user.displayName || user.email)}
                  </div>
                  <span className="text-white text-sm font-medium hidden sm:block">{user.displayName || user.email}</span>
                </div>
                <button onClick={logout}
                  className="p-2 hover:bg-white/10 text-white/80 hover:text-white rounded-xl transition">
                  <LogOut size={18} />
                </button>
              </div>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3 scrollbar-hide">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-slate-400">
                <Leaf size={40} className="mb-3 opacity-30" />
                <p className="font-medium">{t('comm.empty1')}</p>
                <p className="text-sm">{t('comm.empty2')}</p>
              </div>
            )}
            {messages.map(m => {
              const isMe = user && m.authorId === user.uid
              return (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-3 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div className={`w-9 h-9 ${hashCouleur(m.authorName || '')} rounded-xl flex-shrink-0 flex items-center justify-center text-white text-xs font-bold shadow-sm`}>
                    {getInitiales(m.authorName)}
                  </div>
                  <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                    <div className="flex items-center gap-2">
                      {!isMe && <span className="text-xs font-semibold text-slate-600">{m.authorName}</span>}
                      <span className="text-xs text-slate-400">{tempsRelatif(m.timestamp)}</span>
                    </div>
                    {m.image && (
                      <a href={m.image} target="_blank" rel="noopener noreferrer"
                        className={`block overflow-hidden rounded-2xl border border-black/5 shadow-sm ${isMe ? 'self-end' : 'self-start'}`}>
                        <img src={m.image} alt="pièce jointe" loading="lazy"
                          className="max-h-56 w-auto object-cover hover:opacity-95 transition" />
                      </a>
                    )}
                    {m.content && (
                      <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm
                        ${isMe ? 'bg-leaf-600 text-white rounded-tr-sm' : 'bg-slate-100 text-slate-700 rounded-tl-sm'}`}>
                        {m.content}
                      </div>
                    )}
                  </div>
                </motion.div>
              )
            })}
            <div ref={bottomRef} />
          </div>

          {/* Zone de saisie OU login inline */}
          {user ? (
            <div className="flex-shrink-0 p-4 border-t border-slate-100 bg-white">
              {dernierDiag && (
                <div className="mb-3 flex items-center justify-between bg-leaf-50 border border-leaf-200 rounded-xl px-4 py-2.5">
                  <span className="text-sm text-leaf-700 flex items-center gap-1.5"><Sprout size={15} /> {t('comm.shareBanner')}</span>
                  <button onClick={partager}
                    className="flex items-center gap-1.5 text-xs font-semibold text-leaf-700 hover:text-leaf-900 bg-white border border-leaf-200 px-3 py-1.5 rounded-lg transition">
                    <Share2 size={13} /> {t('comm.share')}
                  </button>
                </div>
              )}
              {/* Aperçu de l'image jointe */}
              {(attach || attaching) && (
                <div className="mb-3 flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2.5 w-fit">
                  {attaching ? (
                    <div className="flex items-center gap-2 text-sm text-slate-500 px-2 py-6"><LoadingSpinner size="sm" /> {t('comm.attaching')}</div>
                  ) : (
                    <div className="relative">
                      <img src={attach} alt="" className="h-20 w-20 object-cover rounded-lg" />
                      <button onClick={() => setAttach(null)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow hover:bg-red-600 transition">
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl px-3 py-2.5 focus-within:border-leaf-400 transition">
                <input ref={fileRef} type="file" accept="image/*" onChange={choisirImage} className="hidden" />
                <button onClick={() => fileRef.current?.click()} disabled={attaching} title={t('comm.attach')}
                  className="p-2 text-slate-400 hover:text-leaf-600 hover:bg-leaf-50 rounded-xl transition disabled:opacity-40">
                  <ImagePlus size={19} />
                </button>
                <input value={input} onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && envoyer()}
                  placeholder={t('comm.inputPh')}
                  className="flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder-slate-400" />
                <button onClick={() => envoyer()} disabled={(!input.trim() && !attach) || sending}
                  className="p-2 bg-leaf-600 text-white rounded-xl hover:bg-leaf-700 transition disabled:opacity-40 disabled:cursor-not-allowed">
                  <Send size={16} />
                </button>
              </div>
            </div>
          ) : (
            <LoginInline onLogin={setUser} />
          )}
        </div>

        <p className="text-center text-xs text-slate-400 mt-4">
          {t('comm.readNote')}
        </p>
      </div>
    </div>
  )
}
