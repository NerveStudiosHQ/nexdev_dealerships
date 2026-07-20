--[[
    nexdev_dealerships - client/sellvehicle.lua
]]

local sellOpen = false

RegisterNetEvent('nexdev_dealerships:sell:open', function()
    if sellOpen then return end
    sellOpen = true
    SendNUIMessage({ action = 'setLocales', locales = (Locale and Locale.ui) or {} })
    SendNUIMessage({ action = 'openSellMenu' })
    SetNuiFocus(true, true)
end)

RegisterNUICallback('closeSellMenu', function(_, cb)
    sellOpen = false
    SetNuiFocus(false, false)
    cb(true)
end)

RegisterNUICallback('sell:list', function(_, cb)
    cb(lib.callback.await('nexdev_dealerships:sell:list', false) or { enabled = false, vehicles = {}, dealerships = {} })
end)
RegisterNUICallback('sell:confirm', function(d, cb)
    cb(lib.callback.await('nexdev_dealerships:sell:confirm', false, d.dealershipKey, d.plate) and true or false)
end)
