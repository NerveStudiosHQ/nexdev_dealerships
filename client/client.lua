--[[
    nex_dealerships - client/client.lua
    NEX Development | DONK

    Bootstrap. Spawns / tears down dealerships when the resource starts /
    stops or the player loads in. The actual ped + open / close logic
    lives in client/dealership.lua.
]]

local function bootstrap()
    CleanupDealerships()
    InitDealerships()

    if Locales and Locales[Locale] then
        SendNUIMessage({ action = 'setLocales', locales = Locales[Locale] })
    end
end

AddEventHandler('onClientResourceStart', function(res)
    if res ~= GetCurrentResourceName() then return end
    Wait(500)
    bootstrap()
end)

AddEventHandler('onClientResourceStop', function(res)
    if res ~= GetCurrentResourceName() then return end
    CleanupDealerships()
    EndPreview()
end)

RegisterNetEvent('esx:playerLoaded',           function() bootstrap() end)
RegisterNetEvent('QBCore:Client:OnPlayerLoaded', function() bootstrap() end)
RegisterNetEvent('qbx_core:client:playerLoaded', function() bootstrap() end)

-- Notification relay (server -> client via Bridge.NotifyServer)
RegisterNetEvent('nex_dealerships:notify', function(title, message, kind, duration)
    NexNotify.Send(title, message, kind, duration)
end)
