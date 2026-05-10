--[[
    nex_dealerships - client/dealership.lua
    NEX Development | DONK

    Dealership lifecycle: spawning peds + blips, registering interactions
    via NexTarget (with NexTextUI fallback), opening / closing the menu.
]]

-- ---------------------------------------------------------------------------
-- Ped + interaction setup
-- ---------------------------------------------------------------------------
local function spawnPed(key, data)
    if not LoadModel(data.Ped) then return end

    local c = data.PedCoordinates
    local ped = CreatePed(4, joaat(data.Ped), c.x, c.y, c.z, c.w, false, true)
    SetEntityHeading(ped, c.w)
    FreezeEntityPosition(ped, true)
    SetEntityInvincible(ped, true)
    SetBlockingOfNonTemporaryEvents(ped, true)
    SetModelAsNoLongerNeeded(joaat(data.Ped))

    Dealership.spawnedPeds[key] = ped

    local function canInteract()
        if Dealership.current ~= nil then return false end
        if data.RequiredItem and not HasInventoryItem(data.RequiredItem) then
            return false
        end
        return true
    end

    local function open()
        if canInteract() then OpenDealership(key) end
    end

    -- Try the configured target system first.
    local handled = NexTarget.Attach(key, data, ped, open, canInteract)
    if handled then return end

    -- Otherwise fall through to the proximity prompt loop.
    local label    = ('Browse %s'):format((data.Blip and data.Blip.Name) or 'Vehicles')
    local hintKey  = (Config.TextUI and Config.TextUI.KeyLabel) or '[E]'
    local control  = (Config.TextUI and Config.TextUI.Key) or 38
    local distance = (Config.TextUI and Config.TextUI.Distance) or 2.0
    local hint     = ('%s %s'):format(hintKey, label)

    CreateThread(function()
        local visible = false
        while DoesEntityExist(ped) do
            local sleep = 1000
            local pcoord = GetEntityCoords(PlayerPedId())
            local pedc   = GetEntityCoords(ped)
            local dist   = #(pcoord - pedc)

            if dist < distance then
                sleep = 0
                if NexTextUI.IsNative() then
                    DrawText3D(pedc.x, pedc.y, pedc.z + 1.0, hint)
                elseif not visible then
                    NexTextUI.Show(hint); visible = true
                end
                if IsControlJustReleased(0, control) and canInteract() then
                    if visible then NexTextUI.Hide(); visible = false end
                    OpenDealership(key)
                end
            elseif visible then
                NexTextUI.Hide(); visible = false
            end
            Wait(sleep)
        end
        if visible then NexTextUI.Hide() end
    end)
end

-- ---------------------------------------------------------------------------
-- Display vehicles (static showpieces)
--
-- Each entry in data.DisplayVehicles spawns one frozen, locked, invincible
-- vehicle on the lot. They share no state with the menu's preview vehicle -
-- the preview lives at PreviewCoords and is destroyed when the menu closes.
-- ---------------------------------------------------------------------------
local function spawnDisplayVehicle(entry)
    if not entry or not entry.model or not entry.coords then return 0 end
    if not LoadModel(entry.model) then return 0 end

    local c   = entry.coords
    local hash = joaat(entry.model)
    local veh = CreateVehicle(hash, c.x, c.y, c.z, c.w or 0.0, false, false)
    if not veh or veh == 0 or not DoesEntityExist(veh) then
        SetModelAsNoLongerNeeded(hash)
        return 0
    end

    SetEntityAsMissionEntity(veh, true, true)
    SetVehicleOnGroundProperly(veh)
    SetEntityHeading(veh, c.w or 0.0)
    FreezeEntityPosition(veh, true)
    SetVehicleDoorsLocked(veh, 2)        -- cannot enter
    SetVehicleDoorsLockedForAllPlayers(veh, true)
    SetEntityInvincible(veh, true)
    SetVehicleCanBeVisiblyDamaged(veh, false)
    SetVehicleEngineOn(veh, false, true, true)
    SetVehicleUndriveable(veh, true)
    SetVehicleDirtLevel(veh, 0.0)
    SetVehicleNumberPlateText(veh, 'SHOWROOM')

    if entry.colour and entry.colour[1] and entry.colour[2] then
        SetVehicleColours(veh, entry.colour[1], entry.colour[2])
    end
    if entry.rgb and entry.rgb[1] and entry.rgb[2] and entry.rgb[3] then
        local r, g, b = entry.rgb[1], entry.rgb[2], entry.rgb[3]
        SetVehicleCustomPrimaryColour(veh, r, g, b)
        SetVehicleCustomSecondaryColour(veh, r, g, b)
    end

    SetModelAsNoLongerNeeded(hash)
    return veh
end

local function spawnDisplayVehicles(key, data)
    local list = data.DisplayVehicles
    if type(list) ~= 'table' or #list == 0 then return end

    local handles = {}
    for i = 1, #list do
        local veh = spawnDisplayVehicle(list[i])
        if veh ~= 0 then handles[#handles + 1] = veh end
    end
    Dealership.spawnedDisplays[key] = handles
end

-- ---------------------------------------------------------------------------
-- Live respawn: kill the dealership's existing display vehicles and re-spawn
-- from the current Config.Dealerships[key].DisplayVehicles list. Called by
-- client/management.lua when the server broadcasts a DisplayVehicles update,
-- and by client/displayplacement.lua after a successful placement.
-- ---------------------------------------------------------------------------
NexDealership = NexDealership or {}

function NexDealership.RespawnDisplay(key)
    if not key then return end
    local handles = Dealership.spawnedDisplays[key]
    if type(handles) == 'table' then
        for _, h in ipairs(handles) do
            if h and DoesEntityExist(h) then
                SetEntityAsMissionEntity(h, true, true)
                DeleteVehicle(h)
            end
        end
    end
    Dealership.spawnedDisplays[key] = nil

    local data = Config.Dealerships and Config.Dealerships[key]
    if data then spawnDisplayVehicles(key, data) end
end

NexDealership.SpawnOne = spawnDisplayVehicle

-- ---------------------------------------------------------------------------
-- Blip
-- ---------------------------------------------------------------------------
local function spawnBlip(key, data)
    if not data.Blip or not data.Blip.Active then return end
    local b = data.Blip
    local c = data.Coordinates
    local def = Config.Blip or {}

    local blip = AddBlipForCoord(c.x, c.y, c.z)
    SetBlipSprite(blip, b.Sprite or def.DefaultSprite or 225)
    SetBlipScale(blip,  b.scale  or def.DefaultScale  or 0.6)
    SetBlipColour(blip, b.Colour or def.DefaultColour or 2)
    if b.ShortRange == nil then
        SetBlipAsShortRange(blip, def.DefaultShortRange ~= false)
    else
        SetBlipAsShortRange(blip, b.ShortRange)
    end
    BeginTextCommandSetBlipName('STRING')
    AddTextComponentSubstringPlayerName(b.Name or 'Dealership')
    EndTextCommandSetBlipName(blip)

    Dealership.spawnedBlips[key] = blip
end

-- ---------------------------------------------------------------------------
-- Lifecycle
-- ---------------------------------------------------------------------------
function InitDealerships()
    local pdata = GetPlayerJobData()
    for key, data in pairs(Config.Dealerships) do
        if Bridge.JobAllowed(data.Job, pdata.name, pdata.grade, data.Grade or 0) then
            spawnPed(key, data)
            spawnBlip(key, data)
            spawnDisplayVehicles(key, data)
        end
    end
end

function CleanupDealerships()
    for _, ped in pairs(Dealership.spawnedPeds) do
        if DoesEntityExist(ped) then DeleteEntity(ped) end
    end
    for _, blip in pairs(Dealership.spawnedBlips) do
        if DoesBlipExist(blip) then RemoveBlip(blip) end
    end
    for _, list in pairs(Dealership.spawnedDisplays) do
        for _, veh in ipairs(list) do
            if DoesEntityExist(veh) then
                SetEntityAsMissionEntity(veh, true, true)
                DeleteVehicle(veh)
            end
        end
    end
    Dealership.spawnedPeds     = {}
    Dealership.spawnedBlips    = {}
    Dealership.spawnedDisplays = {}
end

-- ---------------------------------------------------------------------------
-- Open / close
-- ---------------------------------------------------------------------------
function OpenDealership(key)
    local data = Config.Dealerships[key]
    if not data then return end
    Dealership.current = key

    local list = GetDealershipVehicles(key)

    StartPreview(key)

    SendNUIMessage({ action = 'setLocales', locales = Locales[Locale] or {} })
    SendNUIMessage({
        action = 'openMenu',
        vehicles = list,
        dealership = {
            key  = key,
            name = (data.Blip and data.Blip.Name) or 'Dealership',
        }
    })
    SetNuiFocus(true, true)
end

function CloseDealership()
    SetNuiFocus(false, false)
    EndPreview()
    Dealership.current = nil
end
