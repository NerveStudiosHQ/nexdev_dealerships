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
    Dealership.spawnedPeds  = {}
    Dealership.spawnedBlips = {}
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
