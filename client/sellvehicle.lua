--[[
    nex_dealerships - client/sellvehicle.lua
    NEX Development | DONK
]]

local sellOpen = false

RegisterNetEvent('nex_dealerships:sell:open', function()
    if sellOpen then return end
    sellOpen = true
    SendNUIMessage({ action = 'setLocales', locales = Locales[Locale] or {} })
    SendNUIMessage({ action = 'openSellMenu' })
    SetNuiFocus(true, true)
end)

RegisterNUICallback('closeSellMenu', function(_, cb)
    sellOpen = false
    SetNuiFocus(false, false)
    cb(true)
end)

RegisterNUICallback('sell:list', function(_, cb)
    cb(lib.callback.await('nex_dealerships:sell:list', false) or { enabled = false, vehicles = {}, dealerships = {} })
end)
RegisterNUICallback('sell:confirm', function(d, cb)
    cb(lib.callback.await('nex_dealerships:sell:confirm', false, d.dealershipKey, d.plate) and true or false)
end)
