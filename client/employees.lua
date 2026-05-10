--[[
    nex_dealerships - client/employees.lua
    NEX Development | DONK

    NUI bridges for the management Employees tab.
]]

local function bridge(name, ...)
    return lib.callback.await('mgmt:employees:' .. name, false, ...)
end

RegisterNUICallback('mgmt:employees:list', function(d, cb)
    cb(bridge('list', d.key) or { rows = {}, role = nil, canHire = false })
end)
RegisterNUICallback('mgmt:employees:hire', function(d, cb)
    cb(bridge('hire', d.key, d.identifier, d.name, d.role, d.commission) and true or false)
end)
RegisterNUICallback('mgmt:employees:fire', function(d, cb)
    cb(bridge('fire', d.key, d.identifier) and true or false)
end)
RegisterNUICallback('mgmt:employees:setRole', function(d, cb)
    cb(bridge('setRole', d.key, d.identifier, d.role) and true or false)
end)
RegisterNUICallback('mgmt:employees:setCommission', function(d, cb)
    cb(bridge('setCommission', d.key, d.identifier, d.pct) and true or false)
end)
