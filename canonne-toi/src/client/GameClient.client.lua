--[[ GameClient (LocalScript, StarterPlayerScripts)
	CANONNE-TOI ! — interface du joueur : bouton de tir (E ou bouton à
	l'écran), caméra qui suit la nourriture, choix des coffres, bouton
	d'amélioration, boutique de nourriture et messages.
	Le client ne décide de rien : il envoie des demandes au serveur.
]]

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local player = Players.LocalPlayer
local camera = workspace.CurrentCamera
local CanonConfig = require(ReplicatedStorage:WaitForChild("CanonConfig"))
local remotesFolder = ReplicatedStorage:WaitForChild("CanonRemotes")
local Remotes = {}
for _, name in ipairs({ "Launch", "Launched", "Landed", "ChooseChest", "ChestResult", "Upgrade", "BuyFood", "Sync", "Notify", "Boom" }) do
	Remotes[name] = remotesFolder:WaitForChild(name)
end

local data = nil          -- dernier état reçu du serveur
local flying = false
local chestOpen = false
local flightPart = nil

---------------------------------------------------------------------------
-- Petits outils d'interface
---------------------------------------------------------------------------
local FONT = Enum.Font.FredokaOne
local COLORS = {
	good = Color3.fromRGB(80, 200, 100),
	bad = Color3.fromRGB(230, 70, 60),
	warn = Color3.fromRGB(255, 180, 40),
	info = Color3.fromRGB(70, 150, 255),
	panel = Color3.fromRGB(30, 30, 45),
}

local function corner(parent, radius)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius or 12)
	c.Parent = parent
end

local function stroke(parent, thickness)
	local s = Instance.new("UIStroke")
	s.Thickness = thickness or 3
	s.Color = Color3.new(0, 0, 0)
	s.Transparency = 0.3
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Parent = parent
end

local function label(parent, props)
	local l = Instance.new("TextLabel")
	l.BackgroundTransparency = 1
	l.Font = FONT
	l.TextColor3 = Color3.new(1, 1, 1)
	l.TextStrokeTransparency = 0.4
	l.TextScaled = true
	for k, v in pairs(props) do
		l[k] = v
	end
	l.Parent = parent
	return l
end

local function button(parent, props)
	local b = Instance.new("TextButton")
	b.Font = FONT
	b.TextColor3 = Color3.new(1, 1, 1)
	b.TextStrokeTransparency = 0.4
	b.TextScaled = true
	b.AutoButtonColor = true
	for k, v in pairs(props) do
		b[k] = v
	end
	corner(b, 14)
	stroke(b, 3)
	local pad = Instance.new("UIPadding")
	pad.PaddingTop = UDim.new(0, 6)
	pad.PaddingBottom = UDim.new(0, 6)
	pad.PaddingLeft = UDim.new(0, 8)
	pad.PaddingRight = UDim.new(0, 8)
	pad.Parent = b
	b.Parent = parent
	return b
end

local function pop(guiObject)
	local scale = guiObject:FindFirstChildOfClass("UIScale") or Instance.new("UIScale")
	scale.Parent = guiObject
	scale.Scale = 1.15
	TweenService:Create(scale, TweenInfo.new(0.25, Enum.EasingStyle.Back), { Scale = 1 }):Play()
end

local function formatNumber(n)
	local s = tostring(math.floor(n))
	local out = s:reverse():gsub("(%d%d%d)", "%1 "):reverse()
	return (out:gsub("^ ", ""))
end

---------------------------------------------------------------------------
-- Construction de l'interface
---------------------------------------------------------------------------
local gui = Instance.new("ScreenGui")
gui.Name = "CanonneToiGui"
gui.ResetOnSpawn = false
gui.IgnoreGuiInset = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = player:WaitForChild("PlayerGui")

-- Statistiques (en haut à gauche)
local statsFrame = Instance.new("Frame")
statsFrame.Size = UDim2.fromOffset(230, 96)
statsFrame.Position = UDim2.fromOffset(12, 12)
statsFrame.BackgroundColor3 = COLORS.panel
statsFrame.BackgroundTransparency = 0.25
corner(statsFrame)
stroke(statsFrame)
statsFrame.Parent = gui

local coinsLabel = label(statsFrame, { Size = UDim2.new(1, -16, 0, 40), Position = UDim2.fromOffset(8, 4), Text = "🪙 0", TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = Color3.fromRGB(255, 215, 70) })
local recordLabel = label(statsFrame, { Size = UDim2.new(1, -16, 0, 22), Position = UDim2.fromOffset(8, 46), Text = "🏆 Record : 0 studs", TextXAlignment = Enum.TextXAlignment.Left })
local levelLabel = label(statsFrame, { Size = UDim2.new(1, -16, 0, 22), Position = UDim2.fromOffset(8, 68), Text = "💥 Canon niv. 1", TextXAlignment = Enum.TextXAlignment.Left })

-- Bouton de tir (en bas au centre)
local launchButton = button(gui, {
	Name = "Lancer",
	Size = UDim2.fromOffset(260, 74),
	Position = UDim2.new(0.5, -130, 1, -100),
	BackgroundColor3 = COLORS.bad,
	Text = "🍎 LANCER ! (E)",
})

-- Amélioration (en bas à droite)
local upgradeButton = button(gui, {
	Name = "Ameliorer",
	Size = UDim2.fromOffset(220, 64),
	Position = UDim2.new(1, -232, 1, -90),
	BackgroundColor3 = COLORS.good,
	Text = "⬆️ Améliorer",
})

-- Boutique (bouton à gauche + panneau)
local shopButton = button(gui, {
	Name = "Boutique",
	Size = UDim2.fromOffset(170, 56),
	Position = UDim2.new(0, 12, 1, -86),
	BackgroundColor3 = COLORS.info,
	Text = "🍔 Nourriture",
})

local shopFrame = Instance.new("Frame")
shopFrame.Name = "PanneauBoutique"
shopFrame.Size = UDim2.fromOffset(340, 380)
shopFrame.Position = UDim2.new(0, 12, 1, -480)
shopFrame.BackgroundColor3 = COLORS.panel
shopFrame.BackgroundTransparency = 0.1
shopFrame.Visible = false
corner(shopFrame)
stroke(shopFrame)
shopFrame.Parent = gui
label(shopFrame, { Size = UDim2.new(1, 0, 0, 40), Position = UDim2.fromOffset(0, 6), Text = "Quoi lancer ?" })

local list = Instance.new("Frame")
list.BackgroundTransparency = 1
list.Size = UDim2.new(1, -20, 1, -56)
list.Position = UDim2.fromOffset(10, 50)
list.Parent = shopFrame
local layout = Instance.new("UIListLayout")
layout.Padding = UDim.new(0, 6)
layout.Parent = list

local shopRows = {}
for _, food in ipairs(CanonConfig.FOODS) do
	local row = button(list, {
		Name = food.id,
		Size = UDim2.new(1, 0, 0, 48),
		BackgroundColor3 = Color3.fromRGB(60, 60, 80),
		TextXAlignment = Enum.TextXAlignment.Left,
		Text = food.emoji .. " " .. food.name,
	})
	row.Activated:Connect(function()
		Remotes.BuyFood:FireServer(food.id)
	end)
	shopRows[food.id] = row
end

shopButton.Activated:Connect(function()
	shopFrame.Visible = not shopFrame.Visible
end)

-- Distance en direct pendant le vol
local flightLabel = label(gui, {
	Size = UDim2.fromOffset(420, 60),
	Position = UDim2.new(0.5, -210, 0, 20),
	Text = "",
	Visible = false,
	TextColor3 = Color3.fromRGB(255, 240, 120),
})

-- Messages (centre haut)
local messageLabel = label(gui, {
	Size = UDim2.fromOffset(560, 46),
	Position = UDim2.new(0.5, -280, 0, 90),
	Text = "",
	TextTransparency = 1,
	TextStrokeTransparency = 1,
})

-- Panneau des coffres (centre)
local chestFrame = Instance.new("Frame")
chestFrame.Name = "Coffres"
chestFrame.Size = UDim2.fromOffset(520, 280)
chestFrame.Position = UDim2.new(0.5, -260, 0.5, -150)
chestFrame.BackgroundColor3 = COLORS.panel
chestFrame.BackgroundTransparency = 0.1
chestFrame.Visible = false
corner(chestFrame, 18)
stroke(chestFrame, 4)
chestFrame.Parent = gui

local chestTitle = label(chestFrame, { Size = UDim2.new(1, -20, 0, 44), Position = UDim2.fromOffset(10, 8), Text = "" })
local chestInfo = label(chestFrame, { Size = UDim2.new(1, -20, 0, 28), Position = UDim2.fromOffset(10, 52), Text = "", TextColor3 = Color3.fromRGB(255, 215, 70) })
local chestTimer = label(chestFrame, { Size = UDim2.new(1, -20, 0, 26), Position = UDim2.new(0, 10, 1, -34), Text = "" })

local chestButtons = {}
for i = 1, 3 do
	local b = button(chestFrame, {
		Name = "Coffre" .. i,
		Size = UDim2.fromOffset(140, 140),
		Position = UDim2.new(0, 25 + (i - 1) * 165, 0, 92),
		BackgroundColor3 = Color3.fromRGB(170, 110, 50),
		Text = "🎁",
	})
	b.Activated:Connect(function()
		if chestOpen then
			chestOpen = false
			b.BackgroundColor3 = Color3.fromRGB(255, 220, 90)
			Remotes.ChooseChest:FireServer(i)
		end
	end)
	chestButtons[i] = b
end

---------------------------------------------------------------------------
-- Mise à jour de l'interface
---------------------------------------------------------------------------
local function refresh()
	if not data then
		return
	end
	coinsLabel.Text = "🪙 " .. formatNumber(data.coins)
	recordLabel.Text = "🏆 Record : " .. formatNumber(data.record) .. " studs"
	levelLabel.Text = string.format("💥 Canon niv. %d/%d", data.level, data.maxLevel)

	if data.upgradePrice then
		upgradeButton.Text = string.format("⬆️ Niv. %d : %s 🪙", data.level + 1, formatNumber(data.upgradePrice))
		upgradeButton.BackgroundColor3 = data.coins >= data.upgradePrice and COLORS.good or Color3.fromRGB(90, 110, 90)
	else
		upgradeButton.Text = "⭐ Niveau MAX"
		upgradeButton.BackgroundColor3 = Color3.fromRGB(200, 160, 40)
	end

	local equipped = CanonConfig.getFood(data.equipped) or CanonConfig.FOODS[1]
	launchButton.Text = equipped.emoji .. " LANCER ! (E)"

	for _, food in ipairs(CanonConfig.FOODS) do
		local row = shopRows[food.id]
		local bonus = string.format(" (x%s)", tostring(food.mult))
		if data.equipped == food.id then
			row.Text = food.emoji .. " " .. food.name .. bonus .. "  ✅"
			row.BackgroundColor3 = COLORS.good
		elseif data.owned[food.id] then
			row.Text = food.emoji .. " " .. food.name .. bonus .. "  • équiper"
			row.BackgroundColor3 = Color3.fromRGB(60, 60, 80)
		else
			row.Text = food.emoji .. " " .. food.name .. bonus .. "  • " .. formatNumber(food.price) .. " 🪙"
			row.BackgroundColor3 = data.coins >= food.price and COLORS.info or Color3.fromRGB(80, 50, 60)
		end
	end
end

local messageToken = 0
local function showMessage(text, kind)
	messageToken += 1
	local token = messageToken
	messageLabel.Text = text
	messageLabel.TextColor3 = (COLORS[kind] or Color3.new(1, 1, 1)):Lerp(Color3.new(1, 1, 1), 0.35)
	messageLabel.TextTransparency = 0
	messageLabel.TextStrokeTransparency = 0.3
	pop(messageLabel)
	task.delay(3, function()
		if token == messageToken then
			TweenService:Create(messageLabel, TweenInfo.new(0.5), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
		end
	end)
end

local function resetCamera()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		camera.CameraSubject = humanoid
	end
	camera.CameraType = Enum.CameraType.Custom
end

---------------------------------------------------------------------------
-- Tir
---------------------------------------------------------------------------
local function requestLaunch()
	if flying or chestOpen or chestFrame.Visible then
		return
	end
	shopFrame.Visible = false
	pop(launchButton)
	Remotes.Launch:FireServer()
end

launchButton.Activated:Connect(requestLaunch)
UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.KeyCode == Enum.KeyCode.E or input.KeyCode == Enum.KeyCode.ButtonX then
		requestLaunch()
	end
end)

upgradeButton.Activated:Connect(function()
	pop(upgradeButton)
	Remotes.Upgrade:FireServer()
end)

Remotes.Launched.OnClientEvent:Connect(function(part)
	if typeof(part) ~= "Instance" or not part:IsA("BasePart") then
		return
	end
	flying = true
	flightPart = part
	camera.CameraSubject = part
	flightLabel.Visible = true
	launchButton.BackgroundColor3 = Color3.fromRGB(110, 110, 110)
end)

RunService.RenderStepped:Connect(function()
	if flying and flightPart and flightPart.Parent then
		local z = math.max(0, math.floor(flightPart.Position.Z))
		local zone = CanonConfig.getZone(z)
		flightLabel.Text = string.format("%s studs  •  %s", formatNumber(z), zone.name)
	end
end)

---------------------------------------------------------------------------
-- Atterrissage et coffres
---------------------------------------------------------------------------
local chestDeadline = 0

Remotes.Landed.OnClientEvent:Connect(function(info)
	flying = false
	flightLabel.Visible = false

	chestTitle.Text = string.format("%s studs • %s%s", formatNumber(info.distance), info.zone, info.newRecord and "  🏆 RECORD !" or "")
	chestInfo.Text = string.format("Choisis un coffre ! Normal %s 🪙 • Jackpot %s 🪙 • ou… 💣", formatNumber(info.reward), formatNumber(info.jackpot))
	for _, b in ipairs(chestButtons) do
		b.Text = "🎁"
		b.BackgroundColor3 = Color3.fromRGB(170, 110, 50)
	end
	chestDeadline = os.clock() + info.chestTime
	chestOpen = true
	chestFrame.Visible = true
	pop(chestFrame)

	task.spawn(function()
		while chestOpen and chestFrame.Visible do
			chestTimer.Text = string.format("⏰ %d s", math.max(0, math.ceil(chestDeadline - os.clock())))
			task.wait(0.2)
		end
	end)
end)

local OUTCOME_TEXT = { jackpot = "💰\nx3", normal = "🪙\nx1", trap = "💣" }
local OUTCOME_COLOR = {
	jackpot = Color3.fromRGB(255, 200, 40),
	normal = Color3.fromRGB(110, 170, 110),
	trap = Color3.fromRGB(200, 50, 50),
}

Remotes.ChestResult.OnClientEvent:Connect(function(result)
	chestOpen = false
	for i, b in ipairs(chestButtons) do
		local outcome = result.outcomes[i]
		b.Text = OUTCOME_TEXT[outcome] or "?"
		b.BackgroundColor3 = OUTCOME_COLOR[outcome] or Color3.new(0.3, 0.3, 0.3)
		if i == result.index then
			pop(b)
		end
	end
	chestTimer.Text = result.gained > 0 and ("+" .. formatNumber(result.gained) .. " 🪙") or "Pas de chance…"
	task.delay(2.2, function()
		chestFrame.Visible = false
		resetCamera()
		launchButton.BackgroundColor3 = COLORS.bad
	end)
end)

Remotes.Boom.OnClientEvent:Connect(function()
	-- On revient sur le personnage pour le voir s'envoler, et ça tremble
	resetCamera()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not humanoid then
		return
	end
	task.spawn(function()
		for _ = 1, 20 do
			humanoid.CameraOffset = Vector3.new(math.random() - 0.5, math.random() - 0.5, 0) * 1.6
			RunService.RenderStepped:Wait()
		end
		humanoid.CameraOffset = Vector3.zero
	end)
end)

---------------------------------------------------------------------------
-- Synchronisation et messages
---------------------------------------------------------------------------
Remotes.Sync.OnClientEvent:Connect(function(newData)
	local oldCoins = data and data.coins
	data = newData
	refresh()
	if oldCoins and newData.coins ~= oldCoins then
		pop(coinsLabel)
	end
end)

Remotes.Notify.OnClientEvent:Connect(function(text, kind)
	showMessage(text, kind)
end)

player.CharacterAdded:Connect(function()
	task.wait(0.1)
	if not flying then
		resetCamera()
	end
end)

showMessage("Appuie sur E (ou le bouton) pour tirer de la nourriture !", "info")
