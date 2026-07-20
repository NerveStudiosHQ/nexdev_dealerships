--[[
    nexdev_dealerships - client/admin.lua

    Client-side glue for /dealershipadmin (server-wide vehicle catalog
    editor). Mirrors the server-side broadcast of the merged catalog so
    every client's local Vehicles table stays in sync without restart.
]]

local adminMenuOpen = false

-- Catalog sync (server -> client). NEVER wipe the local Vehicles table —
-- the buy menu reads from it directly and a wipe would leave the menu
-- empty if the broadcast is malformed or arrives before the static catalog
-- has populated. Just merge incoming entries on top.
-- Server sync. Two modes:
--   replace = true   wipe the local Vehicles table and replace with payload
--                    (used on boot + per-client requestCatalog)
--   replace = false  per-edit patch; payload may contain { model = false }
--                    to signal a deletion of that single entry
RegisterNetEvent('nexdev_dealerships:admin:syncCatalog', function(payload, replace)
    if type(payload) ~= 'table' then return end
    if type(Vehicles) ~= 'table' then Vehicles = {} end
    if replace == true then
        for k in pairs(Vehicles) do Vehicles[k] = nil end
        for k, v in pairs(payload) do
            if type(v) == 'table' then Vehicles[k] = v end
        end
    else
        -- Patch mode
        for k, v in pairs(payload) do
            if v == false then Vehicles[k] = nil
            elseif type(v) == 'table' then Vehicles[k] = v
            end
        end
    end
    -- If the admin panel is open, nudge it to refetch so the table reflects
    -- whatever just changed — local save, another admin's save, or the
    -- initial catalog broadcast on join.
    if adminMenuOpen then
        SendNUIMessage({ action = 'admin:catalogChanged' })
    end
end)

-- Ask for the merged catalog on resource boot + on player load.
CreateThread(function()
    Wait(1500)
    TriggerServerEvent('nexdev_dealerships:admin:requestCatalog')
end)
RegisterNetEvent('esx:playerLoaded',           function() TriggerServerEvent('nexdev_dealerships:admin:requestCatalog') end)
RegisterNetEvent('QBCore:Client:OnPlayerLoaded', function() TriggerServerEvent('nexdev_dealerships:admin:requestCatalog') end)
RegisterNetEvent('qbx_core:client:playerLoaded', function() TriggerServerEvent('nexdev_dealerships:admin:requestCatalog') end)

-- ---------------------------------------------------------------------------
-- Open / close
-- ---------------------------------------------------------------------------
local function openAdmin(payload)
    if adminMenuOpen then return end
    adminMenuOpen = true
    SendNUIMessage({ action = 'setLocales', locales = (Locale and Locale.ui) or {} })
    SendNUIMessage({ action = 'openAdmin', payload = payload or {} })
    SetNuiFocus(true, true)
end

local function closeAdmin()
    if not adminMenuOpen then return end
    adminMenuOpen = false
    SetNuiFocus(false, false)
end

-- The /dealershipadmin command lives on the server (lib.addCommand in
-- server/admin.lua, restricted by ace perm) and triggers this event.
RegisterNetEvent('nexdev_dealerships:admin:open', function(payload)
    openAdmin(payload)
end)

-- ---------------------------------------------------------------------------
-- NUI bridges
-- ---------------------------------------------------------------------------
RegisterNUICallback('closeAdmin', function(_, cb) closeAdmin() cb(true) end)

local function bridge(name, ...)
    return lib.callback.await('admin:' .. name, false, ...)
end

RegisterNUICallback('admin:list', function(_, cb)
    cb(bridge('list'))
end)
RegisterNUICallback('admin:save', function(d, cb)
    cb(bridge('save', d) and true or false)
end)
RegisterNUICallback('admin:delete', function(d, cb)
    cb(bridge('delete', d.model) and true or false)
end)
RegisterNUICallback('admin:importPreview', function(d, cb)
    cb(bridge('importPreview', d.source))
end)
RegisterNUICallback('admin:importApply', function(d, cb)
    cb(bridge('importApply', d.source, d.defaults, d.mode))
end)

-- Dealerships admin tab
RegisterNUICallback('admin:listDealerships', function(_, cb)
    cb(bridge('listDealerships') or { rows = {}, online = {} })
end)
RegisterNUICallback('admin:setDealershipOwner', function(d, cb)
    cb(bridge('setDealershipOwner', d.key, d.identifier, d.name) and true or false)
end)
RegisterNUICallback('admin:clearDealershipOwner', function(d, cb)
    cb(bridge('clearDealershipOwner', d.key) and true or false)
end)
RegisterNUICallback('admin:eraseDealership', function(d, cb)
    cb(bridge('eraseDealership', d.key) and true or false)
end)
RegisterNUICallback('admin:openManagement', function(d, cb)
    -- Close the admin panel locally; the server will fire the management
    -- open event next, which the React app routes to ManagementMenu.
    closeAdmin()
    cb(bridge('openManagement', d.key) and true or false)
end)

-- Stock manager (only reachable from /dealershipadmin → Stock button)
RegisterNUICallback('admin:stock:list', function(d, cb)
    cb(bridge('stock:list', d.key) or { rows = {}, applies = false, lowStockWarn = 3 })
end)
RegisterNUICallback('admin:stock:setQty', function(d, cb)
    cb(bridge('stock:setQty', d.key, d.model, d.qty) and true or false)
end)
RegisterNUICallback('admin:stock:seed', function(d, cb)
    cb(tonumber(bridge('stock:seed', d.key)) or 0)
end)
