#!/usr/bin/env python3
"""LECTURE SEULE. Inventaire des PDF et videos du groupe « Live club » (metadonnees seulement, aucun telechargement).
Usage : python.exe inventaire_live_club.py <sortie.json>
"""
import asyncio, json, sys
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8", errors="replace")
from telethon import TelegramClient
from telethon.tl.functions.messages import GetForumTopicsRequest
from telethon.tl.types import MessageMediaDocument, DocumentAttributeFilename, DocumentAttributeVideo

VAULT = Path(r"D:\6_Societe\Pilotage\Data-Performance\credentials.local")


async def main(sortie):
    c = json.loads((VAULT / "telegram-cockpit.local.json").read_text(encoding="utf-8"))
    cl = TelegramClient(str(VAULT / "telegram-brice"), int(c["mtproto_api_id"]), c["mtproto_api_hash"])
    await cl.connect()
    assert await cl.is_user_authorized()
    cible = None
    async for d in cl.iter_dialogs(limit=200):
        if (d.name or "").strip().lower() == "live club":
            cible = d
            break
    ent = cible.entity
    topics = {}
    try:
        r = await cl(GetForumTopicsRequest(peer=ent, offset_date=None, offset_id=0, offset_topic=0, limit=100))
        for t in r.topics:
            topics[t.id] = getattr(t, "title", "?")
    except Exception as e:
        print("topics:", e)
    out = []
    n = 0
    async for m in cl.iter_messages(ent, limit=None):
        n += 1
        if not isinstance(m.media, MessageMediaDocument) or not m.document:
            continue
        doc = m.document
        mime = doc.mime_type or ""
        if not (mime == "application/pdf" or mime.startswith("video/")):
            continue
        nom, duree = None, None
        for a in doc.attributes:
            if isinstance(a, DocumentAttributeFilename):
                nom = a.file_name
            if isinstance(a, DocumentAttributeVideo):
                duree = a.duration
        top = None
        if m.reply_to:
            top = m.reply_to.reply_to_top_id or (m.reply_to.reply_to_msg_id if getattr(m.reply_to, "forum_topic", False) else None)
        snd = await m.get_sender()
        out.append({
            "id": m.id, "date": m.date.isoformat(), "mime": mime, "nom": nom,
            "taille_mo": round(doc.size / 1e6, 1), "duree_s": duree,
            "topic_id": top, "topic": topics.get(top, "General" if top is None else str(top)),
            "auteur": " ".join(x for x in [getattr(snd, "first_name", None), getattr(snd, "last_name", None)] if x) or getattr(snd, "title", "?"),
            "auteur_id": getattr(snd, "id", None),
            "legende": (m.message or "")[:300],
        })
    Path(sortie).write_text(json.dumps({"messages_lus": n, "topics": topics, "medias": out}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(n, "messages lus,", len(out), "pdf/videos")
    await cl.disconnect()

asyncio.run(main(sys.argv[1]))
