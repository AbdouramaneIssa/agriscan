# AgriScan — Frontend (React + Vite + Tailwind)

Interface web de diagnostic des maladies du **maïs** et du **manioc**.

## Installation

```bash
cd frontend
npm install
```

## Configuration

Copier `.env.example` en `.env` et renseigner :
- `VITE_BACKEND_URL` — URL du backend FastAPI (défaut : `http://localhost:8000`)
- Les clés `VITE_FIREBASE_*` — configuration Firebase (Auth + Firestore)

## Lancement

```bash
npm run dev      # développement (http://localhost:5173)
npm run build    # build de production
npm run preview  # prévisualisation du build
```

## Fonctionnalités

- **Accueil** — présentation, cultures, maladies détectées, fonctionnement
- **Diagnostic** — sélection de culture, upload **ou caméra** (y compris caméra arrière du
  téléphone), email facultatif, envoi d'un rapport PDF par mail
- **Assistant IA (AgriBot)** — chatbot agronomique (Gemini) + widget flottant (mascotte robot)
- **Communauté** — fil de discussion avec **login inline** (connexion/création de compte au
  même endroit ; session persistante jusqu'à déconnexion ; consultation libre, connexion
  requise uniquement pour publier)
- **Tableau de bord** — métriques, graphiques (par maladie, par culture), historique, envoi de rapports

## Firebase

- **Auth** (email/mot de passe) — utilisé pour la communauté
- **Firestore** — collections `diagnostics` (historique) et `messages_agri` (communauté)

Pensez à activer **Authentication → Email/Password** et **Firestore** dans la console Firebase,
et à publier des règles Firestore adaptées.
