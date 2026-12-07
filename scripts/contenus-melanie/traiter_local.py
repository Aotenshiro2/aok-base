#!/usr/bin/env python3
"""Traitement LOCAL (aucun acces a Telegram) : pour chaque media de Melanie deja telecharge en entier,
extrait le texte du PDF (PyMuPDF) ou transcrit la video (faster-whisper large-v3-turbo, GPU).
Attend les fichiers qui manquent encore (le telechargeur tourne a cote) ; s'arrete quand tout est traite.
Usage : python.exe traiter_local.py <inventaire.json> <dossier_medias> <dossier_textes> [ids,separes,par,virgules]
"""
import json, os, re, sys, time
from pathlib import Path
# Les DLL CUDA 12 du paquet pip nvidia-* (deja installees) : hors du chemin de recherche par defaut.
_NV = Path(os.environ["APPDATA"]) / "Python" / "Python314" / "site-packages" / "nvidia"
for _b in _NV.glob("*/bin"):
    os.add_dll_directory(str(_b))
    os.environ["PATH"] = str(_b) + os.pathsep + os.environ["PATH"]
sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)

TOPICS = {"Core content by MELMOM", "Macro Breaker strat", "PDF"}
MELANIE = 1899133088
inv, medias, textes = (Path(a) for a in sys.argv[1:4])
(textes / "pdf").mkdir(parents=True, exist_ok=True)
(textes / "video").mkdir(parents=True, exist_ok=True)
d = json.loads(inv.read_text(encoding="utf-8"))
sel, vus = [], set()
for x in sorted(d["medias"], key=lambda x: x["date"]):
    if x["topic"] not in TOPICS or x["auteur_id"] != MELANIE:
        continue
    cle = (x["mime"], (x["nom"] or "").strip().lower())
    if x["mime"] == "application/pdf" and cle in vus:
        continue
    vus.add(cle)
    sel.append(x)
# Option : une liste d'ids (contenus d'un autre auteur, Adrien par exemple) remplace la selection ci-dessus.
if len(sys.argv) > 4:
    IDS = {int(i) for i in sys.argv[4].split(',') if i.strip()}
    sel = [x for x in sorted(d["medias"], key=lambda x: x["date"]) if x["id"] in IDS]


def propre(n):
    return re.sub(r"[^\w.\- ]+", "_", n or "sans_nom")[:80]


modele = None


def transcrire(src, dst):
    global modele
    from faster_whisper import WhisperModel
    if modele is None:
        modele = WhisperModel("large-v3-turbo", device="cuda", device_index=0, compute_type="int8_float32")
    t0 = time.time()
    # Audio decode par ffmpeg (la version d'av installee refuse un argument de faster-whisper).
    import subprocess, numpy as np
    pcm = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", str(src), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
    segs, info = modele.transcribe(audio, language="fr", vad_filter=True, beam_size=1)
    lignes = []
    for s in segs:
        m, sec = divmod(int(s.start), 60)
        lignes.append(f"[{m:02d}:{sec:02d}] {s.text.strip()}")
    dst.write_text("\n".join(lignes), encoding="utf-8")
    print(f"   transcrit {info.duration/60:.1f} min en {(time.time()-t0)/60:.1f} min")
    return round(info.duration)


def extraire_pdf(src, dst):
    import pymupdf
    doc = pymupdf.open(str(src))
    dst.write_text("\n\n".join(f"=== page {i+1} ===\n{p.get_text().strip()}" for i, p in enumerate(doc)), encoding="utf-8")
    nb = sum(len(p.get_text().strip()) for p in doc)
    print(f"   {len(doc)} pages, {nb} caracteres")
    return len(doc), nb


manifeste_p = textes / "manifeste.json"
manifeste = {f["id"]: f for f in json.loads(manifeste_p.read_text(encoding="utf-8"))} if manifeste_p.exists() else {}
while True:
    restants = 0
    for x in sel:
        est_pdf = x["mime"] == "application/pdf"
        sortie = textes / ("pdf" if est_pdf else "video") / f"{x['id']}.txt"
        fiche = manifeste.setdefault(x["id"], {k: x[k] for k in ("id", "date", "topic", "nom", "legende", "duree_s", "taille_mo")})
        fiche["texte"] = f"{'pdf' if est_pdf else 'video'}/{x['id']}.txt"
        if sortie.exists() and sortie.stat().st_size > 0 and not sortie.read_text(encoding="utf-8")[:6] == "ECHEC ":
            continue
        brut = medias / f"{x['id']}_{propre(x['nom'])}"
        if not brut.exists() or brut.stat().st_size < x["taille_mo"] * 1e6 * 0.99:
            restants += 1
            continue
        print(x["id"], x["topic"], x["nom"], x["taille_mo"], "Mo")
        try:
            if est_pdf:
                fiche["pages"], fiche["caracteres"] = extraire_pdf(brut, sortie)
            else:
                fiche["duree_s"] = transcrire(brut, sortie)
        except Exception as e:
            print("   ECHEC", e)
            fiche["erreur"] = str(e)
            sortie.write_text(f"ECHEC : {e}", encoding="utf-8")
        manifeste_p.write_text(json.dumps(list(manifeste.values()), ensure_ascii=False, indent=1), encoding="utf-8")
    if not restants:
        break
    time.sleep(30)
manifeste_p.write_text(json.dumps(list(manifeste.values()), ensure_ascii=False, indent=1), encoding="utf-8")
print("FINI")
