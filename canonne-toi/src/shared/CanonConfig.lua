--[[ CanonConfig (ModuleScript, ReplicatedStorage)
	Toutes les valeurs d'équilibrage du jeu CANONNE-TOI !, partagées
	entre le serveur (GameServer) et le client (GameClient).
]]

local CanonConfig = {}

CanonConfig.CONFIG = {
	BASE_SPEED = 110,        -- vitesse au niveau 1 (studs/s)
	SPEED_PER_LEVEL = 25,    -- + par niveau
	MAX_LEVEL = 30,
	ANGLE = 45,              -- angle du canon (degrés)
	RANDOM = 0.07,           -- ±7 % de vitesse aléatoire
	UPGRADE_BASE = 15,       -- prix niveau 1 -> 2
	UPGRADE_GROWTH = 1.35,   -- prix x1.35 par niveau
	JACKPOT = 3,             -- multiplicateur du coffre jackpot
	CHEST_TIME = 25,         -- secondes pour choisir un coffre
	LAUNCH_COOLDOWN = 1.5,   -- secondes entre deux tirs
	FLIGHT_TIMEOUT = 25,     -- sécurité : vol max (s)
	TRAP_BOUNCE = 140,       -- vitesse verticale du piège 💣
	GRAVITY = 196.2,
	DATASTORE = "CanonneToi_v1",
	AUTOSAVE = 120,          -- sauvegarde auto (s)
}

-- Zones : distance (studs, axe Z depuis le canon) et récompense de base
CanonConfig.ZONES = {
	{ name = "Plage",   from = -100, to = 150,  reward = 10,   color = Color3.fromRGB(240, 222, 160), material = Enum.Material.Sand },
	{ name = "Prairie", from = 150,  to = 350,  reward = 25,   color = Color3.fromRGB(96, 178, 74),   material = Enum.Material.Grass },
	{ name = "Désert",  from = 350,  to = 700,  reward = 60,   color = Color3.fromRGB(226, 170, 98),  material = Enum.Material.Sandstone },
	{ name = "Neige",   from = 700,  to = 1200, reward = 150,  color = Color3.fromRGB(236, 244, 255), material = Enum.Material.Snow },
	{ name = "Volcan",  from = 1200, to = 2000, reward = 400,  color = Color3.fromRGB(70, 44, 40),    material = Enum.Material.Basalt },
	{ name = "Espace",  from = 2000, to = 3600, reward = 1000, color = Color3.fromRGB(44, 30, 84),    material = Enum.Material.Slate },
}

-- Nourritures à lancer (id = clé de sauvegarde, ne pas renommer)
CanonConfig.FOODS = {
	{ id = "apple",      name = "Pomme",           emoji = "🍎", price = 0,      mult = 1 },
	{ id = "banana",     name = "Banane",          emoji = "🍌", price = 150,    mult = 1.5 },
	{ id = "pizza",      name = "Pizza",           emoji = "🍕", price = 1200,   mult = 2 },
	{ id = "burger",     name = "Burger",          emoji = "🍔", price = 6000,   mult = 3 },
	{ id = "cake",       name = "Gâteau",          emoji = "🎂", price = 30000,  mult = 5 },
	{ id = "watermelon", name = "Pastèque géante", emoji = "🍉", price = 150000, mult = 8 },
}

function CanonConfig.getFood(id)
	for _, food in ipairs(CanonConfig.FOODS) do
		if food.id == id then
			return food
		end
	end
	return nil
end

function CanonConfig.getZone(distance)
	local zones = CanonConfig.ZONES
	if distance < zones[1].from then
		return zones[1]
	end
	for _, zone in ipairs(zones) do
		if distance < zone.to then
			return zone
		end
	end
	return zones[#zones]
end

function CanonConfig.speedForLevel(level)
	local c = CanonConfig.CONFIG
	return c.BASE_SPEED + c.SPEED_PER_LEVEL * (level - 1)
end

function CanonConfig.upgradePrice(level)
	local c = CanonConfig.CONFIG
	return math.floor(c.UPGRADE_BASE * c.UPGRADE_GROWTH ^ (level - 1))
end

return CanonConfig
