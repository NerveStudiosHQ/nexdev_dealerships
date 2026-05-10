--[[
    nex_dealerships - client/stock.lua
    NEX Development | DONK

    NUI bridges for the Stock + Restock-orders tabs.
]]

local function bridge(name, ...)
    return lib.callback.await('mgmt:' .. name, false, ...)
end

RegisterNUICallback('mgmt:stock:list', function(d, cb)
    cb(bridge('stock:list', d.key) or { rows = {}, applies = false })
end)
RegisterNUICallback('mgmt:stock:setQty', function(d, cb)
    cb(bridge('stock:setQty', d.key, d.model, d.qty) and true or false)
end)
RegisterNUICallback('mgmt:stock:setPriceOverride', function(d, cb)
    cb(bridge('stock:setPriceOverride', d.key, d.model, d.price) and true or false)
end)

RegisterNUICallback('mgmt:orders:list', function(d, cb)
    cb(bridge('orders:list', d.key) or {})
end)
RegisterNUICallback('mgmt:orders:place', function(d, cb)
    cb(bridge('orders:place', d.key, d.model, d.quantity) and true or false)
end)
RegisterNUICallback('mgmt:orders:cancel', function(d, cb)
    cb(bridge('orders:cancel', d.key, d.id) and true or false)
end)
