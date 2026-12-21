# CANONNE-TOI ! 🍎💥

Jeu Roblox original : on charge le canon avec de la **nourriture** et on tire.
Plus elle va loin, plus la zone rapporte. On garde le principe du genre
« lancer de la nourriture », mais le nom, les modèles, les visuels et les
scripts sont faits maison (rien de copié d'un jeu existant).

## Ouvrir le jeu

1. Ouvrir **`Canonne-toi.rbxlx`** dans Roblox Studio.
2. Appuyer sur **Play**. La carte et le canon sont construits au lancement par le script serveur.
3. Pour la sauvegarde en Studio : *Game Settings → Security → Enable Studio Access to API Services*.
   (Sans ça le jeu marche, mais rien n'est sauvegardé.)

Après une modification des scripts dans `src/`, régénérer la place :

```bash
python3 build_place.py
```

Ou utiliser **Rojo** avec `default.project.json` (`rojo serve`).

## Comment on joue

- **E** (ou le gros bouton, ou X à la manette) : le canon tire la nourriture équipée.
- La caméra suit la nourriture ; la distance s'affiche en direct.
- À l'atterrissage, **3 coffres** : 💰 jackpot (x3), 🪙 normal (x1), 💣 piège (0 pièce, et tu t'envoles !).
  25 s pour choisir, sinon un coffre est pris au hasard.
- **⬆️ Améliorer** : canon niveau 1 → 30, il tire plus fort.
- **🍔 Nourriture** : acheter / équiper une nourriture plus lourde qui rapporte plus.

| Nourriture | Prix | Bonus |
|---|---|---|
| 🍎 Pomme | gratuit | x1 |
| 🍌 Banane | 150 | x1.5 |
| 🍕 Pizza | 1 200 | x2 |
| 🍔 Burger | 6 000 | x3 |
| 🎂 Gâteau | 30 000 | x5 |
| 🍉 Pastèque géante | 150 000 | x8 |

## Zones

| Zone | Distance (studs) | Récompense |
|---|---|---|
| Plage | -100 → 150 | 10 |
| Prairie | 150 → 350 | 25 |
| Désert | 350 → 700 | 60 |
| Neige | 700 → 1200 | 150 |
| Volcan | 1200 → 2000 | 400 |
| Espace | 2000 → 3600 | 1000 |

Gain = récompense de la zone × bonus de la nourriture × coffre.

Portée du canon (angle 45°, gravité 196.2) : niv 1 ≈ 60 studs (Plage),
niv 10 ≈ 570 (Désert), niv 20 ≈ 1 740 (Volcan), niv 30 ≈ 3 550 (Espace).
Coût total des améliorations ≈ 258 000 pièces.

## Fichiers

| Fichier | Où dans Studio | Rôle |
|---|---|---|
| `src/shared/CanonConfig.lua` | ReplicatedStorage › CanonConfig (ModuleScript) | Tout l'équilibrage : zones, nourritures, prix, vitesses |
| `src/server/GameServer.server.lua` | ServerScriptService › GameServer (Script) | Carte, canon, modèles de nourriture, physique du tir, coffres, améliorations, boutique, sauvegarde |
| `src/client/GameClient.client.lua` | StarterPlayerScripts › GameClient (LocalScript) | Interface, touche E, caméra, coffres, messages |

- RemoteEvents dans `ReplicatedStorage/CanonRemotes` : Launch, Launched, Landed,
  ChooseChest, ChestResult, Upgrade, BuyFood, Sync, Notify, Boom.
- leaderstats : « Pièces » et « Record ».
- DataStore `CanonneToi_v1` (clé `joueur_<UserId>`), sauvegarde auto toutes les 2 min.
- **Anti-triche** : la nourriture est simulée par le serveur (`SetNetworkOwner(nil)`),
  la distance est mesurée côté serveur, le client ne fait qu'envoyer des demandes.

## Idées pour la suite

- Nourritures de Noël (bûche, bonhomme en pain d'épices) + boules de neige
- Gamepass « Vision rayon X » qui montre le bon coffre
- Bonus de vol : ailes, fusée, trampoline sur la carte
- Classement global des records (OrderedDataStore)
