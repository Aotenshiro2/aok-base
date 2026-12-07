#!/usr/bin/env python3
"""LECTURE SEULE sur Telegram. Telecharge en parallele (4 a la fois) les medias de Melanie retenus
par extraire_melanie.py, dans <dossier_medias>, en .part puis renommes. Ne transcrit rien.
Usage : python.exe dl_parallele.py <inventaire.json> <dossier_medias> <dossier_textes> [ids,separes,par,virgules]
"""
import asyncio, json, re, sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
from telethon import TelegramClient

VAULT = Path(r"D:\6_Societe\Pilotage\Data-Performance\credentials.local")
TOPICS = {"Core content by MELMOM", "Macro Breaker strat", "PDF"}
MELANIE = 1899133088
inv, medias, textes = (Path(a) for a in sys.argv[1:4])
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


async def main():
    c = json.loads((VAULT / "telegram-cockpit.local.json").read_text(encoding="utf-8"))
    cl = TelegramClient(str(VAULT / "telegram-brice"), int(c["mtproto_api_id"]), c["mtproto_api_hash"])
    await cl.connect()
    ent = None
    async for dl in cl.iter_dialogs(limit=200):
        if (dl.name or "").strip().lower() == "live club":
            ent = dl.entity
            break
    sem = asyncio.Semaphore(4)

    async def un(x):
        sortie = textes / ("pdf" if x["mime"] == "application/pdf" else "video") / f"{x['id']}.txt"
        brut = medias / f"{x['id']}_{propre(x['nom'])}"
        if (sortie.exists() and sortie.stat().st_size > 0) or (brut.exists() and brut.stat().st_size >= x["taille_mo"] * 1e6 * 0.99):
            return
        async with sem:
            part = brut.with_name(brut.name + ".part")
            msg = await cl.get_messages(ent, ids=x["id"])
            await cl.download_media(msg, file=str(part))
            part.replace(brut)
            print("telecharge", x["id"], x["taille_mo"], "Mo")

    # Les petits d'abord : la transcription peut commencer tot.
    await asyncio.gather(*(un(x) for x in sorted(sel, key=lambda x: x["taille_mo"])))
    print("FINI")
    await cl.disconnect()

asyncio.run(main())
