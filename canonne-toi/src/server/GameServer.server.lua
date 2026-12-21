--[[ GameServer (Script, ServerScriptService)
	CANONNE-TOI ! — le canon lance de la nourriture.
	Le serveur fait tout ce qui compte : carte, canon, physique de la
	nourriture (le client ne peut pas tricher sur la distance), coffres,
	pièces, améliorations, boutique et sauvegarde.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local DataStoreService = game:GetService("DataStoreService")
local RunService = game:GetService("RunService")
local PhysicsService = game:GetService("PhysicsService")
local Debris = game:GetService("Debris")

local CanonConfig = require(ReplicatedStorage:WaitForChild("CanonConfig"))
local CONFIG = CanonConfig.CONFIG
local ZONES = CanonConfig.ZONES
local FOODS = CanonConfig.FOODS

workspace.Gravity = CONFIG.GRAVITY

---------------------------------------------------------------------------
-- RemoteEvents
---------------------------------------------------------------------------
local remotesFolder = Instance.new("Folder")
remotesFolder.Name = "CanonRemotes"

local Remotes = {}
for _, name in ipairs({
	"Launch",      -- client -> serveur : tirer
	"Launched",    -- serveur -> client : la nourriture (BasePart) à suivre
	"Landed",      -- serveur -> client : distance, zone, gain potentiel
	"ChooseChest", -- client -> serveur : numéro du coffre (1-3)
	"ChestResult", -- serveur -> client : résultat des 3 coffres
	"Upgrade",     -- client -> serveur : améliorer le canon
	"BuyFood",     -- client -> serveur : acheter / équiper une nourriture
	"Sync",        -- serveur -> client : état du joueur
	"Notify",      -- serveur -> client : message
	"Boom",        -- serveur -> client : piège déclenché
}) do
	local ev = Instance.new("RemoteEvent")
	ev.Name = name
	ev.Parent = remotesFolder
	Remotes[name] = ev
end
remotesFolder.Parent = ReplicatedStorage

---------------------------------------------------------------------------
-- Groupes de collision : la nourriture ne cogne ni le canon, ni les
-- joueurs, ni les autres nourritures.
---------------------------------------------------------------------------
for _, group in ipairs({ "Food", "Cannon", "Characters" }) do
	PhysicsService:RegisterCollisionGroup(group)
end
PhysicsService:CollisionGroupSetCollidable("Food", "Food", false)
PhysicsService:CollisionGroupSetCollidable("Food", "Cannon", false)
PhysicsService:CollisionGroupSetCollidable("Food", "Characters", false)

---------------------------------------------------------------------------
-- Construction de la carte
---------------------------------------------------------------------------
local mapFolder = Instance.new("Folder")
mapFolder.Name = "Map"
mapFolder.Parent = workspace

local groundFolder = Instance.new("Folder")
groundFolder.Name = "Ground"
groundFolder.Parent = mapFolder

local flightFolder = Instance.new("Folder")
flightFolder.Name = "FoodInFlight"
flightFolder.Parent = workspace

local MAP_WIDTH = 320
local GROUND_TOP = 0
local rng = Random.new()

local function makePart(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in pairs(props) do
		if k ~= "Parent" then
			p[k] = v
		end
	end
	p.Parent = props.Parent
	return p
end

local function makeSign(text, position, color)
	local post = makePart({
		Name = "Panneau",
		Size = Vector3.new(1, 14, 1),
		Position = position + Vector3.new(0, 7, 0),
		Color = Color3.fromRGB(110, 75, 45),
		Material = Enum.Material.Wood,
		Parent = mapFolder,
	})
	local board = makePart({
		Name = "Planche",
		Size = Vector3.new(16, 6, 1),
		Position = position + Vector3.new(0, 15, 0),
		Color = color,
		Material = Enum.Material.SmoothPlastic,
		Parent = mapFolder,
	})
	for _, face in ipairs({ Enum.NormalId.Front, Enum.NormalId.Back }) do
		local gui = Instance.new("SurfaceGui")
		gui.Face = face
		gui.PixelsPerStud = 40
		gui.Parent = board
		local label = Instance.new("TextLabel")
		label.Size = UDim2.fromScale(1, 1)
		label.BackgroundTransparency = 1
		label.Text = text
		label.TextScaled = true
		label.Font = Enum.Font.FredokaOne
		label.TextColor3 = Color3.new(1, 1, 1)
		label.TextStrokeTransparency = 0
		label.Parent = gui
	end
	return post, board
end

-- Décor de chaque zone (formes simples, faites maison)
local DECOR = {
	Plage = function(pos)
		local trunk = makePart({ Size = Vector3.new(2, 16, 2), Position = pos + Vector3.new(0, 8, 0), Color = Color3.fromRGB(140, 100, 60), Material = Enum.Material.Wood, Parent = mapFolder })
		for i = 0, 3 do
			local leaf = makePart({ Size = Vector3.new(10, 0.6, 3), Color = Color3.fromRGB(60, 160, 60), Material = Enum.Material.Grass, Parent = mapFolder })
			leaf.CFrame = CFrame.new(trunk.Position + Vector3.new(0, 8, 0)) * CFrame.Angles(0, math.rad(45 * i), math.rad(-15)) * CFrame.new(4, 0, 0)
		end
	end,
	Prairie = function(pos)
		makePart({ Shape = Enum.PartType.Ball, Size = Vector3.new(9, 9, 9), Position = pos + Vector3.new(0, 11, 0), Color = Color3.fromRGB(70, 150, 60), Material = Enum.Material.Grass, Parent = mapFolder })
		makePart({ Size = Vector3.new(2, 8, 2), Position = pos + Vector3.new(0, 4, 0), Color = Color3.fromRGB(120, 85, 50), Material = Enum.Material.Wood, Parent = mapFolder })
	end,
	["Désert"] = function(pos)
		local green = Color3.fromRGB(80, 140, 70)
		makePart({ Size = Vector3.new(3, 12, 3), Position = pos + Vector3.new(0, 6, 0), Color = green, Material = Enum.Material.Grass, Parent = mapFolder })
		makePart({ Size = Vector3.new(4, 2, 2), Position = pos + Vector3.new(2.5, 6, 0), Color = green, Material = Enum.Material.Grass, Parent = mapFolder })
		makePart({ Size = Vector3.new(2, 5, 2), Position = pos + Vector3.new(4, 8.5, 0), Color = green, Material = Enum.Material.Grass, Parent = mapFolder })
	end,
	Neige = function(pos)
		makePart({ Shape = Enum.PartType.Ball, Size = Vector3.new(7, 7, 7), Position = pos + Vector3.new(0, 3.5, 0), Color = Color3.new(1, 1, 1), Material = Enum.Material.Snow, Parent = mapFolder })
		makePart({ Shape = Enum.PartType.Ball, Size = Vector3.new(5, 5, 5), Position = pos + Vector3.new(0, 8.5, 0), Color = Color3.new(1, 1, 1), Material = Enum.Material.Snow, Parent = mapFolder })
		makePart({ Size = Vector3.new(0.6, 0.6, 2), Position = pos + Vector3.new(0, 9, -2.8), Color = Color3.fromRGB(255, 140, 30), Parent = mapFolder })
	end,
	Volcan = function(pos)
		makePart({ Size = Vector3.new(14, 0.4, 14), Position = pos + Vector3.new(0, 0.2, 0), Color = Color3.fromRGB(255, 90, 20), Material = Enum.Material.Neon, Parent = mapFolder })
		makePart({ Size = Vector3.new(6, 6, 6), Position = pos + Vector3.new(10, 3, 0), Orientation = Vector3.new(20, 35, 10), Color = Color3.fromRGB(50, 40, 40), Material = Enum.Material.Basalt, Parent = mapFolder })
	end,
	Espace = function(pos)
		local star = makePart({ Shape = Enum.PartType.Ball, Size = Vector3.new(3, 3, 3), Position = pos + Vector3.new(0, rng:NextNumber(20, 60), 0), Color = Color3.fromRGB(255, 240, 150), Material = Enum.Material.Neon, CanCollide = false, Parent = mapFolder })
		star.CastShadow = false
	end,
}

for _, zone in ipairs(ZONES) do
	local length = zone.to - zone.from
	local ground = makePart({
		Name = zone.name,
		Size = Vector3.new(MAP_WIDTH, 4, length),
		Position = Vector3.new(0, GROUND_TOP - 2, zone.from + length / 2),
		Color = zone.color,
		Material = zone.material,
		Parent = groundFolder,
	})
	ground:SetAttribute("Reward", zone.reward)

	makeSign(string.format("%s  •  %d 🪙", zone.name, zone.reward), Vector3.new(-24, GROUND_TOP, math.max(zone.from, 20) + 4), zone.color:Lerp(Color3.new(0, 0, 0), 0.35))

	local decor = DECOR[zone.name]
	if decor then
		local count = math.floor(length / 40)
		for _ = 1, count do
			local x = rng:NextNumber(30, MAP_WIDTH / 2 - 10) * (rng:NextNumber() < 0.5 and -1 or 1)
			local z = rng:NextNumber(zone.from + 10, zone.to - 10)
			if not (zone.name == "Plage" and z < 30 and z > -40 and math.abs(x) < 40) then
				decor(Vector3.new(x, GROUND_TOP, z))
			end
		end
	end
end

-- Mur de fin de carte
local lastZone = ZONES[#ZONES]
makePart({
	Name = "FinDuMonde",
	Size = Vector3.new(MAP_WIDTH, 120, 6),
	Position = Vector3.new(0, 60, lastZone.to + 3),
	Color = Color3.fromRGB(120, 90, 220),
	Material = Enum.Material.ForceField,
	Parent = mapFolder,
})

-- Point d'apparition, derrière et à côté du canon
local spawn = Instance.new("SpawnLocation")
spawn.Anchored = true
spawn.Size = Vector3.new(12, 1, 12)
spawn.Position = Vector3.new(18, GROUND_TOP + 0.5, -25)
spawn.Color = Color3.fromRGB(255, 200, 60)
spawn.Material = Enum.Material.SmoothPlastic
spawn.Duration = 0
spawn.Parent = mapFolder

---------------------------------------------------------------------------
-- Le canon
---------------------------------------------------------------------------
local cannon = Instance.new("Model")
cannon.Name = "Canon"
cannon.Parent = mapFolder

local ANGLE = math.rad(CONFIG.ANGLE)
local BARREL_DIR = Vector3.new(0, math.sin(ANGLE), math.cos(ANGLE))
local PIVOT = Vector3.new(0, GROUND_TOP + 7, 0)
local BARREL_LENGTH = 16
local MUZZLE = PIVOT + BARREL_DIR * (BARREL_LENGTH / 2 + 1)

local function cannonPart(props)
	props.Parent = cannon
	local p = makePart(props)
	p.CollisionGroup = "Cannon"
	return p
end

cannonPart({ Name = "Socle", Size = Vector3.new(14, 3, 14), Position = Vector3.new(0, GROUND_TOP + 1.5, 0), Color = Color3.fromRGB(90, 60, 40), Material = Enum.Material.WoodPlanks })
for _, side in ipairs({ -1, 1 }) do
	local wheel = cannonPart({ Name = "Roue", Shape = Enum.PartType.Cylinder, Size = Vector3.new(1.5, 9, 9), Color = Color3.fromRGB(60, 40, 25), Material = Enum.Material.Wood })
	wheel.CFrame = CFrame.new(side * 5.5, GROUND_TOP + 6.5, -1)
	cannonPart({ Name = "Support", Size = Vector3.new(1, 5, 4), Position = Vector3.new(side * 3, GROUND_TOP + 5, 0), Color = Color3.fromRGB(70, 70, 80), Material = Enum.Material.Metal })
end
local barrelCF = CFrame.lookAt(PIVOT, PIVOT + BARREL_DIR) * CFrame.Angles(0, math.pi / 2, 0)
local barrel = cannonPart({ Name = "Fut", Shape = Enum.PartType.Cylinder, Size = Vector3.new(BARREL_LENGTH, 5, 5), Color = Color3.fromRGB(230, 70, 60), Material = Enum.Material.SmoothPlastic })
barrel.CFrame = barrelCF
for i, offset in ipairs({ -BARREL_LENGTH / 2 + 1, 0, BARREL_LENGTH / 2 - 0.5 }) do
	local ring = cannonPart({ Name = "Cercle" .. i, Shape = Enum.PartType.Cylinder, Size = Vector3.new(1, 5.6, 5.6), Color = Color3.fromRGB(255, 205, 60), Material = Enum.Material.Metal })
	ring.CFrame = barrelCF * CFrame.new(offset, 0, 0)
end
cannon.PrimaryPart = barrel
makeSign("CANONNE-TOI !", Vector3.new(14, GROUND_TOP, 8), Color3.fromRGB(230, 70, 60))

---------------------------------------------------------------------------
-- Modèles de nourriture (formes simples faites maison)
---------------------------------------------------------------------------
local function rgb(r, g, b)
	return Color3.fromRGB(r, g, b)
end

-- Chaque nourriture : une pièce principale (physique) + des détails soudés.
-- Les cylindres Roblox ont leur axe sur X local.
local FOOD_SHAPES = {
	apple = {
		main = { shape = Enum.PartType.Ball, size = Vector3.new(3, 3, 3), color = rgb(215, 35, 40) },
		details = {
			{ size = Vector3.new(0.3, 1, 0.3), color = rgb(100, 65, 35), offset = CFrame.new(0, 1.7, 0) },
			{ size = Vector3.new(1, 0.2, 0.6), color = rgb(70, 170, 60), offset = CFrame.new(0.5, 1.9, 0) * CFrame.Angles(0, 0, math.rad(25)) },
		},
	},
	banana = {
		main = { shape = Enum.PartType.Cylinder, size = Vector3.new(4, 1.4, 1.4), color = rgb(250, 220, 70) },
		details = {
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(1.8, 1.2, 1.2), color = rgb(250, 220, 70), offset = CFrame.new(2.4, 0.5, 0) * CFrame.Angles(0, 0, math.rad(30)) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(1.8, 1.2, 1.2), color = rgb(250, 220, 70), offset = CFrame.new(-2.4, 0.5, 0) * CFrame.Angles(0, 0, math.rad(-30)) },
			{ size = Vector3.new(0.5, 0.5, 0.5), color = rgb(90, 60, 30), offset = CFrame.new(3.3, 1.1, 0) },
		},
	},
	pizza = {
		main = { shape = Enum.PartType.Cylinder, size = Vector3.new(0.6, 6, 6), color = rgb(225, 165, 80) },
		details = {
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.65, 5.2, 5.2), color = rgb(250, 210, 90), offset = CFrame.new() },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.75, 1.1, 1.1), color = rgb(190, 40, 35), offset = CFrame.new(0, 1.4, 1.2) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.75, 1.1, 1.1), color = rgb(190, 40, 35), offset = CFrame.new(0, -1.3, 1.1) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.75, 1.1, 1.1), color = rgb(190, 40, 35), offset = CFrame.new(0, 0.2, -1.6) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.75, 1.1, 1.1), color = rgb(190, 40, 35), offset = CFrame.new(0, 1.6, -0.8) },
		},
	},
	burger = {
		main = { shape = Enum.PartType.Cylinder, size = Vector3.new(0.9, 4.4, 4.4), color = rgb(205, 140, 70) },
		details = {
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.8, 4.6, 4.6), color = rgb(95, 55, 35), offset = CFrame.new(0.8, 0, 0) },
			{ size = Vector3.new(0.2, 4.4, 4.4), color = rgb(255, 200, 40), offset = CFrame.new(1.3, 0, 0) * CFrame.Angles(math.rad(45), 0, 0) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.3, 4.9, 4.9), color = rgb(110, 200, 70), offset = CFrame.new(1.5, 0, 0) },
			{ shape = Enum.PartType.Ball, size = Vector3.new(2.4, 4.4, 4.4), color = rgb(215, 150, 75), offset = CFrame.new(2.1, 0, 0) },
		},
	},
	cake = {
		main = { shape = Enum.PartType.Cylinder, size = Vector3.new(3, 5.5, 5.5), color = rgb(245, 160, 190) },
		details = {
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.6, 5.8, 5.8), color = rgb(255, 250, 245), offset = CFrame.new(1.6, 0, 0) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(0.4, 5.8, 5.8), color = rgb(120, 70, 50), offset = CFrame.new(0, 0, 0) },
			{ shape = Enum.PartType.Ball, size = Vector3.new(1.2, 1.2, 1.2), color = rgb(220, 20, 40), offset = CFrame.new(2.4, 0, 0) },
			{ size = Vector3.new(1.6, 0.3, 0.3), color = rgb(120, 180, 255), offset = CFrame.new(2.6, 1.2, 0.6) },
		},
	},
	watermelon = {
		main = { shape = Enum.PartType.Ball, size = Vector3.new(7, 7, 7), color = rgb(40, 120, 50) },
		details = {
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(7.1, 7.1, 1), color = rgb(25, 80, 35), offset = CFrame.new() },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(7.1, 7.1, 1), color = rgb(25, 80, 35), offset = CFrame.Angles(0, math.rad(60), 0) },
			{ shape = Enum.PartType.Cylinder, size = Vector3.new(7.1, 7.1, 1), color = rgb(25, 80, 35), offset = CFrame.Angles(0, math.rad(120), 0) },
			{ size = Vector3.new(0.5, 1.2, 0.5), color = rgb(100, 70, 40), offset = CFrame.new(0, 3.9, 0) },
		},
	},
}

local function buildFood(foodId, cframe)
	local shape = FOOD_SHAPES[foodId] or FOOD_SHAPES.apple
	local model = Instance.new("Model")
	model.Name = foodId

	local main = Instance.new("Part")
	main.Name = "Corps"
	main.Shape = shape.main.shape or Enum.PartType.Block
	main.Size = shape.main.size
	main.Color = shape.main.color
	main.Material = Enum.Material.SmoothPlastic
	main.CFrame = cframe
	main.CollisionGroup = "Food"
	main.CustomPhysicalProperties = PhysicalProperties.new(1, 0.6, 0.3, 1, 1)
	main.Parent = model
	model.PrimaryPart = main

	for _, d in ipairs(shape.details) do
		local p = Instance.new("Part")
		p.Name = "Detail"
		p.Shape = d.shape or Enum.PartType.Block
		p.Size = d.size
		p.Color = d.color
		p.Material = Enum.Material.SmoothPlastic
		p.CanCollide = false
		p.CanTouch = false
		p.CanQuery = false
		p.Massless = true
		p.CollisionGroup = "Food"
		p.CFrame = cframe * d.offset
		p.Parent = model
		local weld = Instance.new("WeldConstraint")
		weld.Part0 = main
		weld.Part1 = p
		weld.Parent = p
	end

	-- Traînée colorée pendant le vol
	local a0 = Instance.new("Attachment")
	a0.Position = Vector3.new(0, 0.6, 0)
	a0.Parent = main
	local a1 = Instance.new("Attachment")
	a1.Position = Vector3.new(0, -0.6, 0)
	a1.Parent = main
	local trail = Instance.new("Trail")
	trail.Attachment0 = a0
	trail.Attachment1 = a1
	trail.Lifetime = 0.6
	trail.Color = ColorSequence.new(shape.main.color, Color3.new(1, 1, 1))
	trail.Transparency = NumberSequence.new(0.2, 1)
	trail.Parent = main

	return model, main
end

---------------------------------------------------------------------------
-- Données des joueurs
---------------------------------------------------------------------------
local store = DataStoreService:GetDataStore(CONFIG.DATASTORE)
local state = {} -- [player] = { data, busy, lastLaunch, chest, canSave, stats }

local function defaultData()
	return { coins = 0, level = 1, record = 0, owned = { apple = true }, equipped = "apple" }
end

local function sanitize(data)
	local d = defaultData()
	if type(data) ~= "table" then
		return d
	end
	d.coins = math.max(0, math.floor(tonumber(data.coins) or 0))
	d.level = math.clamp(math.floor(tonumber(data.level) or 1), 1, CONFIG.MAX_LEVEL)
	d.record = math.max(0, math.floor(tonumber(data.record) or 0))
	if type(data.owned) == "table" then
		for _, food in ipairs(FOODS) do
			if data.owned[food.id] then
				d.owned[food.id] = true
			end
		end
	end
	if type(data.equipped) == "string" and d.owned[data.equipped] then
		d.equipped = data.equipped
	end
	return d
end

local function sync(player)
	local st = state[player]
	if not st then
		return
	end
	local d = st.data
	st.stats.coins.Value = d.coins
	st.stats.record.Value = d.record
	Remotes.Sync:FireClient(player, {
		coins = d.coins,
		level = d.level,
		record = d.record,
		owned = d.owned,
		equipped = d.equipped,
		maxLevel = CONFIG.MAX_LEVEL,
		speed = CanonConfig.speedForLevel(d.level),
		upgradePrice = d.level < CONFIG.MAX_LEVEL and CanonConfig.upgradePrice(d.level) or nil,
	})
end

local function notify(player, text, kind)
	Remotes.Notify:FireClient(player, text, kind or "info")
end

local function save(player)
	local st = state[player]
	if not st or not st.canSave then
		return
	end
	local ok, err = pcall(function()
		store:SetAsync("joueur_" .. player.UserId, st.data)
	end)
	if not ok then
		warn("[CANONNE-TOI] Sauvegarde ratée pour", player.Name, err)
	end
end

local function setupCharacter(character)
	local function apply(part)
		if part:IsA("BasePart") then
			part.CollisionGroup = "Characters"
		end
	end
	for _, d in ipairs(character:GetDescendants()) do
		apply(d)
	end
	character.DescendantAdded:Connect(apply)
end

Players.PlayerAdded:Connect(function(player)
	local leaderstats = Instance.new("Folder")
	leaderstats.Name = "leaderstats"
	local coins = Instance.new("IntValue")
	coins.Name = "Pièces"
	coins.Parent = leaderstats
	local record = Instance.new("IntValue")
	record.Name = "Record"
	record.Parent = leaderstats
	leaderstats.Parent = player

	local loaded, canSave = nil, true
	local ok, err = pcall(function()
		loaded = store:GetAsync("joueur_" .. player.UserId)
	end)
	if not ok then
		-- En Studio sans « Enable Studio Access to API Services », pas de DataStore.
		warn("[CANONNE-TOI] DataStore indisponible, partie non sauvegardée :", err)
		canSave = false
	end

	state[player] = {
		data = sanitize(loaded),
		busy = false,
		lastLaunch = 0,
		chest = nil,
		canSave = canSave,
		stats = { coins = coins, record = record },
	}

	if player.Character then
		setupCharacter(player.Character)
	end
	player.CharacterAdded:Connect(setupCharacter)

	sync(player)
	if not canSave then
		notify(player, "Sauvegarde désactivée (DataStore indisponible)", "warn")
	end
end)

Players.PlayerRemoving:Connect(function(player)
	save(player)
	state[player] = nil
end)

game:BindToClose(function()
	for player in pairs(state) do
		task.spawn(save, player)
	end
	task.wait(RunService:IsStudio() and 1 or 3)
end)

task.spawn(function()
	while true do
		task.wait(CONFIG.AUTOSAVE)
		for player in pairs(state) do
			task.spawn(save, player)
		end
	end
end)

---------------------------------------------------------------------------
-- Effets
---------------------------------------------------------------------------
local function puff(position, color, size)
	local p = makePart({
		Name = "Pouf",
		Shape = Enum.PartType.Ball,
		Size = Vector3.new(size, size, size),
		Position = position,
		Color = color,
		Material = Enum.Material.Neon,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
		Transparency = 0.2,
		Parent = workspace,
	})
	task.spawn(function()
		for i = 1, 10 do
			p.Size = Vector3.new(size, size, size) * (1 + i * 0.25)
			p.Transparency = 0.2 + i * 0.08
			task.wait(0.03)
		end
		p:Destroy()
	end)
end

local function floatingText(part, text)
	local gui = Instance.new("BillboardGui")
	gui.Size = UDim2.fromOffset(220, 60)
	gui.StudsOffset = Vector3.new(0, 6, 0)
	gui.AlwaysOnTop = true
	gui.Parent = part
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextScaled = true
	label.Font = Enum.Font.FredokaOne
	label.TextColor3 = Color3.new(1, 1, 1)
	label.TextStrokeTransparency = 0
	label.Parent = gui
end

---------------------------------------------------------------------------
-- Coffres
---------------------------------------------------------------------------
local function shuffle(list)
	for i = #list, 2, -1 do
		local j = rng:NextInteger(1, i)
		list[i], list[j] = list[j], list[i]
	end
	return list
end

local function resolveChest(player, index)
	local st = state[player]
	if not st or not st.chest then
		return
	end
	local chest = st.chest
	st.chest = nil

	local outcome = chest.outcomes[index]
	local gained = 0
	if outcome == "jackpot" then
		gained = chest.reward * CONFIG.JACKPOT
	elseif outcome == "normal" then
		gained = chest.reward
	end
	st.data.coins += gained

	Remotes.ChestResult:FireClient(player, { index = index, outcomes = chest.outcomes, gained = gained })

	if outcome == "trap" then
		Remotes.Boom:FireClient(player)
		local character = player.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		if root then
			puff(root.Position, Color3.fromRGB(255, 120, 30), 6)
			root.AssemblyLinearVelocity = Vector3.new(rng:NextNumber(-30, 30), CONFIG.TRAP_BOUNCE, rng:NextNumber(-30, 30))
		end
		notify(player, "💣 BOUM ! Le coffre était piégé… 0 pièce", "bad")
	elseif outcome == "jackpot" then
		notify(player, string.format("💰 JACKPOT ! +%d pièces", gained), "good")
	else
		notify(player, string.format("🪙 +%d pièces", gained), "good")
	end

	sync(player)
	task.delay(1.5, function()
		if state[player] then
			state[player].busy = false
		end
	end)
end

Remotes.ChooseChest.OnServerEvent:Connect(function(player, index)
	if typeof(index) ~= "number" or index ~= index then
		return
	end
	index = math.floor(index)
	if index < 1 or index > 3 then
		return
	end
	resolveChest(player, index)
end)

---------------------------------------------------------------------------
-- Tir et atterrissage
---------------------------------------------------------------------------
local function land(player, model, main, foodId)
	local st = state[player]
	main.Anchored = true
	main.AssemblyLinearVelocity = Vector3.zero
	local pos = main.Position
	if pos.Y < GROUND_TOP then
		model:PivotTo(model:GetPivot() + Vector3.new(0, GROUND_TOP + main.Size.Y / 2 - pos.Y, 0))
		pos = main.Position
	end
	Debris:AddItem(model, 12)

	local distance = math.floor(pos.Z)
	local zone = CanonConfig.getZone(distance)
	local food = CanonConfig.getFood(foodId) or FOODS[1]
	local reward = math.floor(zone.reward * food.mult)

	puff(pos, zone.color:Lerp(Color3.new(1, 1, 1), 0.4), 4)
	floatingText(main, string.format("%s  %d studs", player.DisplayName, distance))

	if not st then
		return
	end

	local newRecord = distance > st.data.record
	if newRecord then
		st.data.record = distance
	end

	local token = {}
	st.chest = {
		token = token,
		reward = reward,
		outcomes = shuffle({ "jackpot", "normal", "trap" }),
	}
	sync(player)
	Remotes.Landed:FireClient(player, {
		distance = distance,
		zone = zone.name,
		reward = reward,
		jackpot = reward * CONFIG.JACKPOT,
		newRecord = newRecord,
		chestTime = CONFIG.CHEST_TIME,
	})

	task.delay(CONFIG.CHEST_TIME, function()
		local s = state[player]
		if s and s.chest and s.chest.token == token then
			notify(player, "⏰ Temps écoulé : un coffre est choisi au hasard", "warn")
			resolveChest(player, rng:NextInteger(1, 3))
		end
	end)
end

Remotes.Launch.OnServerEvent:Connect(function(player)
	local st = state[player]
	if not st or st.busy or st.chest then
		return
	end
	if os.clock() - st.lastLaunch < CONFIG.LAUNCH_COOLDOWN then
		return
	end
	st.busy = true
	st.lastLaunch = os.clock()

	local foodId = st.data.equipped
	local speed = CanonConfig.speedForLevel(st.data.level) * (1 + rng:NextNumber(-CONFIG.RANDOM, CONFIG.RANDOM))
	local startCF = CFrame.lookAt(MUZZLE, MUZZLE + BARREL_DIR)
	local model, main = buildFood(foodId, startCF)
	model.Parent = flightFolder
	main:SetNetworkOwner(nil) -- le serveur garde la physique : pas de triche
	main.AssemblyLinearVelocity = BARREL_DIR * speed
	main.AssemblyAngularVelocity = Vector3.new(rng:NextNumber(-8, 8), rng:NextNumber(-8, 8), rng:NextNumber(-8, 8))

	puff(MUZZLE, Color3.fromRGB(255, 230, 150), 5)
	Remotes.Launched:FireClient(player, main)

	local startTime = os.clock()
	local landed = false
	local conn
	conn = RunService.Heartbeat:Connect(function()
		if landed then
			return
		end
		local elapsed = os.clock() - startTime
		if not main.Parent then
			landed = true
			conn:Disconnect()
			if state[player] then
				state[player].busy = false
			end
			return
		end
		local pos = main.Position
		local vel = main.AssemblyLinearVelocity
		local nearGround = pos.Y <= GROUND_TOP + main.Size.Y / 2 + 1.5
		if (elapsed > 0.3 and nearGround and vel.Y <= 1)
			or (elapsed > 1 and vel.Magnitude < 2) -- coincée sur un décor
			or pos.Y < GROUND_TOP - 10
			or elapsed > CONFIG.FLIGHT_TIMEOUT then
			landed = true
			conn:Disconnect()
			land(player, model, main, foodId)
		end
	end)
end)

---------------------------------------------------------------------------
-- Améliorations et boutique
---------------------------------------------------------------------------
Remotes.Upgrade.OnServerEvent:Connect(function(player)
	local st = state[player]
	if not st then
		return
	end
	local d = st.data
	if d.level >= CONFIG.MAX_LEVEL then
		notify(player, "Canon déjà au niveau maximum !", "warn")
		return
	end
	local price = CanonConfig.upgradePrice(d.level)
	if d.coins < price then
		notify(player, string.format("Il te manque %d pièces", price - d.coins), "bad")
		return
	end
	d.coins -= price
	d.level += 1
	notify(player, string.format("⬆️ Canon niveau %d ! (%d studs/s)", d.level, CanonConfig.speedForLevel(d.level)), "good")
	sync(player)
end)

Remotes.BuyFood.OnServerEvent:Connect(function(player, foodId)
	local st = state[player]
	if not st or typeof(foodId) ~= "string" then
		return
	end
	local food = CanonConfig.getFood(foodId)
	if not food then
		return
	end
	local d = st.data
	if not d.owned[food.id] then
		if d.coins < food.price then
			notify(player, string.format("Il te manque %d pièces", food.price - d.coins), "bad")
			return
		end
		d.coins -= food.price
		d.owned[food.id] = true
		notify(player, string.format("%s %s débloqué(e) ! (x%s)", food.emoji, food.name, tostring(food.mult)), "good")
	end
	d.equipped = food.id
	sync(player)
end)

print("[CANONNE-TOI] Serveur prêt !")
