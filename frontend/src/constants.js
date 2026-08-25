import { Wheat, Sprout } from 'lucide-react'

export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

/* Palette de styles par niveau de gravité */
const STYLE_SAIN = {
  couleur: '#16a34a', bg: 'bg-leaf-50', border: 'border-leaf-200',
  text: 'text-leaf-700', badge: 'bg-leaf-100 text-leaf-700',
}
const STYLE_MODERE = {
  couleur: '#ea580c', bg: 'bg-orange-50', border: 'border-orange-200',
  text: 'text-orange-700', badge: 'bg-orange-100 text-orange-700',
}
const STYLE_ELEVE = {
  couleur: '#d97706', bg: 'bg-amber-50', border: 'border-amber-200',
  text: 'text-amber-700', badge: 'bg-amber-100 text-amber-700',
}
const STYLE_CRITIQUE = {
  couleur: '#b91c1c', bg: 'bg-red-50', border: 'border-red-200',
  text: 'text-red-700', badge: 'bg-red-100 text-red-700',
}

/* Métadonnées des cultures */
export const CULTURES = {
  mais: {
    id: 'mais',
    nom: 'Maïs',
    icon: Wheat,
    endpoint: 'predict/mais',
    accent: 'maize',
    description: 'Détection de 3 maladies foliaires majeures du maïs.',
  },
  manioc: {
    id: 'manioc',
    nom: 'Manioc',
    icon: Sprout,
    endpoint: 'predict/manioc',
    accent: 'leaf',
    description: 'Détection de 4 maladies majeures du manioc (virales et bactérienne).',
  },
}

/* Maladies du Maïs — index = sortie du modèle */
export const MALADIES_MAIS = {
  0: { ...STYLE_ELEVE,    label: 'Brûlure des feuilles', shortLabel: 'Brûlure', gravite: 'Élevée',
       description: 'Helminthosporiose : longues lésions nécrotiques en forme de cigare, gris-vert à brun.' },
  1: { ...STYLE_MODERE,   label: 'Rouille commune', shortLabel: 'Rouille', gravite: 'Modérée',
       description: 'Pustules poudreuses brun-rougeâtre sur les deux faces des feuilles.' },
  2: { ...STYLE_CRITIQUE, label: 'Cercosporiose (Tache grise)', shortLabel: 'Tache grise', gravite: 'Élevée',
       description: 'Taches rectangulaires grises délimitées par les nervures, très dommageables.' },
  3: { ...STYLE_SAIN,     label: 'Feuille saine', shortLabel: 'Sain', gravite: 'Aucune',
       description: 'Aucune maladie détectée — le feuillage est sain.' },
}

/* Maladies du Manioc — index = sortie du modèle */
export const MALADIES_MANIOC = {
  0: { ...STYLE_ELEVE,    label: 'Bactériose (CBB)', shortLabel: 'Bactériose', gravite: 'Élevée',
       description: 'Maladie bactérienne : taches angulaires, flétrissement et exsudats gommeux.' },
  1: { ...STYLE_CRITIQUE, label: 'Stries brunes (CBSD)', shortLabel: 'Stries brunes', gravite: 'Très élevée',
       description: 'Virose causant une nécrose brune des racines tubéreuses (dégât majeur).' },
  2: { ...STYLE_MODERE,   label: 'Marbrure verte (CGM)', shortLabel: 'Marbrure', gravite: 'Modérée',
       description: 'Virose : marbrure et déformation des jeunes feuilles.' },
  3: { ...STYLE_SAIN,     label: 'Feuille saine', shortLabel: 'Sain', gravite: 'Aucune',
       description: 'Aucune maladie détectée — le feuillage est sain.' },
  4: { ...STYLE_CRITIQUE, label: 'Mosaïque (CMD)', shortLabel: 'Mosaïque', gravite: 'Très élevée',
       description: 'Mosaïque africaine du manioc : mosaïque jaune et déformation, baisse de rendement.' },
}

export const MALADIES = { mais: MALADIES_MAIS, manioc: MALADIES_MANIOC }

export const QUESTIONS_SUGGEREES = [
  "Comment lutter contre la mosaïque du manioc ?",
  "Quels sont les symptômes de la rouille du maïs ?",
  "Comment choisir des boutures de manioc saines ?",
  "C'est quoi la cercosporiose du maïs ?",
  "Comment prévenir les maladies foliaires du maïs ?",
  "Quel est le rôle de la mouche blanche dans les viroses du manioc ?",
  "Quand faire une rotation culturale sur le maïs ?",
  "Comment reconnaître la bactériose du manioc ?",
  "Quelles variétés de manioc résistent au CMD ?",
  "Comment bien fertiliser une culture de maïs ?",
]
