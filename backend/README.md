# AgriScan — Backend (FastAPI)

API de diagnostic des maladies foliaires du **Maïs** et du **Manioc** par deep learning
(EfficientNetB0), avec assistant IA (Gemini) et envoi de rapports PDF par mail.

## Prérequis

- **Python 3.11 ou 3.12** (TensorFlow 2.17 ne supporte pas encore Python 3.13).
- Les modèles ont été sauvegardés avec **Keras ≥ 3.15** : cette version est requise (déjà
  épinglée dans `requirements.txt`). Une version plus ancienne de Keras échouera au chargement
  (`VarianceScaling ... unexpected keyword argument 'input_axes'`).

## Installation

```bash
cd backend
python -m venv venv
# Windows
venv\Scripts\activate
# Linux/Mac
source venv/bin/activate

pip install -r requirements.txt
```

## Configuration

Copier `env.example` en `.env` et renseigner :
- `GEMINI_API_KEY` — clé Google AI Studio (chatbot)
- `GMAIL_ADDRESS` + `GMAIL_APP_PASSWORD` — pour l'envoi des rapports PDF

Les modèles `.keras` doivent être présents dans `backend/models/` :
- `module_mais_efficientnet_final.keras`
- `module_manioc_efficientnet_final.keras`

## Lancement

```bash
uvicorn main:app --reload --port 8000
```

Documentation interactive : http://localhost:8000/docs

## Routes

| Méthode | Route               | Description                                   |
|---------|---------------------|-----------------------------------------------|
| GET     | `/health`           | État du serveur et des modèles                |
| POST    | `/predict/mais`     | Diagnostic d'une feuille de maïs (image)      |
| POST    | `/predict/manioc`   | Diagnostic d'une feuille de manioc (image)    |
| POST    | `/chat`             | Assistant agronomique (Gemini)                |
| POST    | `/rapport/envoyer`  | Génère un PDF et l'envoie par mail            |

## Modèles

- **Maïs** — 4 états : Brûlure (Blight), Rouille commune, Cercosporiose, Sain
  (+ classe « Foreign Object » servant de filet de sécurité). Seuil de confiance : 0.85.
- **Manioc** — 5 états : Bactériose (CBB), Stries brunes (CBSD), Marbrure verte (CGM),
  Sain, Mosaïque (CMD) (+ « Foreign Object »). Seuil de confiance : 0.55.

Double filet de sécurité : rejet si la classe « Foreign Object » est prédite, ou si la
confiance est inférieure au seuil de la culture.
