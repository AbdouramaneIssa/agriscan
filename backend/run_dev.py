"""Lancement du backend AgriScan en développement.

    python run_dev.py            # démarrage normal (recommandé)
    python run_dev.py --reload   # rechargement auto — voir l'avertissement ci-dessous

⚠️  Le rechargement automatique (`--reload`) ne fonctionne PAS de façon fiable sur
    ce projet. Les modèles Keras/TensorFlow sont chargés au démarrage et laissent
    des threads non-daemon vivants : quand watchfiles détecte une modification, il
    demande l'arrêt du worker, mais celui-ci ne se termine jamais. Le rechargeur
    reste alors bloqué — il affiche « Reloading... » puis plus rien, et c'est
    l'ANCIEN code qui continue de répondre. Le piège est silencieux : le serveur
    répond normalement, avec la version périmée.

    En pratique : après toute modification de main.py, arrêtez ce script (Ctrl+C)
    et relancez-le. Le démarrage prend ~25 s (chargement des deux modèles).
"""
import sys

import uvicorn

if __name__ == "__main__":
    reload_actif = "--reload" in sys.argv

    if reload_actif:
        print("\n  /!\\  Mode --reload : voir l'avertissement en tete de run_dev.py.")
        print("       Si le log affiche « Reloading... » sans redemarrage complet,")
        print("       le code servi est perime : arretez et relancez le script.\n")

    uvicorn.run(
        "main:app",
        host="127.0.0.1",
        port=8000,
        reload=reload_actif,
        reload_dirs=["."] if reload_actif else None,
        # venv/ et models/ contiennent des milliers de fichiers : les surveiller
        # ralentit encore le rechargement.
        reload_excludes=["venv/*", "models/*", "__pycache__/*", "*.keras"] if reload_actif else None,
    )
