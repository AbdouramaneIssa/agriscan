"""
Vérification de fidélité des conversions Keras -> ONNX.

Pour chaque modèle du dossier models/ possédant à la fois un .keras et un .onnx :
  - génère 20 entrées aléatoires à la forme exacte attendue par le modèle,
    en reproduisant le prétraitement réellement utilisé par l'API
    (image uint8 0-255 -> float32 -> efficientnet.preprocess_input) ;
  - fait passer chaque entrée dans le modèle Keras puis dans le modèle ONNX,
    en batch de 1, comme en production ;
  - affiche l'écart absolu maximum entre les deux vecteurs de sortie et le
    taux d'accord sur la classe prédite (argmax).

Aucun verdict n'est émis : seuls les chiffres sont affichés.

Usage :
    python verify_onnx.py [--n 20] [--seed 1234]
"""

import argparse
import os
import sys

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")

import numpy as np

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")


def paires_modeles(dossier: str) -> list:
    paires = []
    for f in sorted(os.listdir(dossier)):
        if not f.endswith(".keras"):
            continue
        base = os.path.splitext(f)[0]
        chemin_onnx = os.path.join(dossier, base + ".onnx")
        if os.path.exists(chemin_onnx):
            paires.append((base, os.path.join(dossier, f), chemin_onnx))
        else:
            print(f"[!]  {base} : aucun .onnx correspondant, ignoré")
    return paires


def verifier(base: str, chemin_keras: str, chemin_onnx: str, n: int, seed: int):
    import keras
    from keras.applications.efficientnet import preprocess_input
    import onnxruntime as ort

    print("\n" + "=" * 74)
    print(f"MODÈLE : {base}")
    print("=" * 74)

    modele = keras.models.load_model(chemin_keras)
    forme = modele.input_shape                      # ex. (None, 224, 224, 3)
    forme_echantillon = tuple(d if d is not None else 1 for d in forme)
    print(f"  forme d'entrée Keras : {forme}  ->  échantillon {forme_echantillon}")
    print(f"  forme de sortie      : {modele.output_shape}")

    session = ort.InferenceSession(chemin_onnx, providers=["CPUExecutionProvider"])
    nom_entree = session.get_inputs()[0].name
    print(f"  entrée ONNX          : {nom_entree} {session.get_inputs()[0].shape}")
    print(f"  sortie ONNX          : {session.get_outputs()[0].name} {session.get_outputs()[0].shape}")

    rng = np.random.default_rng(seed)

    ecarts_max = []
    accords = 0
    ecart_max_global = 0.0
    pire_index = -1

    print(f"\n  {n} entrées aléatoires (uint8 0-255 -> preprocess_input EfficientNet)\n")
    print(f"  {'#':>3}  {'écart abs. max':>16}  {'argmax Keras':>13}  {'argmax ONNX':>12}  {'accord':>7}")
    print("  " + "-" * 62)

    for i in range(n):
        brut = rng.integers(0, 256, size=forme_echantillon, dtype=np.uint8).astype(np.float32)
        entree = preprocess_input(brut)

        sortie_keras = modele.predict(entree, verbose=0)[0]
        sortie_onnx = session.run(None, {nom_entree: entree})[0][0]

        ecart = float(np.max(np.abs(sortie_keras.astype(np.float64) - sortie_onnx.astype(np.float64))))
        a_keras = int(np.argmax(sortie_keras))
        a_onnx = int(np.argmax(sortie_onnx))
        ok = a_keras == a_onnx
        accords += int(ok)

        ecarts_max.append(ecart)
        if ecart > ecart_max_global:
            ecart_max_global = ecart
            pire_index = i

        print(f"  {i:>3}  {ecart:>16.3e}  {a_keras:>13}  {a_onnx:>12}  {'oui' if ok else 'NON':>7}")

    ecarts_max = np.array(ecarts_max)
    taux = 100.0 * accords / n

    print("\n  -- Synthèse " + base + " " + "-" * max(0, 50 - len(base)))
    print(f"  écart absolu maximum          : {ecart_max_global:.6e}   (échantillon #{pire_index})")
    print(f"  écart absolu moyen (par éch.) : {float(ecarts_max.mean()):.6e}")
    print(f"  écart absolu médian           : {float(np.median(ecarts_max)):.6e}")
    print(f"  accord sur argmax             : {accords}/{n}  =  {taux:.1f} %")

    return {"modele": base, "ecart_max": ecart_max_global, "accord_pct": taux, "n": n}


def main():
    parseur = argparse.ArgumentParser(description="Compare les sorties Keras et ONNX")
    parseur.add_argument("--n", type=int, default=20, help="Nombre d'entrées aléatoires (défaut : 20)")
    parseur.add_argument("--seed", type=int, default=1234, help="Graine aléatoire (défaut : 1234)")
    args = parseur.parse_args()

    paires = paires_modeles(MODELS_DIR)
    if not paires:
        print("Aucune paire .keras/.onnx à vérifier.")
        return 1

    resultats = [verifier(b, k, o, args.n, args.seed) for b, k, o in paires]

    print("\n" + "=" * 74)
    print("RÉCAPITULATIF")
    print("=" * 74)
    print(f"{'modèle':<42} {'écart max':>14} {'accord argmax':>15}")
    print("-" * 74)
    for r in resultats:
        print(f"{r['modele']:<42} {r['ecart_max']:>14.3e} {r['accord_pct']:>14.1f} %")
    print(f"\n({resultats[0]['n']} entrées aléatoires par modèle)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
