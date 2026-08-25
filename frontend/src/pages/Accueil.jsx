import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Scan, LayoutDashboard, Leaf, Upload, Camera, Brain, FileText, Mail, ChevronRight, ArrowRight, Bug, ShieldCheck, MessageCircle } from 'lucide-react'
import { db } from '../firebase'
import { collection, getCountFromServer } from 'firebase/firestore'
import { CULTURES, MALADIES } from '../constants'
import { useLang } from '../i18n'

function useCountUp(target, duration = 1500) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!target) return
    let start = null
    const step = ts => {
      if (!start) start = ts
      const progress = Math.min((ts - start) / duration, 1)
      setCount(Math.floor(progress * target))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [target, duration])
  return count
}

const ETAPES = [
  { icon: Upload, key: 'step1' },
  { icon: Brain,  key: 'step2' },
  { icon: Bug,    key: 'step3' },
  { icon: Leaf,   key: 'step4' },
  { icon: Mail,   key: 'step5' },
]

const fadeUp = { hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0 } }

export default function Accueil() {
  const { t } = useLang()
  const [stats, setStats] = useState({ total: 0 })

  useEffect(() => {
    getCountFromServer(collection(db, 'diagnostics'))
      .then(snap => setStats({ total: snap.data().count }))
      .catch(() => {})
  }, [])

  const totalCount = useCountUp(stats.total || 0)

  // Échantillon de maladies à afficher (3 maïs + 3 manioc hors "sain")
  const cartesMaladies = [
    { culture: 'mais',   classe: 0 }, { culture: 'mais',   classe: 1 }, { culture: 'mais',   classe: 2 },
    { culture: 'manioc', classe: 4 }, { culture: 'manioc', classe: 0 }, { culture: 'manioc', classe: 1 },
  ]

  return (
    <div className="overflow-x-hidden">

      {/* ── HERO ── */}
      <section className="bg-earth-50 pt-8 sm:pt-10 pb-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Carte hero avec image de fond + overlay vert */}
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="relative rounded-3xl overflow-hidden shadow-2xl min-h-[440px] sm:min-h-[480px] flex"
            style={{ backgroundColor: '#14532d', backgroundImage: "url('/hero.svg')", backgroundSize: 'cover', backgroundPosition: 'center' }}>

            {/* Photo personnalisée : déposez frontend/public/hero.jpg pour remplacer l'illustration */}
            <img src="/hero.jpg" alt="" aria-hidden="true"
              onError={(e) => { e.currentTarget.style.display = 'none' }}
              className="absolute inset-0 w-full h-full object-cover" />

            {/* Overlay vert dégradé (lisibilité du texte, tout en laissant voir l'image) */}
            <div className="absolute inset-0 bg-gradient-to-r from-leaf-900/90 from-10% via-leaf-900/55 via-50% to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-leaf-900/70 via-transparent to-transparent" />

            {/* Contenu */}
            <div className="relative z-10 p-8 sm:p-12 lg:p-16 max-w-2xl flex flex-col justify-center">
              <span className="inline-flex items-center gap-2 w-fit bg-white/15 backdrop-blur text-white text-sm font-semibold px-4 py-2 rounded-full mb-6 border border-white/20">
                <Leaf size={15} /> {t('home.badge')}
              </span>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-tight mb-5">
                {t('home.title1')}<span className="text-maize-300">{t('home.titleHi')}</span>{t('home.title2')}
              </h1>

              <p className="text-base sm:text-lg text-leaf-50/90 max-w-xl mb-9 leading-relaxed">
                {t('home.subtitle')}
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link to="/diagnostic"
                  className="inline-flex items-center justify-center gap-2 bg-leaf-500 hover:bg-leaf-400 text-white font-bold px-7 py-3.5 rounded-2xl shadow-lg hover:shadow-xl transition-all text-base">
                  <Scan size={20} /> {t('home.ctaDiag')} <ArrowRight size={18} />
                </Link>
                <Link to="/assistant"
                  className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 backdrop-blur border border-white/30 text-white font-bold px-7 py-3.5 rounded-2xl transition-all text-base">
                  <MessageCircle size={20} /> {t('home.ctaChat')}
                </Link>
              </div>
            </div>
          </motion.div>

          {/* 3 cartes de fonctionnalités (chevauchent le bas de la carte hero) */}
          <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ duration: 0.5, delay: 0.3 }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-4 -mt-10 relative z-20 px-2 sm:px-6">
            {[
              { icon: Brain,  titre: 'EfficientNet',   sub: t('home.stat2s') },
              { icon: Camera, titre: t('home.adv1'), sub: t('home.adv1d') },
              { icon: Leaf,   titre: `${totalCount} ${t('nav.diagnostic').toLowerCase()}`, sub: t('home.stat3s') },
            ].map(({ icon: Icon, titre, sub }, i) => (
              <div key={i} className="bg-white rounded-2xl p-5 shadow-lg border border-slate-100 flex items-center gap-4">
                <div className="w-11 h-11 bg-leaf-600 rounded-xl flex items-center justify-center flex-shrink-0">
                  <Icon size={20} className="text-white" />
                </div>
                <div>
                  <p className="font-bold text-slate-800 leading-tight">{titre}</p>
                  <p className="text-sm text-slate-500">{sub}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── CULTURES ── */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-4">{t('home.culturesTitle')}</h2>
            <p className="text-slate-500 text-lg max-w-xl mx-auto">{t('home.culturesSub')}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Object.values(CULTURES).map((c, i) => {
              const Icon = c.icon
              return (
              <motion.div key={c.id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                className="group bg-gradient-to-br from-leaf-50 to-white border border-leaf-100 rounded-2xl p-7 hover:shadow-lg transition-all">
                <div className="w-14 h-14 bg-leaf-600 rounded-2xl flex items-center justify-center mb-4 shadow-md group-hover:scale-110 transition">
                  <Icon size={28} className="text-white" />
                </div>
                <h3 className="font-bold text-slate-800 text-xl mb-2">{t(`culture.${c.id}`)}</h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-4">{t(`culture.${c.id}Desc`)}</p>
                <Link to="/diagnostic" className="inline-flex items-center gap-1 text-sm font-semibold text-leaf-700 hover:gap-2 transition-all">
                  {t('home.cultureBtn')} <ChevronRight size={15} />
                </Link>
              </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── MALADIES DÉTECTÉES ── */}
      <section className="py-20 bg-earth-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-4">{t('home.maladiesTitle')}</h2>
            <p className="text-slate-500 text-lg max-w-xl mx-auto">{t('home.maladiesSub')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {cartesMaladies.map(({ culture, classe }, idx) => {
              const m = MALADIES[culture][classe]
              const CIcon = CULTURES[culture].icon
              return (
                <motion.div key={`${culture}-${classe}`} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ delay: idx * 0.06 }}
                  className={`${m.bg} border ${m.border} rounded-2xl p-5 hover:shadow-md transition-all`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ backgroundColor: m.couleur + '20' }}>
                      <Bug size={22} style={{ color: m.couleur }} />
                    </div>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${m.badge}`}>{m.gravite}</span>
                  </div>
                  <div className={`text-xs font-semibold uppercase tracking-wider ${m.text} mb-1 flex items-center gap-1`}><CIcon size={13} /> {t(`culture.${culture}`)}</div>
                  <h3 className="font-bold text-slate-800 mb-2">{m.label}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">{m.description}</p>
                </motion.div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── COMMENT ÇA MARCHE ── */}
      <section className="py-20 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-4">{t('home.howTitle')}</h2>
            <p className="text-slate-500 text-lg">{t('home.howSub')}</p>
          </div>
          <div className="relative">
            <div className="hidden lg:block absolute top-8 left-12 right-12 h-0.5 bg-gradient-to-r from-leaf-200 via-maize-200 to-leaf-200" />
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-6">
              {ETAPES.map(({ icon: Icon, key }, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }} transition={{ delay: i * 0.1 }}
                  className="flex flex-col items-center text-center">
                  <div className="relative w-16 h-16 bg-gradient-to-br from-leaf-600 to-leaf-500 rounded-2xl flex items-center justify-center shadow-lg mb-4 z-10">
                    <Icon size={24} className="text-white" />
                    <span className="absolute -top-2 -right-2 w-6 h-6 bg-white border-2 border-leaf-600 text-leaf-700 text-xs font-extrabold rounded-full flex items-center justify-center">
                      {i + 1}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-800 mb-1">{t(`home.${key}`)}</h4>
                  <p className="text-sm text-slate-500 leading-relaxed">{t(`home.${key}d`)}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Avantages */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mt-16">
            {[
              { icon: Camera, titre: t('home.adv1'), desc: t('home.adv1d') },
              { icon: ShieldCheck, titre: t('home.adv2'), desc: t('home.adv2d') },
              { icon: FileText, titre: t('home.adv3'), desc: t('home.adv3d') },
            ].map(({ icon: Icon, titre, desc }, i) => (
              <div key={i} className="bg-leaf-50 border border-leaf-100 rounded-2xl p-6">
                <div className="w-11 h-11 bg-leaf-100 rounded-xl flex items-center justify-center mb-3">
                  <Icon size={22} className="text-leaf-700" />
                </div>
                <h3 className="font-bold text-slate-800 mb-1.5">{titre}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA FINAL ── */}
      <section className="py-20 bg-gradient-to-br from-leaf-700 to-leaf-900">
        <div className="max-w-3xl mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">{t('home.ctaFinalTitle')}</h2>
            <p className="text-leaf-200 text-lg mb-8">{t('home.ctaFinalSub')}</p>
            <Link to="/diagnostic"
              className="inline-flex items-center gap-2 bg-white text-leaf-700 font-bold px-8 py-4 rounded-2xl hover:bg-leaf-50 transition shadow-xl text-base">
              <Scan size={20} /> {t('home.ctaFinalBtn')}
            </Link>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
