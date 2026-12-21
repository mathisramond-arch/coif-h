#!/usr/bin/env python3
"""Génère Canonne-toi.rbxlx (place Roblox Studio) à partir des scripts de src/.
Usage : python3 build_place.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"

# (service, [classe du dossier enfant ou None], classe du script, nom, fichier)
SCRIPTS = [
    ("ReplicatedStorage", None, "ModuleScript", "CanonConfig", SRC / "shared" / "CanonConfig.lua"),
    ("ServerScriptService", None, "Script", "GameServer", SRC / "server" / "GameServer.server.lua"),
    ("StarterPlayer", "StarterPlayerScripts", "LocalScript", "GameClient", SRC / "client" / "GameClient.client.lua"),
]

ref = 0
def next_ref():
    global ref
    ref += 1
    return f"RBX{ref:08X}"

def script_item(cls, name, path):
    source = path.read_text(encoding="utf-8")
    if "]]>" in source:
        raise SystemExit(f"{path} contient ']]>' : incompatible avec CDATA")
    return (
        f'<Item class="{cls}" referent="{next_ref()}"><Properties>'
        f'<string name="Name">{name}</string>'
        f'<ProtectedString name="Source"><![CDATA[{source}]]></ProtectedString>'
        f'</Properties></Item>'
    )

def container(cls, children):
    return (
        f'<Item class="{cls}" referent="{next_ref()}"><Properties>'
        f'<string name="Name">{cls}</string></Properties>{"".join(children)}</Item>'
    )

services = {}
for service, sub, cls, name, path in SCRIPTS:
    item = script_item(cls, name, path)
    services.setdefault(service, {}).setdefault(sub, []).append(item)

parts = [
    '<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" '
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
    'xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">',
    container("Workspace", []),
]
for service, subs in services.items():
    children = list(subs.get(None, []))
    for sub, items in subs.items():
        if sub is not None:
            children.append(container(sub, items))
    parts.append(container(service, children))
parts.append("</roblox>")

out = ROOT / "Canonne-toi.rbxlx"
out.write_text("\n".join(parts), encoding="utf-8")
print(f"OK : {out}")
