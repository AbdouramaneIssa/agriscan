"""
Conversion des modèles Keras (.keras) du dossier models/ en modèles ONNX (.onnx).

Les fichiers .keras d'origine ne sont ni modifiés ni déplacés : les .onnx sont
écrits à côté d'eux, avec le même nom de base.

La forme d'entrée exacte du modèle Keras est conservée (seul l'axe batch est
laissé dynamique, comme dans le modèle d'origine où il vaut None).

Stratégie de conversion
-----------------------
Les modèles sont des Keras 3 (.keras). tf2onnx ne sait pas lire directement un
modèle Keras 3 : on passe donc par un export SavedModel TensorFlow intermédiaire
(model.export()), que tf2onnx convertit ensuite. Ce détour a un effet de bord
utile : les couches de prétraitement intégrées à EfficientNet (Rescaling,
Normalization) sont tracées et figées en constantes dans le graphe, ce qui évite
l'erreur classique de tf2onnx sur ces couches.

Dependances (build uniquement, PAS au runtime)
---------------------------------------------
Ce script a besoin de tensorflow, keras et tf2onnx, qui ne figurent
volontairement plus dans requirements.txt : le serveur n'utilise plus
qu'onnxruntime. tf2onnx exige en outre protobuf~=3.20, alors que
google-generativeai exige protobuf>=4.25.8. Les deux ne cohabitent pas.

Pour relancer une conversion :
    pip install tf2onnx==1.16.1 protobuf==3.20.3   # avant
    python convert_to_onnx.py
    pip install protobuf==4.25.9                   # apres, pour Gemini

Usage :
    python convert_to_onnx.py            # convertit tous les .keras de models/
    python convert_to_onnx.py --opset 13
"""

import argparse
import contextlib
import io
import os
import shutil
import subprocess
import sys
import tempfile

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")


def lister_modeles_keras(dossier: str) -> list:
    fichiers = sorted(
        os.path.join(dossier, f) for f in os.listdir(dossier) if f.endswith(".keras")
    )
    return fichiers


def exporter_saved_model(chemin_keras: str, dossier_sortie: str):
    """Charge le .keras et l'exporte en SavedModel TensorFlow. Retourne (input_shape, output_shape)."""
    import keras

    modele = keras.models.load_model(chemin_keras)
    forme_entree = modele.input_shape
    forme_sortie = modele.output_shape
    print(f"    forme d'entrée  : {forme_entree}")
    print(f"    forme de sortie : {forme_sortie}")

    # model.export() est tres bavard : on capte sa sortie pour garder un log lisible
    with contextlib.redirect_stdout(io.StringIO()):
        modele.export(dossier_sortie)
    return forme_entree, forme_sortie


def trouver_signature(dossier_saved_model: str) -> str:
    """Retourne le nom de signature de service à utiliser pour tf2onnx."""
    import tensorflow as tf

    with contextlib.redirect_stdout(io.StringIO()):
        charge = tf.saved_model.load(dossier_saved_model)
    signatures = list(charge.signatures.keys())
    print(f"    signatures disponibles : {signatures}")
    for prefere in ("serving_default", "serve"):
        if prefere in signatures:
            return prefere
    if not signatures:
        raise RuntimeError("Aucune signature de service dans le SavedModel exporté.")
    return signatures[0]


def convertir(chemin_keras: str, opset: int) -> bool:
    nom_base = os.path.splitext(os.path.basename(chemin_keras))[0]
    chemin_onnx = os.path.join(MODELS_DIR, nom_base + ".onnx")

    print(f"\n[{nom_base}]")
    print(f"    source : {chemin_keras}")

    dossier_temp = tempfile.mkdtemp(prefix=f"sm_{nom_base}_")
    dossier_sm = os.path.join(dossier_temp, "saved_model")
    try:
        exporter_saved_model(chemin_keras, dossier_sm)
        signature = trouver_signature(dossier_sm)

        commande = [
            sys.executable, "-m", "tf2onnx.convert",
            "--saved-model", dossier_sm,
            "--output", chemin_onnx,
            "--opset", str(opset),
            "--tag", "serve",
            "--signature_def", signature,
        ]
        print(f"    conversion tf2onnx (opset {opset})...")
        resultat = subprocess.run(commande, capture_output=True, text=True)

        if resultat.returncode != 0:
            print("    [ECHEC] ÉCHEC tf2onnx")
            print("    ---- stdout ----")
            print(resultat.stdout[-4000:])
            print("    ---- stderr ----")
            print(resultat.stderr[-4000:])
            return False

        taille = os.path.getsize(chemin_onnx) / (1024 * 1024)
        taille_keras = os.path.getsize(chemin_keras) / (1024 * 1024)
        print(f"    [OK] écrit : {chemin_onnx}  ({taille:.1f} Mo, .keras d'origine : {taille_keras:.1f} Mo)")

        # Rappel des entrées/sorties du graphe ONNX produit
        import onnx

        modele_onnx = onnx.load(chemin_onnx)
        for e in modele_onnx.graph.input:
            dims = [d.dim_value if d.dim_value else (d.dim_param or "?")
                    for d in e.type.tensor_type.shape.dim]
            print(f"    entrée ONNX : {e.name} {dims}")
        for s in modele_onnx.graph.output:
            dims = [d.dim_value if d.dim_value else (d.dim_param or "?")
                    for d in s.type.tensor_type.shape.dim]
            print(f"    sortie ONNX : {s.name} {dims}")
        return True

    finally:
        shutil.rmtree(dossier_temp, ignore_errors=True)


def main():
    parseur = argparse.ArgumentParser(description="Convertit les .keras de models/ en .onnx")
    parseur.add_argument("--opset", type=int, default=13, help="Opset ONNX cible (défaut : 13)")
    args = parseur.parse_args()

    modeles = lister_modeles_keras(MODELS_DIR)
    if not modeles:
        print(f"Aucun fichier .keras trouvé dans {MODELS_DIR}")
        return 1

    print(f"Modèles .keras détectés dans {MODELS_DIR} :")
    for m in modeles:
        print(f"  - {os.path.basename(m)}")

    echecs = [m for m in modeles if not convertir(m, args.opset)]

    print("\n" + "=" * 70)
    print(f"Convertis : {len(modeles) - len(echecs)}/{len(modeles)}")
    for m in echecs:
        print(f"  [ECHEC] {os.path.basename(m)}")
    return 1 if echecs else 0


if __name__ == "__main__":
    sys.exit(main())
