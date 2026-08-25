import { Link } from 'react-router-dom'
import { Leaf, Heart } from 'lucide-react'
import { useLang } from '../i18n'

export default function Footer() {
  const { t } = useLang()
  return (
    <footer className="bg-leaf-900 text-leaf-100 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-gradient-to-br from-leaf-500 to-leaf-400 rounded-lg flex items-center justify-center">
                <Leaf size={16} className="text-white" />
              </div>
              <span className="text-white font-bold text-lg">Agri<span className="text-leaf-300">Scan</span></span>
            </div>
            <p className="text-sm text-leaf-200/80 leading-relaxed">
              {t('footer.tagline')}
            </p>
          </div>
          {/* Links */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.navigation')}</h4>
            <div className="flex flex-col gap-2 text-sm">
              {[['/', t('nav.accueil')], ['/diagnostic', t('nav.diagnostic')], ['/assistant', t('nav.assistant')], ['/dashboard', t('nav.dashboard')], ['/communaute', t('nav.communaute')]].map(([to, label]) => (
                <Link key={to} to={to} className="text-leaf-200/80 hover:text-white transition">{label}</Link>
              ))}
            </div>
          </div>
          {/* Info */}
          <div>
            <h4 className="text-white font-semibold mb-4">{t('footer.avert')}</h4>
            <p className="text-sm text-leaf-200/80 leading-relaxed">
              {t('footer.avertText')}
            </p>
          </div>
        </div>
        <div className="border-t border-leaf-800 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-leaf-300/70">
          <span>© {new Date().getFullYear()} AgriScan — {t('footer.rights')}</span>
          <span className="flex items-center gap-1">{t('footer.madeWith')}</span>
        </div>
      </div>
    </footer>
  )
}
