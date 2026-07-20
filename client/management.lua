--[[
    nexdev_dealerships - client/management.lua

    Client glue for the Phase-2 management dashboard.

      * Receives override broadcasts from the server (HiddenModels and
        DisplayVehicles per dealership) and merges them into the local
        Config.Dealerships table so the catalog query stays consistent.

      * Registers the configurable /dealershipmgmt command and opens the
        management NUI screen.

      * Forwards every UI request through to the server via lib.callback.
]]

local managementMenuOpen = false

-- ---------------------------------------------------------------------------
-- Override sync (mirror of server/management.lua's broadcast)
--
-- We snapshot each dealership's DisplayVehicles JSON between syncs. The
-- FIRST sync after resource start just establishes the baseline (the
-- vehicles were already spawned by InitDealerships). Any subsequent sync
-- that changes the list triggers NexDealership.RespawnDisplay so the
-- in-world cars update immediately - no /restart needed.
-- ---------------------------------------------------------------------------
local lastDisplayJson = {}

RegisterNetEvent('nexdev_dealerships:management:sync', function(payload)
    if type(payload) ~= 'table' then return end
    for key, override in pairs(payload) do
        local d = Config.Dealerships and Config.Dealerships[key]
        if d then
            if type(override.HiddenModels) == 'table' then
                d.HiddenModels = override.HiddenModels
            end
            if type(override.DisplayVehicles) == 'table' then
                d.DisplayVehicles = override.DisplayVehicles

                local nextJson = json.encode(override.DisplayVehicles)
                local prev = lastDisplayJson[key]
                lastDisplayJson[key] = nextJson
                if prev ~= nil and prev ~= nextJson
                   and NexDealership and NexDealership.RespawnDisplay then
                    NexDealership.RespawnDisplay(key)
                end
            end
        end
    end
end)

CreateThread(function()
    -- Wait for the resource handshake then ask for the current overrides.
    Wait(1500)
    TriggerServerEvent('nexdev_dealerships:management:requestSync')
end)

RegisterNetEvent('esx:playerLoaded',           function() TriggerServerEvent('nexdev_dealerships:management:requestSync') end)
RegisterNetEvent('QBCore:Client:OnPlayerLoaded', function() TriggerServerEvent('nexdev_dealerships:management:requestSync') end)
RegisterNetEvent('qbx_core:client:playerLoaded', function() TriggerServerEvent('nexdev_dealerships:management:requestSync') end)

-- ---------------------------------------------------------------------------
-- /dealershipmgmt command + open / close
-- ---------------------------------------------------------------------------
local function openManagement(payload)
    if managementMenuOpen then return end
    managementMenuOpen = true
    SendNUIMessage({ action = 'setLocales', locales = (Locale and Locale.ui) or {} })
    SendNUIMessage({ action = 'openManagement', payload = payload })
    SetNuiFocus(true, true)
end

local function closeManagement()
    if not managementMenuOpen then return end
    managementMenuOpen = false
    SetNuiFocus(false, false)
end

-- The /dealershipmgmt command lives on the server (lib.addCommand in
-- server/management.lua) and triggers this event after the auth pass.
RegisterNetEvent('nexdev_dealerships:management:open', function(payload)
    openManagement(payload)
end)

-- ---------------------------------------------------------------------------
-- NUI callbacks (one per server callback; the UI doesn't need to know that
-- detail).
-- ---------------------------------------------------------------------------
RegisterNUICallback('closeManagement', function(_, cb)
    closeManagement()
    cb(true)
end)

-- Back button when the dashboard was opened from the admin panel: close the
-- dashboard and reopen admin so the admin returns to where they were instead
-- of fully exiting. (The admin:open handler re-acquires NUI focus.)
RegisterNUICallback('management:backToAdmin', function(_, cb)
    closeManagement()
    TriggerEvent('nexdev_dealerships:admin:open', {})
    cb(true)
end)

local function bridge(name, ...)
    return lib.callback.await('mgmt:' .. name, false, ...)
end

RegisterNUICallback('mgmt:listDealerships', function(_, cb)
    cb(bridge('listDealerships') or { enabled = false, items = {} })
end)
RegisterNUICallback('mgmt:loadDealership', function(d, cb)
    cb(bridge('loadDealership', d.key) or { ok = false })
end)
RegisterNUICallback('mgmt:dashboard', function(d, cb)
    cb(bridge('dashboard', d.key))
end)
RegisterNUICallback('mgmt:vehicles', function(d, cb)
    cb(bridge('vehicles', d.key))
end)
RegisterNUICallback('mgmt:setVehicleHidden', function(d, cb)
    cb(bridge('setVehicleHidden', d.key, d.model, d.hidden) and true or false)
end)
RegisterNUICallback('mgmt:displayList', function(d, cb)
    cb(bridge('displayList', d.key))
end)
RegisterNUICallback('mgmt:displayUpsert', function(d, cb)
    cb(bridge('displayUpsert', d.key, d.index, d.entry) and true or false)
end)
RegisterNUICallback('mgmt:displayRemove', function(d, cb)
    cb(bridge('displayRemove', d.key, d.index) and true or false)
end)
RegisterNUICallback('mgmt:orders', function(d, cb)
    cb(bridge('orders', d.key))
end)
RegisterNUICallback('mgmt:sales', function(d, cb)
    cb(bridge('sales', d.key, d.page))
end)
RegisterNUICallback('mgmt:saveSettings', function(d, cb)
    cb(bridge('saveSettings', d.key, d.settings) and true or false)
end)
RegisterNUICallback('mgmt:cancelLoan', function(d, cb)
    cb(bridge('cancelLoan', d.key, d.id) and true or false)
end)

-- Helper for the Display Vehicles tab: returns the player's current coords
-- + heading so the UI can offer "Use my position".
RegisterNUICallback('mgmt:myCoords', function(_, cb)
    local p = PlayerPedId()
    local c = GetEntityCoords(p)
    cb({ x = c.x, y = c.y, z = c.z, w = GetEntityHeading(p) })
end)
