import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Activity, Calendar, Leaf, BarChart2, Eye, Mail, X, ChevronLeft, ChevronRight, Search, Filter, AlertTriangle, Sprout, Camera, Upload } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts'
import { db } from '../firebase'
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore'
import { BACKEND_URL, CULTURES, MALADIES } from '../constants'
import { useLang } from '../i18n'
import toast from 'react-hot-toast'
import LoadingSpinner from '../components/LoadingSpinner'

const PAGE_SIZE = 10
const COULEURS_CULTURE = { mais: '#f59e0b', manioc: '#16a34a' }

function StatCard({ icon: Icon, titre, valeur, sub, color }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-start gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon size={22} className="text-white" />
      </div>
      <div>
        <p className="text-2xl font-extrabold text-slate-900">{valeur}</p>
        <p className="font-semibold text-slate-700 text-sm">{titre}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </motion.div>
  )
}

function ModalDetail({ d, onClose, onRapport }) {
  const { t } = useLang()
  if (!d) return null
  const r = d.resultat || {}
  const infos = r.infos || {}
  const date = d.date?.toDate?.()?.toLocaleString('fr-FR') || '—'
  const style = MALADIES[d.culture]?.[d.classe] || {}
  const CIcon = CULTURES[d.culture]?.icon || Leaf

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h3 className="font-bold text-slate-800 text-lg">{t('dash.detailTitle')}</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition"><X size={18} /></button>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">{t('dash.farmer')}</p>
              <p className="font-semibold text-slate-700">{d.nom || t('dash.anonymous')}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">{t('dash.date')}</p>
              <p className="font-semibold text-slate-700">{date}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">{t('dash.culture')}</p>
              <p className="font-semibold text-slate-700 flex items-center gap-1.5"><CIcon size={15} className="text-leaf-600" /> {t(`culture.${d.culture}`)}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <p className="text-xs text-slate-400 uppercase tracking-wide mb-1">{t('dash.source')}</p>
              <p className="font-semibold text-slate-700 flex items-center gap-1.5">
                {d.source === 'camera' ? <Camera size={15} className="text-slate-500" /> : <Upload size={15} className="text-slate-500" />}
                {d.source === 'camera' ? t('diag.camera') : t('diag.file')}
              </p>
            </div>
          </div>

          {d.valide ? (
            <div className={`p-4 rounded-xl border-2 ${style.bg || 'bg-leaf-50'} ${style.border || 'border-leaf-200'}`}>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-1">{t('dash.diagnosis')}</p>
              <p className="font-bold text-slate-800">{infos.titre || d.maladie}</p>
              <p className="text-sm" style={{ color: style.couleur }}>{t('result.confidenceShort')} : {d.confiance}%</p>
              {infos.gravite && <p className="text-xs text-slate-500 mt-1">{t('result.gravity')} : {infos.gravite}</p>}
            </div>
          ) : (
            <div className="p-4 rounded-xl border-2 bg-red-50 border-red-200 flex items-start gap-2">
              <AlertTriangle size={16} className="text-red-600 mt-0.5" />
              <p className="text-sm text-red-700">{t('dash.rejectedSafety')}</p>
            </div>
          )}

          {d.email && d.valide && (
            <button onClick={() => { onRapport(d); onClose() }}
              className="w-full flex items-center justify-center gap-2 bg-leaf-600 hover:bg-leaf-700 text-white font-semibold py-3 rounded-xl transition">
              <Mail size={16} /> {t('dash.sendReport')}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}

export default function Dashboard() {
  const { t } = useLang()
  const [diags, setDiags]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [selected, setSelected] = useState(null)
  const [search, setSearch]     = useState('')
  const [filterCulture, setFilterCulture] = useState('tous')
  const [page, setPage]         = useState(1)
  const [envoyant, setEnvoyant] = useState(false)

  useEffect(() => {
    const q = query(collection(db, 'diagnostics'), orderBy('date', 'desc'))
    const unsub = onSnapshot(q,
      snap => { setDiags(snap.docs.map(d => ({ id: d.id, ...d.data() }))); setLoading(false) },
      () => setLoading(false))
    return unsub
  }, [])

  // Statistiques
  const total      = diags.length
  const valides    = diags.filter(d => d.valide)
  const aujourdhui = diags.filter(d => {
    const dt = d.date?.toDate?.()
    return dt && dt.toDateString() === new Date().toDateString()
  }).length
  const nbMalades  = valides.filter(d => d.saine === false).length
  const tauxMalade = valides.length > 0 ? Math.round((nbMalades / valides.length) * 100) : 0

  // Répartition par maladie (cultures confondues)
  const repartitionMaladies = useMemo(() => {
    const counts = {}
    valides.forEach(d => {
      const label = MALADIES[d.culture]?.[d.classe]?.shortLabel || d.maladie || '—'
      counts[label] = (counts[label] || 0) + 1
    })
    return Object.entries(counts).map(([name, value]) => ({ name, value }))
  }, [valides])

  const maladieFreq = repartitionMaladies.reduce((a, b) => (b.value > (a?.value || 0) ? b : a), null)

  // Répartition par culture
  const repartitionCultures = Object.values(CULTURES).map(c => ({
    name: t(`culture.${c.id}`),
    value: diags.filter(d => d.culture === c.id).length,
    id: c.id,
  }))

  // Filtrage + pagination
  const filtered = diags.filter(d => {
    const matchSearch  = search === '' || (d.nom || '').toLowerCase().includes(search.toLowerCase()) || (d.maladie || '').toLowerCase().includes(search.toLowerCase())
    const matchCulture = filterCulture === 'tous' || d.culture === filterCulture
    return matchSearch && matchCulture
  })
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE)
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const envoyerRapport = async (d) => {
    if (!d.email) return toast.error('Email non disponible')
    setEnvoyant(true)
    const tid = toast.loading('Génération et envoi du rapport PDF...')
    try {
      await fetch(`${BACKEND_URL}/rapport/envoyer`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nom_agriculteur: d.nom || 'Agriculteur',
          email: d.email,
          culture: d.culture,
          date_analyse: d.date?.toDate?.()?.toLocaleDateString('fr-FR') || '',
          resultat: d.resultat,
        }),
      })
      toast.success('Rapport envoyé avec succès !', { id: tid })
    } catch { toast.error("Erreur lors de l'envoi", { id: tid }) }
    finally { setEnvoyant(false) }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner size="lg" text={t('dash.loading')} />
    </div>
  )

  return (
    <div className="min-h-screen bg-earth-50 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900 mb-2">{t('dash.title')}</h1>
          <p className="text-slate-500">{t('dash.subtitle')}</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <StatCard icon={Activity}  titre={t('dash.total')}     valeur={total}              sub={t('dash.totalSub')}        color="bg-leaf-600" />
          <StatCard icon={AlertTriangle} titre={t('dash.malade')} valeur={`${tauxMalade}%`} sub={`${nbMalades} ${t('dash.maladeSub')}`}    color="bg-amber-500" />
          <StatCard icon={Calendar}  titre={t('dash.today')}           valeur={aujourdhui}         sub={new Date().toLocaleDateString('fr-FR')} color="bg-maize-500" />
          <StatCard icon={Sprout}    titre={t('dash.freq')} valeur={maladieFreq?.name || '—'} sub={`${maladieFreq?.value || 0} ${t('dash.freqSub')}`} color="bg-emerald-600" />
        </div>

        {/* Graphiques */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="font-bold text-slate-800 text-lg mb-6">{t('dash.chartMaladie')}</h2>
            {repartitionMaladies.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-16">{t('dash.noData')}</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={repartitionMaladies} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} interval={0} angle={-12} textAnchor="end" height={50} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="value" name="Diagnostics" radius={[6, 6, 0, 0]} fill="#16a34a" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="font-bold text-slate-800 text-lg mb-6">{t('dash.chartCulture')}</h2>
            {total === 0 ? (
              <p className="text-sm text-slate-400 text-center py-16">{t('dash.noData')}</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={repartitionCultures} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {repartitionCultures.map(c => <Cell key={c.id} fill={COULEURS_CULTURE[c.id]} />)}
                  </Pie>
                  <Legend />
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.1)' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Liste */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-3.5 text-slate-400" />
              <input value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
                placeholder={t('dash.searchPh')}
                className="w-full pl-9 pr-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-leaf-400" />
            </div>
            <div className="relative">
              <Filter size={15} className="absolute left-3 top-3.5 text-slate-400" />
              <select value={filterCulture} onChange={e => { setFilterCulture(e.target.value); setPage(1) }}
                className="pl-9 pr-8 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-leaf-400 bg-white">
                <option value="tous">{t('dash.filterAll')}</option>
                <option value="mais">{t('culture.mais')}</option>
                <option value="manioc">{t('culture.manioc')}</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {[t('dash.thFarmer'), t('dash.thCulture'), t('dash.thDate'), t('dash.thDiag'), t('dash.thActions')].map(h => (
                    <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-12 text-slate-400">{t('dash.noResult')}</td></tr>
                ) : paginated.map(d => {
                  const style = MALADIES[d.culture]?.[d.classe] || {}
                  const CIcon = CULTURES[d.culture]?.icon || Leaf
                  return (
                    <tr key={d.id} className="hover:bg-slate-50 transition">
                      <td className="px-5 py-4 font-medium text-slate-800">{d.nom || <span className="text-slate-400 italic">{t('dash.anonymous')}</span>}</td>
                      <td className="px-5 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          <CIcon size={13} className="text-leaf-600" /> {t(`culture.${d.culture}`)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-500 whitespace-nowrap">
                        {d.date?.toDate?.()?.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) || '—'}
                      </td>
                      <td className="px-5 py-4">
                        {d.valide
                          ? <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${style.badge || 'bg-leaf-100 text-leaf-700'}`}>{style.shortLabel || d.maladie}</span>
                          : <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">{t('dash.rejected')}</span>}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setSelected(d)} title={t('dash.detailTitle')}
                            className="p-2 text-slate-400 hover:text-leaf-600 hover:bg-leaf-50 rounded-lg transition">
                            <Eye size={16} />
                          </button>
                          {d.email && d.valide && (
                            <button onClick={() => envoyerRapport(d)} disabled={envoyant} title={t('dash.sendReport')}
                              className="p-2 text-slate-400 hover:text-leaf-600 hover:bg-leaf-50 rounded-lg transition disabled:opacity-50">
                              <Mail size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-between">
              <p className="text-sm text-slate-500">{filtered.length} {t('dash.results')} — {t('dash.page')} {page} / {totalPages}</p>
              <div className="flex gap-2">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="p-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition">
                  <ChevronLeft size={16} />
                </button>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="p-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {selected && <ModalDetail d={selected} onClose={() => setSelected(null)} onRapport={envoyerRapport} />}
      </AnimatePresence>
    </div>
  )
}
