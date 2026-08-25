import { CheckCircle, AlertTriangle, RefreshCw, ChevronRight, Mail, Share2, MessageCircle, Leaf, Bug, Stethoscope } from 'lucide-react'
import { motion } from 'framer-motion'
import { MALADIES } from '../constants'
import { useLang } from '../i18n'

export default function ResultatDiagnostic({ resultat, cultureId, onChat, onShare, onRapport }) {
  const { t } = useLang()
  if (!resultat) return null

  // ─── Image non valide : le TYPE de rejet renvoyé par le backend change l'affichage ───
  //   - "hors_sujet"       : ni maïs ni manioc  -> rouge
  //   - "mauvaise_culture" : plante connue mais ≠ sélection -> ambre (invitation à corriger)
  //   - (défaut / confiance insuffisante) -> ambre
  // On n'affiche AUCUN score de détection ici (choix produit).
  if (!resultat.valide) {
    const estHorsSujet = resultat.type_rejet === 'hors_sujet'
    const theme = estHorsSujet
      ? { bg: 'bg-red-50',   border: 'border-red-200',   iconBg: 'bg-red-100',   icon: 'text-red-600',   titre: 'text-red-700',   texte: 'text-red-600' }
      : { bg: 'bg-amber-50', border: 'border-amber-200', iconBg: 'bg-amber-100', icon: 'text-amber-600', titre: 'text-amber-700', texte: 'text-amber-700' }

    let titre = t('result.notSupported')
    let Icone = AlertTriangle
    if (resultat.type_rejet === 'mauvaise_culture') { titre = t('result.wrongCulture'); Icone = RefreshCw }
    else if (!estHorsSujet) { titre = t('result.uncertain') }

    return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className={`mt-6 p-5 ${theme.bg} border ${theme.border} rounded-2xl flex items-start gap-4`}>
        <div className={`w-10 h-10 ${theme.iconBg} rounded-xl flex items-center justify-center flex-shrink-0`}>
          <Icone size={20} className={theme.icon} />
        </div>
        <div className="flex-1">
          <p className={`font-semibold ${theme.titre}`}>{titre}</p>
          <p className={`text-sm ${theme.texte} mt-1`}>{resultat.message}</p>
        </div>
      </motion.div>
    )
  }

  const style  = MALADIES[cultureId]?.[resultat.classe] || {}
  const infos  = resultat.infos || {}
  const probas = resultat.toutes_probabilites || {}
  const couleur = style.couleur || infos.couleur || '#16a34a'
  const Icone = resultat.saine ? CheckCircle : Bug

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
      className={`mt-6 border-2 ${style.border || 'border-leaf-200'} ${style.bg || 'bg-leaf-50'} rounded-2xl overflow-hidden`}>

      {/* En-tête */}
      <div className="p-5 border-b" style={{ borderColor: couleur + '40' }}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: couleur + '20' }}>
              <Icone size={24} style={{ color: couleur }} />
            </div>
            <div>
              <span className={`text-xs font-semibold uppercase tracking-wider ${style.text || 'text-leaf-700'}`}>
                {resultat.culture} — {t('result.diagnostic')}
              </span>
              <h3 className="font-bold text-slate-800 text-lg leading-tight">{infos.titre || resultat.maladie}</h3>
              {infos.agent && infos.agent !== '—' && (
                <p className="text-xs text-slate-500 mt-0.5">{t('result.agent')} : {infos.agent}</p>
              )}
            </div>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${style.badge || 'bg-leaf-100 text-leaf-700'}`}>
            {t('result.gravity')} : {infos.gravite || style.gravite}
          </span>
        </div>

        {/* Barre de confiance */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-slate-500 font-medium">{t('result.confidence')}</span>
            <span className="text-sm font-bold" style={{ color: couleur }}>{resultat.confiance}%</span>
          </div>
          <div className="h-2.5 bg-white rounded-full overflow-hidden shadow-inner">
            <motion.div initial={{ width: 0 }} animate={{ width: `${resultat.confiance}%` }} transition={{ duration: 0.8, ease: 'easeOut' }}
              className="h-full rounded-full" style={{ backgroundColor: couleur }} />
          </div>
        </div>
      </div>

      {/* Corps */}
      <div className="p-5">
        {infos.description && <p className="text-sm text-slate-600 leading-relaxed mb-4">{infos.description}</p>}

        {/* Symptômes */}
        {infos.symptomes?.length > 0 && (
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <Stethoscope size={14} style={{ color: couleur }} /> {t('result.symptoms')}
            </h4>
            <ul className="space-y-1.5">
              {infos.symptomes.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                  <ChevronRight size={14} style={{ color: couleur }} className="mt-0.5 flex-shrink-0" /> {s}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Recommandations */}
        {infos.recommandations?.length > 0 && (
          <div className="mb-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <Leaf size={14} className="text-leaf-600" /> {t('result.reco')}
            </h4>
            <ul className="space-y-1.5">
              {infos.recommandations.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                  <ChevronRight size={14} style={{ color: couleur }} className="mt-0.5 flex-shrink-0" /> {r}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Distribution des probabilités */}
        {Object.keys(probas).length > 0 && (
          <div className="mb-5">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">{t('result.distribution')}</h4>
            <div className="space-y-1.5">
              {Object.entries(probas).sort((a, b) => b[1] - a[1]).map(([label, prob]) => (
                <div key={label} className="flex items-center gap-2 text-xs">
                  <span className="w-40 text-slate-500 truncate">{label.replace(/^\d_/, '').replace(/_/g, ' ')}</span>
                  <div className="flex-1 h-1.5 bg-white rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${prob}%`, backgroundColor: couleur + '99' }} />
                  </div>
                  <span className="w-10 text-right text-slate-600 font-medium">{prob}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-white/60">
          <button onClick={onChat}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2 bg-leaf-600 text-white rounded-xl hover:bg-leaf-700 transition">
            <MessageCircle size={15} /> {t('result.chat')}
          </button>
          <button onClick={onShare}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2 border-2 border-slate-300 text-slate-600 rounded-xl hover:bg-white transition">
            <Share2 size={15} /> {t('result.share')}
          </button>
          <button onClick={onRapport}
            className="flex items-center gap-2 text-sm font-semibold px-4 py-2 border-2 border-leaf-200 text-leaf-700 rounded-xl hover:bg-leaf-50 transition">
            <Mail size={15} /> {t('result.report')}
          </button>
        </div>
      </div>
    </motion.div>
  )
}
