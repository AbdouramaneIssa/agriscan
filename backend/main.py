"""
Backend FastAPI — AgriScan : Diagnostic des maladies du Maïs & du Manioc par IA
Routes : /health, /predict/auto, /predict/valide/{culture}, /predict/mais, /predict/manioc, /chat, /rapport/envoyer
Modèles : EfficientNetB0 (transfer learning) — un par culture.

Pipeline de diagnostic :
    1. Gemini Vision identifie la culture : maïs / manioc / autre
    2. Si "autre" (ou culture non fiable)  -> image non prise en charge
    3. Si maïs/manioc -> routage vers le modèle EfficientNet correspondant
       + filet de sécurité par seuil de confiance (entre maladies)
"""

import os
import io
import json
import smtplib
import logging
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
from datetime import datetime
from typing import Optional

import numpy as np
from PIL import Image

import onnxruntime as ort

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import google.generativeai as genai
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, ListFlowable, ListItem

import re
import unicodedata
from html import escape as _esc


def _slug_ascii(texte: str) -> str:
    """« Maïs » -> « mais » : nom de fichier ASCII, sûr pour les en-têtes MIME."""
    sans_accent = unicodedata.normalize('NFKD', texte or '').encode('ascii', 'ignore').decode('ascii')
    return re.sub(r'[^A-Za-z0-9]+', '_', sans_accent).strip('_').lower() or 'rapport'

from dotenv import load_dotenv

# ─────────────────────────────────────────────
# Configuration du logging
# ─────────────────────────────────────────────
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────
# Application FastAPI
# ─────────────────────────────────────────────
app = FastAPI(
    title="API AgriScan — Diagnostic des cultures",
    description="Backend de détection des maladies foliaires du Maïs et du Manioc + Assistant IA",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # En production : remplacer par l'URL exacte du frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────────────────────────
# Variables d'environnement
# ─────────────────────────────────────────────
load_dotenv()

GEMINI_API_KEY     = os.getenv("GEMINI_API_KEY", "")
GMAIL_ADDRESS      = os.getenv("GMAIL_ADDRESS", "")
GMAIL_APP_PASSWORD = os.getenv("GMAIL_APP_PASSWORD", "")

# ─────────────────────────────────────────────
# Constantes
# ─────────────────────────────────────────────
IMG_SIZE   = 224
MODELS_DIR = "./models"

# Seuils de confiance (filet ENTRE maladies). Le hors-sujet (image qui n'est pas
# une feuille de la culture) est filtré EN AMONT par Gemini Vision.
SEUIL_MAIS   = 0.70
SEUIL_MANIOC = 0.70

# Seuil de confiance minimal exigé de Gemini pour accepter la culture détectée.
SEUIL_DETECTION_CULTURE = 0.60

# Classes réelles des modèles réentraînés (SANS "Foreign Object")
CLASS_NAMES_MAIS = ['0_Blight', '1_Common_Rust', '2_Gray_Leaf_Spot', '3_Healthy']

CLASS_NAMES_MANIOC = ['0_Bacterial_Blight', '1_Brown_Streak_Disease', '2_Green_Mottle',
                      '3_Healthy', '4_Mosaic_Disease']

# ─────────────────────────────────────────────
# Base de connaissances agronomiques
# ─────────────────────────────────────────────
INFOS_MAIS = {
    0: {
        "titre": "Brûlure des feuilles (Helminthosporiose / Northern Leaf Blight)",
        "agent": "Champignon Exserohilum turcicum",
        "description": "Maladie fongique fréquente du maïs en climat humide. Elle se traduit par de longues lésions "
                       "nécrotiques en forme de cigare, gris-vert puis brunes, qui réduisent la surface photosynthétique.",
        "symptomes": [
            "Lésions allongées (3 à 15 cm) en forme de cigare, gris-vert à brun",
            "Apparition d'abord sur les feuilles basses puis montée vers le haut",
            "Dessèchement des feuilles fortement atteintes",
        ],
        "recommandations": [
            "Éliminer et brûler les résidus de culture infectés après récolte",
            "Pratiquer la rotation culturale (2 à 3 ans sans maïs sur la parcelle)",
            "Semer des variétés tolérantes/résistantes adaptées à la zone",
            "En cas de forte pression, appliquer un fongicide à base de triazole ou strobilurine",
            "Éviter les semis trop denses pour favoriser l'aération du feuillage",
        ],
        "gravite": "Élevée",
        "couleur": "#d97706",
    },
    1: {
        "titre": "Rouille commune du maïs",
        "agent": "Champignon Puccinia sorghi",
        "description": "Maladie fongique reconnaissable à ses pustules brun-rouille sur les deux faces de la feuille. "
                       "Une forte infestation affaiblit la plante et réduit le remplissage des grains.",
        "symptomes": [
            "Petites pustules poudreuses brun-rougeâtre sur les deux faces des feuilles",
            "Pustules devenant noires en fin de cycle",
            "Jaunissement et dessèchement prématuré du feuillage",
        ],
        "recommandations": [
            "Privilégier des hybrides résistants à la rouille",
            "Semer tôt pour échapper aux pics d'humidité favorables au champignon",
            "Surveiller régulièrement et traiter au fongicide dès l'apparition des premières pustules",
            "Éliminer les graminées hôtes alternatives autour de la parcelle",
        ],
        "gravite": "Modérée",
        "couleur": "#ea580c",
    },
    2: {
        "titre": "Cercosporiose (Tache grise / Gray Leaf Spot)",
        "agent": "Champignon Cercospora zeae-maydis",
        "description": "Maladie fongique caractérisée par des taches rectangulaires grises délimitées par les nervures. "
                       "Très dommageable en monoculture et semis direct, elle peut entraîner de fortes pertes de rendement.",
        "symptomes": [
            "Taches rectangulaires gris-brun, allongées le long des nervures",
            "Lésions qui fusionnent et brûlent de larges zones de la feuille",
            "Sénescence accélérée et verse possible des tiges",
        ],
        "recommandations": [
            "Rotation culturale et enfouissement/élimination des résidus de maïs",
            "Choisir des variétés résistantes à la cercosporiose",
            "Éviter la monoculture et le semis direct répété sur une même parcelle",
            "Application de fongicide (strobilurine + triazole) au stade clé si pression élevée",
        ],
        "gravite": "Élevée",
        "couleur": "#dc2626",
    },
    3: {
        "titre": "Feuille saine",
        "agent": "—",
        "description": "Aucune maladie détectée sur la feuille analysée. La plante présente un feuillage sain.",
        "symptomes": [
            "Feuillage vert homogène, sans lésions ni taches",
            "Bon développement végétatif",
        ],
        "recommandations": [
            "Poursuivre une fertilisation équilibrée (azote, phosphore, potassium)",
            "Maintenir un suivi régulier (scouting) pour détecter toute apparition de maladie",
            "Assurer un bon désherbage et une irrigation maîtrisée",
            "Respecter les bonnes pratiques de rotation culturale",
        ],
        "gravite": "Aucune",
        "couleur": "#16a34a",
    },
}

INFOS_MANIOC = {
    0: {
        "titre": "Bactériose du manioc (Cassava Bacterial Blight — CBB)",
        "agent": "Bactérie Xanthomonas axonopodis pv. manihotis",
        "description": "Maladie bactérienne grave transmise par les boutures et la pluie. Elle provoque taches angulaires, "
                       "flétrissement, exsudats gommeux et dépérissement des tiges.",
        "symptomes": [
            "Taches angulaires translucides puis brunes, limitées par les nervures",
            "Flétrissement des feuilles et dessèchement (« blight »)",
            "Exsudats gommeux sur les pétioles et tiges, chancres et dépérissement",
        ],
        "recommandations": [
            "Utiliser exclusivement des boutures saines issues de plants indemnes",
            "Arracher et détruire (brûler) les plants malades pour limiter la propagation",
            "Pratiquer la rotation et la jachère, éviter de replanter au même endroit",
            "Désinfecter les outils de coupe ; éviter les travaux par temps humide",
            "Planter des variétés tolérantes recommandées localement",
        ],
        "gravite": "Élevée",
        "couleur": "#d97706",
    },
    1: {
        "titre": "Maladie des stries brunes du manioc (Cassava Brown Streak Disease — CBSD)",
        "agent": "Virus (Cassava brown streak virus) — transmis par mouche blanche (Bemisia tabaci)",
        "description": "Maladie virale très destructrice : les symptômes foliaires sont discrets mais elle provoque "
                       "une nécrose brune des racines tubéreuses qui les rend impropres à la consommation.",
        "symptomes": [
            "Chlorose en plages le long des nervures secondaires des feuilles",
            "Stries brunes sur les tiges",
            "Nécrose brune liégeuse à l'intérieur des racines (dégât majeur)",
        ],
        "recommandations": [
            "Planter des variétés résistantes/tolérantes au CBSD",
            "Utiliser du matériel de plantation certifié sain",
            "Lutter contre la mouche blanche (vecteur) et éliminer les plants infectés",
            "Récolter tôt pour limiter la nécrose racinaire",
            "Éviter de diffuser des boutures issues de champs atteints",
        ],
        "gravite": "Très élevée",
        "couleur": "#b91c1c",
    },
    2: {
        "titre": "Marbrure verte du manioc (Cassava Green Mottle — CGM)",
        "agent": "Virus (Cassava green mottle virus)",
        "description": "Maladie virale provoquant une marbrure et une déformation du feuillage, surtout sur les jeunes "
                       "feuilles. Souvent les nouvelles pousses récupèrent, mais la croissance peut être ralentie.",
        "symptomes": [
            "Marbrure verte claire/foncée et taches sur les jeunes feuilles",
            "Déformation, enroulement et réduction du limbe foliaire",
            "Rabougrissement des jeunes pousses",
        ],
        "recommandations": [
            "Sélectionner des boutures sur des plants sains et vigoureux",
            "Éliminer les plants symptomatiques observés au champ",
            "Maintenir une bonne hygiène culturale et désinfecter les outils",
            "Surveiller les jeunes plants, période la plus sensible",
        ],
        "gravite": "Modérée",
        "couleur": "#ea580c",
    },
    3: {
        "titre": "Feuille saine",
        "agent": "—",
        "description": "Aucune maladie détectée sur la feuille analysée. Le plant de manioc présente un feuillage sain.",
        "symptomes": [
            "Feuilles vertes bien découpées, sans marbrure ni taches",
            "Croissance normale des pousses",
        ],
        "recommandations": [
            "Poursuivre un entretien régulier (désherbage, buttage)",
            "Continuer à utiliser des boutures saines pour les prochaines plantations",
            "Surveiller la présence de mouches blanches (vecteurs de virus)",
            "Maintenir une fertilisation adaptée au sol",
        ],
        "gravite": "Aucune",
        "couleur": "#16a34a",
    },
    4: {
        "titre": "Mosaïque africaine du manioc (Cassava Mosaic Disease — CMD)",
        "agent": "Géminivirus (Cassava mosaic virus) — transmis par mouche blanche et boutures",
        "description": "Maladie virale la plus répandue sur le manioc en Afrique. Elle réduit fortement la photosynthèse "
                       "et le rendement en racines par une mosaïque jaune et une déformation marquée des feuilles.",
        "symptomes": [
            "Mosaïque jaune/vert pâle marquée sur les feuilles",
            "Déformation, gaufrage et réduction de la taille du limbe",
            "Rabougrissement général de la plante, faible tubérisation",
        ],
        "recommandations": [
            "Planter des variétés résistantes au CMD (priorité n°1)",
            "Utiliser uniquement des boutures saines et certifiées",
            "Arracher et détruire systématiquement les plants infectés (roguing)",
            "Contrôler les populations de mouches blanches",
            "Éviter d'échanger des boutures issues de parcelles malades",
        ],
        "gravite": "Très élevée",
        "couleur": "#b91c1c",
    },
}

CONFIG_CULTURES = {
    "mais": {
        "nom": "Maïs",
        "class_names": CLASS_NAMES_MAIS,
        "seuil": SEUIL_MAIS,
        "infos": INFOS_MAIS,
    },
    "manioc": {
        "nom": "Manioc",
        "class_names": CLASS_NAMES_MANIOC,
        "seuil": SEUIL_MANIOC,
        "infos": INFOS_MANIOC,
    },
}

# ─────────────────────────────────────────────
# Chargement des modèles au démarrage
# ─────────────────────────────────────────────
logger.info("Chargement des modèles en mémoire...")


def _charger_modele(nom_fichier: str) -> ort.InferenceSession:
    """Ouvre une session d'inférence ONNX Runtime sur un modèle du dossier models/."""
    options = ort.SessionOptions()
    # Un seul thread de calcul : sur un hébergement 512 Mo / 0,1 vCPU, les arènes
    # mémoire par thread coûtent plus cher que le gain de latence.
    options.intra_op_num_threads = 1
    options.inter_op_num_threads = 1
    return ort.InferenceSession(
        f"{MODELS_DIR}/{nom_fichier}",
        sess_options=options,
        providers=["CPUExecutionProvider"],
    )


try:
    modele_mais = _charger_modele("module_mais_efficientnet_final.onnx")
    logger.info("✅ Modèle Maïs EfficientNet chargé (ONNX Runtime)")
except Exception as e:
    logger.error(f"❌ Modèle Maïs : {e}")
    modele_mais = None

try:
    modele_manioc = _charger_modele("module_manioc_efficientnet_final.onnx")
    logger.info("✅ Modèle Manioc EfficientNet chargé (ONNX Runtime)")
except Exception as e:
    logger.error(f"❌ Modèle Manioc : {e}")
    modele_manioc = None

MODELES = {"mais": modele_mais, "manioc": modele_manioc}

# ─────────────────────────────────────────────
# Gemini — Assistant agronomique (chatbot) + détection de culture (vision)
# ─────────────────────────────────────────────
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

    gemini_model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        system_instruction=(
            "Tu es AgriBot, un assistant agronomique spécialisé dans la culture du maïs et du manioc en Afrique. "
            "Tu aides les agriculteurs et techniciens agricoles à comprendre les maladies des plantes, à interpréter "
            "les résultats de diagnostics automatisés, et à appliquer des pratiques culturales adaptées. "
            "Réponds toujours en français, de façon claire, concrète et accessible à un agriculteur de terrain. "
            "Donne des conseils pratiques (lutte, prévention, variétés résistantes, bonnes pratiques). "
            "Si une question sort du champ agricole, redirige poliment vers le sujet principal."
        ),
    )

    # Modèle de vision dédié à l'identification de la culture (instruction neutre)
    gemini_vision = genai.GenerativeModel(model_name="gemini-2.5-flash")

    logger.info("✅ Gemini configuré (AgriBot + détection de culture)")
else:
    gemini_model = None
    gemini_vision = None
    logger.warning("⚠️ GEMINI_API_KEY manquante — chatbot et détection de culture désactivés")

logger.info("Initialisation terminée. Serveur prêt.")

# ─────────────────────────────────────────────
# Schémas Pydantic
# ─────────────────────────────────────────────
class MessageChat(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    contexte: Optional[str] = Field(None, description="Contexte du dernier diagnostic")
    historique: Optional[list] = Field(default=[], description="Historique de la conversation")


class DonneesRapport(BaseModel):
    nom_agriculteur: str = "Agriculteur"
    email: str
    culture: str                      # 'mais' ou 'manioc'
    date_analyse: str
    resultat: dict                    # résultat renvoyé par /predict/...
    localisation: Optional[str] = None


# ─────────────────────────────────────────────
# Détection de la culture par Gemini Vision
# ─────────────────────────────────────────────
PROMPT_DETECTION_CULTURE = """Tu es un système de vision agronomique. Analyse cette image et détermine
quelle plante y figure, parmi UNIQUEMENT ces possibilités :

- "mais"   : feuille ou plante de maïs (Zea mays) — feuilles longues, rubanées, nervures parallèles
- "manioc" : feuille ou plante de manioc (Manihot esculenta) — feuilles palmées à lobes profonds (en forme de main)
- "autre"  : toute autre chose (autre plante, personne, animal, objet, paysage, image floue/illisible, etc.)

Réponds STRICTEMENT au format JSON, sans texte autour, sans balises Markdown :
{"culture": "mais"|"manioc"|"autre", "confiance": <nombre entre 0 et 1>, "raison": "<courte justification en français>"}

Règles :
- Sois exigeant : ne réponds "mais" ou "manioc" que si tu es réellement sûr de reconnaître la plante.
- Au moindre doute, si la plante n'est pas clairement du maïs ou du manioc, réponds "autre".
- "confiance" reflète ta certitude sur la culture identifiée."""


def _extraire_json(texte: str) -> dict:
    """Extrait le premier objet JSON d'une réponse Gemini, même si entourée de texte ou de balises."""
    txt = texte.strip()
    if txt.startswith("```"):
        txt = txt.strip("`")
        if txt.lstrip().lower().startswith("json"):
            txt = txt.lstrip()[4:]
    debut = txt.find("{")
    fin   = txt.rfind("}")
    if debut != -1 and fin != -1 and fin > debut:
        txt = txt[debut:fin + 1]
    return json.loads(txt)


def detecter_culture(image: Image.Image) -> dict:
    """
    Interroge Gemini Vision pour identifier la culture présente sur l'image.
    Retourne : {"culture": "mais"|"manioc"|"autre", "confiance": float, "raison": str}
    En cas d'échec, renvoie "autre" par précaution.
    """
    if gemini_vision is None:
        return {"culture": "autre", "confiance": 0.0,
                "raison": "Service de détection indisponible (clé API manquante)."}
    try:
        response = gemini_vision.generate_content([PROMPT_DETECTION_CULTURE, image])
        data = _extraire_json(response.text)

        culture = str(data.get("culture", "autre")).strip().lower()
        if culture not in ("mais", "manioc", "autre"):
            culture = "autre"
        try:
            confiance = float(data.get("confiance", 0.0))
        except (TypeError, ValueError):
            confiance = 0.0
        confiance = max(0.0, min(1.0, confiance))

        return {"culture": culture, "confiance": confiance, "raison": str(data.get("raison", "")).strip()}
    except Exception as e:
        logger.error(f"Erreur détection culture (Gemini) : {e}")
        return {"culture": "autre", "confiance": 0.0,
                "raison": "Impossible d'analyser l'image pour le moment."}


# ─────────────────────────────────────────────
# Prédiction de la maladie (filet de sécurité par seuil de confiance)
# ─────────────────────────────────────────────
def _preparer_image(image: Image.Image) -> np.ndarray:
    """Redimensionne et prétraite une image PIL pour EfficientNet."""
    img = image.convert("RGB").resize((IMG_SIZE, IMG_SIZE))
    arr = np.array(img, dtype=np.float32)
    # keras.applications.efficientnet.preprocess_input était appelé ici. C'est un
    # no-op documenté (`return x`) : la normalisation est intégrée au modèle, et
    # les couches Rescaling/Normalization ont été figées dans le graphe ONNX.
    # Le prétraitement est donc rigoureusement identique à l'ancienne version.
    return np.expand_dims(arr, axis=0)


def predire_maladie(image: Image.Image, culture: str) -> dict:
    """
    Prédit la maladie foliaire pour une image DÉJÀ identifiée comme appartenant
    à la culture donnée. Seul filet ici : le seuil de confiance entre maladies.
    """
    cfg    = CONFIG_CULTURES[culture]
    modele = MODELES[culture]

    arr = _preparer_image(image)
    nom_entree = modele.get_inputs()[0].name
    proba     = modele.run(None, {nom_entree: arr})[0][0]
    classe    = int(np.argmax(proba))
    confiance = float(proba[classe])

    if confiance < cfg["seuil"]:
        return {
            "valide": False,
            "culture": cfg["nom"],
            "message": "Confiance insuffisante pour établir un diagnostic fiable. "
                       "Merci de fournir une photo plus nette de la feuille.",
            "confiance": round(confiance * 100, 1),
        }

    infos = cfg["infos"][classe]
    return {
        "valide": True,
        "culture": cfg["nom"],
        "classe": classe,
        "saine": infos["gravite"] == "Aucune",
        "maladie": infos["titre"],
        "confiance": round(confiance * 100, 1),
        "infos": infos,
        "toutes_probabilites": {
            cfg["class_names"][i]: round(float(p) * 100, 1)
            for i, p in enumerate(proba)
        },
    }


# ─────────────────────────────────────────────
# Génération du rapport PDF
# ─────────────────────────────────────────────
VERT_FONCE = colors.HexColor('#14532d')
VERT       = colors.HexColor('#166534')
VERT_CLAIR = colors.HexColor('#16a34a')
JAUNE      = colors.HexColor('#facc15')
ARDOISE    = colors.HexColor('#475569')
GRIS_CLAIR = colors.HexColor('#e2e8f0')


def _bandeau_pdf(canvas, doc):
    """En-tête et pied de page dessinés sur chaque page du rapport."""
    canvas.saveState()
    largeur, hauteur = A4

    # ── Bandeau supérieur ──
    canvas.setFillColor(VERT_FONCE)
    canvas.rect(0, hauteur - 2.4 * cm, largeur, 2.4 * cm, stroke=0, fill=1)

    canvas.setFillColor(colors.white)
    canvas.setFont('Helvetica-Bold', 17)
    canvas.drawString(2 * cm, hauteur - 1.5 * cm, "AgriScan")

    canvas.setFillColor(JAUNE)
    canvas.setFont('Helvetica', 8.5)
    canvas.drawString(2 * cm, hauteur - 2.0 * cm, "Diagnostic phytosanitaire assisté par IA")

    canvas.setFillColor(colors.HexColor('#bbf7d0'))
    canvas.setFont('Helvetica', 8.5)
    canvas.drawRightString(largeur - 2 * cm, hauteur - 1.5 * cm, "Rapport automatisé")
    canvas.drawRightString(largeur - 2 * cm, hauteur - 2.0 * cm, datetime.now().strftime('%d/%m/%Y'))

    # Filet dégradé (deux segments : vert puis jaune)
    canvas.setFillColor(VERT_CLAIR)
    canvas.rect(0, hauteur - 2.5 * cm, largeur * 0.6, 0.1 * cm, stroke=0, fill=1)
    canvas.setFillColor(JAUNE)
    canvas.rect(largeur * 0.6, hauteur - 2.5 * cm, largeur * 0.4, 0.1 * cm, stroke=0, fill=1)

    # ── Pied de page ──
    canvas.setStrokeColor(GRIS_CLAIR)
    canvas.setLineWidth(0.5)
    canvas.line(2 * cm, 1.5 * cm, largeur - 2 * cm, 1.5 * cm)

    canvas.setFillColor(colors.HexColor('#94a3b8'))
    canvas.setFont('Helvetica', 7.5)
    canvas.drawString(2 * cm, 1.1 * cm, "AgriScan — outil d'aide à la décision, ne remplace pas l'avis d'un agronome")
    canvas.drawRightString(largeur - 2 * cm, 1.1 * cm, f"Page {doc.page}")

    canvas.restoreState()


def _table_cles_valeurs(lignes: list, couleur_fond: str, couleur_accent=None) -> Table:
    """Table à deux colonnes, style épuré (pas de grille lourde)."""
    accent = couleur_accent or VERT
    table = Table(lignes, colWidths=[5 * cm, 11 * cm])
    table.setStyle(TableStyle([
        ('BACKGROUND',    (0, 0), (0, -1), colors.HexColor(couleur_fond)),
        ('TEXTCOLOR',     (0, 0), (0, -1), accent),
        ('FONTNAME',      (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME',      (1, 0), (1, -1), 'Helvetica'),
        ('FONTSIZE',      (0, 0), (-1, -1), 9.5),
        ('TEXTCOLOR',     (1, 0), (1, -1), colors.HexColor('#0f172a')),
        ('LINEBELOW',     (0, 0), (-1, -2), 0.4, GRIS_CLAIR),
        ('LINEBEFORE',    (0, 0), (0, -1), 2, accent),
        ('VALIGN',        (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING',    (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
        ('LEFTPADDING',   (0, 0), (-1, -1), 9),
        ('RIGHTPADDING',  (0, 0), (-1, -1), 9),
    ]))
    return table


def generer_pdf_rapport(donnees: DonneesRapport, texte_ia: str) -> bytes:
    """Rapport PDF designé : bandeau, cartes de résultat, symptômes, conseils IA."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        rightMargin=2 * cm, leftMargin=2 * cm,
        topMargin=3.2 * cm, bottomMargin=2 * cm,
        title=f"Rapport AgriScan — {donnees.nom_agriculteur or 'Agriculteur'}",
        author="AgriScan",
    )

    r      = donnees.resultat or {}
    infos  = r.get("infos", {}) or {}
    saine  = r.get("saine") is True
    accent = colors.HexColor(infos.get("couleur") or '#16a34a')

    styles = getSampleStyleSheet()
    titre_style = ParagraphStyle('TitreAgri', parent=styles['Title'], fontSize=17,
                                 textColor=VERT_FONCE, spaceAfter=2, alignment=0)
    sous_titre_style = ParagraphStyle('SousTitreAgri', parent=styles['Heading2'], fontSize=11.5,
                                      textColor=VERT, spaceBefore=14, spaceAfter=6)
    corps_style = ParagraphStyle('CorpsAgri', parent=styles['Normal'], fontSize=9.5,
                                 leading=14.5, textColor=colors.HexColor('#334155'))
    puce_style = ParagraphStyle('PuceAgri', parent=corps_style, fontSize=9.5, leading=14)
    intro_style = ParagraphStyle('IntroAgri', parent=styles['Normal'], fontSize=9,
                                 textColor=ARDOISE, spaceAfter=10)

    contenu = []

    # ── Titre + badge d'état ──
    contenu.append(Paragraph("Rapport de diagnostic phytosanitaire", titre_style))
    contenu.append(Paragraph(
        f"Analyse réalisée le {donnees.date_analyse} — Culture : "
        f"<b>{CONFIG_CULTURES.get(donnees.culture, {}).get('nom', donnees.culture)}</b>",
        intro_style))

    badge_txt = "FEUILLE SAINE" if saine else "MALADIE DÉTECTÉE"
    badge = Table([[badge_txt]], colWidths=[4.6 * cm])
    badge.setStyle(TableStyle([
        ('BACKGROUND',    (0, 0), (-1, -1), colors.HexColor('#dcfce7' if saine else '#fee2e2')),
        ('TEXTCOLOR',     (0, 0), (-1, -1), colors.HexColor('#15803d' if saine else '#b91c1c')),
        ('FONTNAME',      (0, 0), (-1, -1), 'Helvetica-Bold'),
        ('FONTSIZE',      (0, 0), (-1, -1), 9),
        ('ALIGN',         (0, 0), (-1, -1), 'CENTER'),
        ('TOPPADDING',    (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    contenu.append(badge)
    contenu.append(Spacer(1, 0.5 * cm))

    # ── Informations ──
    contenu.append(Paragraph("Informations", sous_titre_style))
    data_info = [
        ["Agriculteur", donnees.nom_agriculteur or "—"],
        ["Email", donnees.email],
        ["Culture", CONFIG_CULTURES.get(donnees.culture, {}).get("nom", donnees.culture)],
        ["Date d'analyse", donnees.date_analyse],
    ]
    if donnees.localisation:
        data_info.append(["Localisation", donnees.localisation])
    contenu.append(_table_cles_valeurs(data_info, '#f0fdf4'))

    # ── Résultat du diagnostic ──
    contenu.append(Paragraph("Résultat du diagnostic", sous_titre_style))
    data_res = [
        ["Diagnostic", Paragraph(f"<b>{infos.get('titre', r.get('maladie', 'N/A'))}</b>", corps_style)],
        ["Agent responsable", infos.get("agent", "—")],
        ["Confiance du modèle", f"{r.get('confiance', 'N/A')} %"],
        ["Gravité", infos.get("gravite", "N/A")],
    ]
    contenu.append(_table_cles_valeurs(data_res, '#f8fafc', accent))

    # ── Description ──
    if infos.get("description"):
        contenu.append(Paragraph("Description", sous_titre_style))
        contenu.append(Paragraph(infos["description"], corps_style))

    # ── Symptômes ──
    if infos.get("symptomes"):
        contenu.append(Paragraph("Symptômes caractéristiques", sous_titre_style))
        contenu.append(ListFlowable(
            [ListItem(Paragraph(s, puce_style), leftIndent=10) for s in infos["symptomes"]],
            bulletType='bullet', start='•', bulletColor=colors.HexColor('#d97706'),
            leftIndent=14, bulletFontSize=8))

    # ── Recommandations ──
    if infos.get("recommandations"):
        contenu.append(Paragraph("Recommandations agronomiques", sous_titre_style))
        contenu.append(ListFlowable(
            [ListItem(Paragraph(s, puce_style), leftIndent=10) for s in infos["recommandations"]],
            bulletType='bullet', start='•', bulletColor=colors.HexColor('#2563eb'),
            leftIndent=14, bulletFontSize=8))

    # ── Conseils personnalisés (Gemini) ──
    if texte_ia:
        contenu.append(Paragraph("Conseils personnalisés (assistés par IA)", sous_titre_style))
        bloc_ia = Table([[Paragraph(texte_ia.replace('\n', '<br/>'), corps_style)]], colWidths=[16 * cm])
        bloc_ia.setStyle(TableStyle([
            ('BACKGROUND',    (0, 0), (-1, -1), colors.HexColor('#f6fdf7')),
            ('BOX',           (0, 0), (-1, -1), 0.5, colors.HexColor('#d5eddc')),
            ('LINEBEFORE',    (0, 0), (0, -1), 2.5, VERT_CLAIR),
            ('TOPPADDING',    (0, 0), (-1, -1), 11),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 11),
            ('LEFTPADDING',   (0, 0), (-1, -1), 12),
            ('RIGHTPADDING',  (0, 0), (-1, -1), 12),
        ]))
        contenu.append(bloc_ia)

    # ── Avertissement ──
    contenu.append(Spacer(1, 0.5 * cm))
    contenu.append(HRFlowable(width="100%", thickness=0.5, color=GRIS_CLAIR))
    avert = ParagraphStyle('AvertAgri', parent=styles['Normal'], fontSize=7.5,
                           textColor=colors.HexColor('#94a3b8'), spaceBefore=8, leading=11)
    contenu.append(Paragraph(
        "Ce rapport est généré par un système d'aide à la décision assisté par intelligence artificielle. "
        "Il ne remplace pas l'expertise d'un agronome ou d'un service de protection des végétaux. "
        "Pour tout traitement phytosanitaire, respectez les doses homologuées et les consignes de sécurité.",
        avert))

    doc.build(contenu, onFirstPage=_bandeau_pdf, onLaterPages=_bandeau_pdf)
    buffer.seek(0)
    return buffer.read()


# ─────────────────────────────────────────────
# Email HTML — construction du corps designé
# ─────────────────────────────────────────────
def _carte_resultat_html(titre: str, lignes: list, couleur: str) -> str:
    """Carte « clé → valeur » pour l'email HTML (bordure et titre teintés)."""
    items = "".join(
        f'<tr>'
        f'<td style="padding:3px 0;color:#475569;font-size:14px;">{_esc(str(k))}</td>'
        f'<td style="padding:3px 0;text-align:right;font-weight:700;color:#0f172a;font-size:14px;">{_esc(str(v))}</td>'
        f'</tr>'
        for k, v in lignes
    )
    return f"""
    <tr><td style="padding:6px 0;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation"
             style="background:{couleur}14;border:1px solid {couleur}44;border-radius:12px;">
        <tr><td style="padding:13px 16px;">
          <div style="font-weight:700;color:{couleur};font-size:12px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px;">{_esc(titre)}</div>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">{items}</table>
        </td></tr>
      </table>
    </td></tr>"""


def _carte_liste_html(titre: str, elements: list, couleur: str) -> str:
    """Carte à puces (symptômes, recommandations) pour l'email HTML."""
    if not elements:
        return ""
    puces = "".join(
        f'<tr>'
        f'<td valign="top" style="padding:3px 8px 3px 0;color:{couleur};font-size:14px;line-height:1.5;">&bull;</td>'
        f'<td style="padding:3px 0;color:#334155;font-size:13.5px;line-height:1.6;">{_esc(str(e))}</td>'
        f'</tr>'
        for e in elements
    )
    return f"""
    <tr><td style="padding:6px 0;">
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation"
             style="background:{couleur}0f;border:1px solid {couleur}33;border-radius:12px;">
        <tr><td style="padding:13px 16px;">
          <div style="font-weight:700;color:{couleur};font-size:12px;text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px;">{_esc(titre)}</div>
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">{puces}</table>
        </td></tr>
      </table>
    </td></tr>"""


def _construire_email_html(donnees: "DonneesRapport", texte_ia: str, culture_nom: str) -> str:
    """Corps HTML responsive et compatible clients mail (tables + styles inline)."""
    r      = donnees.resultat or {}
    infos  = r.get("infos", {}) or {}
    accent = infos.get("couleur") or "#16a34a"
    saine  = r.get("saine") is True

    # ── Cartes de résultat ──
    lignes = [
        ("Culture analysée", culture_nom),
        ("Diagnostic", infos.get("titre") or r.get("maladie") or "—"),
    ]
    if not saine and infos.get("agent") and infos.get("agent") != "—":
        lignes.append(("Agent responsable", infos["agent"]))
    lignes.append(("Confiance du modèle", f"{r.get('confiance', '—')}%"))
    lignes.append(("Gravité", infos.get("gravite") or "—"))
    if donnees.localisation:
        lignes.append(("Localisation", donnees.localisation))

    cartes  = _carte_resultat_html("Résultat du diagnostic", lignes, accent)
    cartes += _carte_liste_html("Symptômes caractéristiques", infos.get("symptomes") or [], "#d97706")
    cartes += _carte_liste_html("Recommandations agronomiques", infos.get("recommandations") or [], "#2563eb")

    description = _esc(infos.get("description") or "")
    bloc_description = f"""
        <tr><td style="padding:4px 32px 0;">
          <p style="margin:0;font-size:13.5px;line-height:1.7;color:#475569;">{description}</p>
        </td></tr>""" if description else ""

    conseils_html = _esc(texte_ia or "").replace("\n", "<br/>")
    bloc_conseils = f"""
        <tr><td style="padding:14px 32px 4px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f6fdf7;border:1px solid #d5eddc;border-radius:12px;">
            <tr><td style="padding:16px 18px;">
              <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#166534;margin-bottom:8px;">&#10024; Conseils personnalisés</div>
              <div style="font-size:13.5px;line-height:1.7;color:#334155;">{conseils_html}</div>
            </td></tr>
          </table>
        </td></tr>""" if conseils_html else ""

    badge    = "Feuille saine" if saine else "Maladie détectée"
    badge_bg = "#dcfce7" if saine else "#fee2e2"
    badge_fg = "#15803d" if saine else "#b91c1c"

    return f"""<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eef5ee;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#eef5ee;padding:24px 12px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" role="presentation"
             style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 8px 30px rgba(6,46,20,0.10);">

        <!-- En-tête -->
        <tr><td style="background:linear-gradient(135deg,#14532d,#166534);padding:28px 32px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation"><tr>
            <td style="font-size:24px;font-weight:800;color:#ffffff;letter-spacing:.3px;">
              &#127807; Agri<span style="color:#fde047;">Scan</span>
            </td>
            <td align="right" style="color:#bbf7d0;font-size:12px;font-weight:600;">Rapport automatisé</td>
          </tr></table>
        </td></tr>
        <tr><td style="height:4px;background:linear-gradient(90deg,#4ade80,#facc15,#4ade80);"></td></tr>

        <!-- Corps -->
        <tr><td style="padding:30px 32px 8px;">
          <p style="margin:0 0 6px;font-size:18px;font-weight:700;color:#0f172a;">Bonjour {_esc(donnees.nom_agriculteur or 'Agriculteur')},</p>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#475569;">
            Voici le <strong>rapport de diagnostic phytosanitaire</strong> de votre culture de
            <strong>{_esc(culture_nom)}</strong>, analysée le {_esc(donnees.date_analyse)}.
            Le rapport complet est disponible en <strong>pièce jointe (PDF)</strong>.
          </p>
          <span style="display:inline-block;background:{badge_bg};color:{badge_fg};font-size:12px;font-weight:700;
                       padding:6px 12px;border-radius:999px;letter-spacing:.03em;">{badge}</span>
        </td></tr>
        {bloc_description}

        <!-- Résultats -->
        <tr><td style="padding:10px 32px 4px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">{cartes}</table>
        </td></tr>

        {bloc_conseils}

        <!-- Avertissement -->
        <tr><td style="padding:16px 32px 4px;">
          <p style="margin:0;font-size:11.5px;line-height:1.6;color:#92766a;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:12px 14px;">
            &#9888;&#65039; Ce rapport est un outil d'aide à la décision assisté par IA. Il ne remplace pas l'expertise
            d'un agronome. Pour tout traitement phytosanitaire, respectez les doses homologuées et les consignes de sécurité.
          </p>
        </td></tr>

        <!-- Pied -->
        <tr><td style="padding:22px 32px 28px;text-align:center;">
          <p style="margin:0;font-size:13px;font-weight:700;color:#166534;">AgriScan</p>
          <p style="margin:4px 0 0;font-size:11px;color:#94a3b8;">Rapport automatisé &middot; Merci de ne pas répondre à cet email &middot; {datetime.now().strftime('%d/%m/%Y')}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>"""


def envoyer_mail_avec_pdf(donnees: "DonneesRapport", pdf_bytes: bytes, texte_ia: str, culture_nom: str):
    """Envoie le rapport (email HTML designé + PDF en pièce jointe) via Gmail SMTP."""
    nom        = donnees.nom_agriculteur or "Agriculteur"
    email_dest = donnees.email
    r          = donnees.resultat or {}
    infos      = r.get("infos", {}) or {}
    diagnostic = infos.get("titre") or r.get("maladie") or "Diagnostic"

    msg = MIMEMultipart('mixed')
    msg['From']    = f"AgriScan <{GMAIL_ADDRESS}>"
    msg['To']      = email_dest
    msg['Subject'] = f"Rapport de diagnostic {culture_nom} — {diagnostic} — AgriScan"

    # Alternative texte brut + HTML (le client mail choisit ce qu'il sait afficher)
    corps = MIMEMultipart('alternative')
    texte_brut = (
        f"Bonjour {nom},\n\n"
        f"Voici le rapport de diagnostic phytosanitaire de votre culture de {culture_nom},\n"
        f"analysée le {donnees.date_analyse}.\n\n"
        f"Diagnostic : {diagnostic}\n"
        f"Confiance  : {r.get('confiance', '—')}%\n"
        f"Gravité    : {infos.get('gravite', '—')}\n\n"
        "Le rapport complet (symptômes, recommandations et conseils personnalisés)\n"
        "est disponible en pièce jointe au format PDF.\n\n"
        "⚠️ Ce rapport est un outil d'aide à la décision. En cas de doute, rapprochez-vous\n"
        "d'un agronome ou d'un service de vulgarisation agricole.\n\n"
        "Bonne culture,\n"
        "L'équipe AgriScan\n"
    )
    corps.attach(MIMEText(texte_brut, 'plain', 'utf-8'))
    corps.attach(MIMEText(_construire_email_html(donnees, texte_ia, culture_nom), 'html', 'utf-8'))
    msg.attach(corps)

    # Pièce jointe PDF.
    # Le nom de fichier doit rester en ASCII pur : un accent (« maïs ») pousse la
    # librairie email à encoder TOUT l'en-tête Content-Disposition en RFC 2047,
    # ce qui casse la pièce jointe (les clients mail ne la reconnaissent plus).
    nom_fichier = f"rapport_agriscan_{_slug_ascii(culture_nom)}_{datetime.now().strftime('%Y%m%d')}.pdf"

    piece = MIMEBase('application', 'pdf')
    piece.set_payload(pdf_bytes)
    encoders.encode_base64(piece)
    # Forme à trois arguments : les paramètres sont encodés proprement si besoin.
    piece.add_header('Content-Disposition', 'attachment', filename=nom_fichier)
    msg.attach(piece)

    with smtplib.SMTP_SSL('smtp.gmail.com', 465) as server:
        server.login(GMAIL_ADDRESS, GMAIL_APP_PASSWORD)
        server.sendmail(GMAIL_ADDRESS, email_dest, msg.as_string())


# ─────────────────────────────────────────────
# Utilitaire : lecture + ouverture de l'image uploadée
# ─────────────────────────────────────────────
async def _lire_image(image: UploadFile) -> Image.Image:
    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(status_code=422, detail="Le fichier doit être une image (JPG, PNG, etc.)")
    try:
        image_bytes = await image.read()
        return Image.open(io.BytesIO(image_bytes))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=422, detail="Image illisible ou corrompue.")


# ─────────────────────────────────────────────
# Routes
# ─────────────────────────────────────────────
@app.get("/health", tags=["Système"])
def health_check():
    return {
        "status": "ok",
        "modeles": {"mais": modele_mais is not None, "manioc": modele_manioc is not None},
        "chatbot": gemini_model is not None,
        "detection_culture": gemini_vision is not None,
    }


# ---- Prédiction avec routage automatique (Gemini identifie la culture) ----
@app.post("/predict/auto", tags=["Diagnostic"])
async def predict_auto(image: UploadFile = File(...)):
    """
    Pipeline complet :
      1. Gemini Vision identifie la culture (maïs / manioc / autre)
      2. Si "autre" ou culture non fiable  -> image non prise en charge
      3. Sinon  -> routage vers le modèle EfficientNet de la culture détectée
    """
    if gemini_vision is None:
        raise HTTPException(status_code=503, detail="Détection de culture indisponible — clé API Gemini manquante")

    img = await _lire_image(image)

    detection = detecter_culture(img)
    culture   = detection["culture"]
    conf_det  = detection["confiance"]

    if culture == "autre" or conf_det < SEUIL_DETECTION_CULTURE:
        return {
            "valide": False,
            "etape": "detection_culture",
            "type_rejet": "hors_sujet",
            "culture_detectee": culture,
            "confiance_detection": round(conf_det * 100, 1),
            "message": "Image non prise en charge. AgriScan analyse uniquement les feuilles de maïs "
                       "et de manioc. Merci de photographier une feuille de l'une de ces deux cultures.",
            "raison": detection.get("raison", ""),
        }

    if MODELES[culture] is None:
        raise HTTPException(status_code=503, detail=f"Modèle {culture} non disponible")

    try:
        resultat = predire_maladie(img, culture)
    except Exception as e:
        logger.error(f"Erreur prédiction {culture} : {e}")
        raise HTTPException(status_code=500, detail="Erreur lors de l'analyse de l'image")

    resultat["etape"] = "diagnostic"
    resultat["culture_detectee"] = culture
    resultat["confiance_detection"] = round(conf_det * 100, 1)
    return resultat


# ---- Prédiction avec culture imposée (sans appel Gemini) ----
async def _predict_culture_imposee(image: UploadFile, culture: str):
    if MODELES[culture] is None:
        raise HTTPException(status_code=503, detail=f"Modèle {culture} non disponible")
    img = await _lire_image(image)
    try:
        return predire_maladie(img, culture)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Erreur prédiction {culture} : {e}")
        raise HTTPException(status_code=500, detail="Erreur lors de l'analyse de l'image")


@app.post("/predict/mais", tags=["Diagnostic"])
async def predict_mais(image: UploadFile = File(...)):
    """Diagnostic maïs — culture imposée (sans détection Gemini). 4 classes + seuil de confiance."""
    return await _predict_culture_imposee(image, "mais")


@app.post("/predict/manioc", tags=["Diagnostic"])
async def predict_manioc(image: UploadFile = File(...)):
    """Diagnostic manioc — culture imposée (sans détection Gemini). 5 classes + seuil de confiance."""
    return await _predict_culture_imposee(image, "manioc")


# ---- Prédiction avec validation de la culture choisie par l'utilisateur ----
@app.post("/predict/valide/{culture}", tags=["Diagnostic"])
async def predict_valide(culture: str, image: UploadFile = File(...)):
    """
    Diagnostic avec garde-fou Gemini sur la culture sélectionnée dans l'interface.
    `culture` (URL) = culture choisie : "mais" ou "manioc".
    Attrape deux erreurs : image hors-sujet, ou culture différente de celle sélectionnée.
    """
    if culture not in CONFIG_CULTURES:
        raise HTTPException(status_code=422, detail="Culture inconnue (attendu : 'mais' ou 'manioc').")

    if gemini_vision is None:
        raise HTTPException(status_code=503, detail="Détection de culture indisponible — clé API Gemini manquante")

    if MODELES[culture] is None:
        raise HTTPException(status_code=503, detail=f"Modèle {culture} non disponible")

    img = await _lire_image(image)
    nom_choisi = CONFIG_CULTURES[culture]["nom"]

    detection = detecter_culture(img)
    culture_detectee = detection["culture"]
    conf_det = detection["confiance"]

    # Cas A — ni maïs ni manioc, ou détection non fiable
    if culture_detectee == "autre" or conf_det < SEUIL_DETECTION_CULTURE:
        return {
            "valide": False,
            "etape": "detection_culture",
            "type_rejet": "hors_sujet",
            "culture_choisie": culture,
            "culture_detectee": culture_detectee,
            "confiance_detection": round(conf_det * 100, 1),
            "message": f"Image non prise en charge. Cette photo ne semble pas être une feuille de "
                       f"{nom_choisi.lower()}. AgriScan analyse uniquement les feuilles de maïs et de manioc.",
            "raison": detection.get("raison", ""),
        }

    # Cas B — culture connue mais différente de celle sélectionnée
    if culture_detectee != culture:
        nom_detecte = CONFIG_CULTURES[culture_detectee]["nom"]
        return {
            "valide": False,
            "etape": "detection_culture",
            "type_rejet": "mauvaise_culture",
            "culture_choisie": culture,
            "culture_detectee": culture_detectee,
            "confiance_detection": round(conf_det * 100, 1),
            "message": f"Vous avez sélectionné « {nom_choisi} », mais cette image semble être "
                       f"une feuille de « {nom_detecte} ». Sélectionnez « {nom_detecte} » puis relancez l'analyse.",
            "raison": detection.get("raison", ""),
        }

    # Cas C — culture correcte : diagnostic
    try:
        resultat = predire_maladie(img, culture)
    except Exception as e:
        logger.error(f"Erreur prédiction {culture} : {e}")
        raise HTTPException(status_code=500, detail="Erreur lors de l'analyse de l'image")

    resultat["etape"] = "diagnostic"
    resultat["culture_detectee"] = culture_detectee
    resultat["confiance_detection"] = round(conf_det * 100, 1)
    return resultat


@app.post("/chat", tags=["Assistant IA"])
async def chat(payload: MessageChat):
    if gemini_model is None:
        raise HTTPException(status_code=503, detail="Chatbot non disponible — clé API manquante")
    try:
        prompt_final = payload.message
        if payload.contexte:
            prompt_final = (
                f"[CONTEXTE — DERNIER DIAGNOSTIC DE L'AGRICULTEUR : {payload.contexte}]\n\n"
                f"Question : {payload.message}"
            )

        historique_gemini = []
        for msg in (payload.historique or []):
            if msg.get('role') in ('user', 'model') and msg.get('content'):
                historique_gemini.append({"role": msg['role'], "parts": [msg['content']]})

        chat_session = gemini_model.start_chat(history=historique_gemini)
        response = chat_session.send_message(prompt_final)
        return {
            "reponse": response.text,
            "tokens_utilises": response.usage_metadata.total_token_count if hasattr(response, 'usage_metadata') else None,
        }
    except Exception as e:
        logger.error(f"Erreur chatbot Gemini : {e}")
        raise HTTPException(status_code=500, detail="Erreur lors de la génération de la réponse")


@app.post("/rapport/envoyer", tags=["Rapports"])
async def envoyer_rapport(donnees: DonneesRapport):
    if not GMAIL_ADDRESS or not GMAIL_APP_PASSWORD:
        raise HTTPException(status_code=503, detail="Service mail non configuré")

    if not donnees.resultat or not donnees.resultat.get("valide"):
        raise HTTPException(
            status_code=422,
            detail="Aucun diagnostic valide à envoyer. Relancez une analyse avec une photo exploitable.")

    culture_nom = CONFIG_CULTURES.get(donnees.culture, {}).get("nom", donnees.culture)
    try:
        if gemini_model:
            r = donnees.resultat
            infos = r.get("infos", {})
            prompt = f"""
Tu es un conseiller agricole. Rédige des conseils personnalisés, concrets et bienveillants
pour l'agriculteur {donnees.nom_agriculteur} dont la culture de {culture_nom} a reçu ce diagnostic :

- Diagnostic : {infos.get('titre', r.get('maladie'))}
- Agent responsable : {infos.get('agent', '—')}
- Confiance du modèle : {r.get('confiance')}%
- Gravité : {infos.get('gravite')}

Rédige (environ 180 mots, en français, ton chaleureux et pratique) :
1. Un résumé clair de la situation en langage simple
2. Les 2-3 actions prioritaires à mener maintenant
3. Comment éviter que le problème ne revienne (prévention)
Ne mets pas de titre, commence directement par le texte.
"""
            texte_ia = gemini_model.generate_content(prompt).text
        else:
            texte_ia = "Conseils automatiques indisponibles. Rapprochez-vous d'un service de vulgarisation agricole."

        pdf_bytes = generer_pdf_rapport(donnees, texte_ia)
        envoyer_mail_avec_pdf(donnees, pdf_bytes, texte_ia, culture_nom)

        return {"success": True, "message": f"Rapport envoyé avec succès à {donnees.email}"}

    except smtplib.SMTPAuthenticationError:
        raise HTTPException(status_code=503, detail="Erreur d'authentification Gmail — vérifiez le mot de passe d'application")
    except Exception as e:
        logger.error(f"Erreur envoi rapport : {e}")
        raise HTTPException(status_code=500, detail=f"Erreur lors de l'envoi du rapport : {str(e)}")


@app.get("/", tags=["Système"])
def root():
    return {"message": "API AgriScan — en ligne", "documentation": "/docs", "version": "1.1.0"}
