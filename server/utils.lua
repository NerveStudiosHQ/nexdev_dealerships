--[[
    nex_dealerships - server/utils.lua
    NEX Development | DONK

    Server bridge - hides the differences between ESX, QBCore and Qbox
    so server.lua can stay framework-agnostic.

    Vehicle persistence (DB inserts) lives in integrations/garage.lua so
    it stays user-editable. This file owns the framework helpers, money
    operations, plate generation, pricing math, and the Discord webhook.
]]

ServerBridge = {}

-- ---------------------------------------------------------------------------
-- Player resolution
-- ---------------------------------------------------------------------------
function ServerBridge.GetPlayer(src)
    if Bridge.Framework == 'esx' then
        return Bridge.Core.GetPlayerFromId(src)
    elseif Bridge.Framework == 'qb' then
        return Bridge.Core.Functions.GetPlayer(src)
    elseif Bridge.Framework == 'qbox' then
        return exports.qbx_core:GetPlayer(src)
    end
    return nil
end

function ServerBridge.GetIdentifier(player)
    if not player then return nil end
    if Bridge.Framework == 'esx' then
        if Config.OldESX then return player.identifier end
        return player.getIdentifier and player:getIdentifier() or player.identifier
    elseif Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        return player.PlayerData and player.PlayerData.citizenid
    end
    return nil
end

function ServerBridge.GetJobData(player)
    if not player then return { name = 'unemployed', grade = 0 } end
    if Bridge.Framework == 'esx' then
        local j = player.getJob and player:getJob() or player.job
        return { name = j and j.name or 'unemployed', grade = j and j.grade or 0 }
    elseif Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        local j = player.PlayerData and player.PlayerData.job
        return { name = j and j.name or 'unemployed', grade = (j and j.grade and j.grade.level) or 0 }
    end
    return { name = 'unemployed', grade = 0 }
end

-- ---------------------------------------------------------------------------
-- Money
-- ---------------------------------------------------------------------------
function ServerBridge.GetMoney(player, account)
    if not player then return 0 end
    if Bridge.Framework == 'esx' then
        if account == 'cash' then
            return player.getMoney and player:getMoney() or player.getAccount('money').money
        end
        local acc = player.getAccount('bank')
        return acc and acc.money or 0
    elseif Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        local key = (account == 'cash') and 'cash' or 'bank'
        return player.PlayerData.money[key] or 0
    end
    return 0
end

function ServerBridge.RemoveMoney(player, account, amount, reason)
    if not player then return false end
    if Bridge.Framework == 'esx' then
        if account == 'cash' then player.removeMoney(amount)
        else player.removeAccountMoney('bank', amount) end
        return true
    elseif Bridge.Framework == 'qb' then
        return player.Functions.RemoveMoney(account, amount, reason or 'dealership-purchase')
    elseif Bridge.Framework == 'qbox' then
        return exports.qbx_core:RemoveMoney(player.PlayerData.source, account, amount, reason or 'dealership-purchase')
    end
    return false
end

function ServerBridge.AddMoney(player, account, amount, reason)
    if not player then return false end
    if Bridge.Framework == 'esx' then
        if account == 'cash' then player.addMoney(amount)
        else player.addAccountMoney('bank', amount) end
        return true
    elseif Bridge.Framework == 'qb' then
        return player.Functions.AddMoney(account, amount, reason or 'dealership-refund')
    elseif Bridge.Framework == 'qbox' then
        return exports.qbx_core:AddMoney(player.PlayerData.source, account, amount, reason or 'dealership-refund')
    end
    return false
end

-- ---------------------------------------------------------------------------
-- Society / business bank balance lookup
--
-- ESX  : esx_addonaccount  exports['esx_addonaccount']:GetAccount('society_'..name).money
-- QB   : qb-management     exports['qb-management']:GetAccount(name)            (returns number)
--        qb-banking        exports['qb-banking']:GetAccountBalance(name)        (newer alt)
-- QBox : qbx_management    exports['qbx_management']:GetAccount(name)
--        falls back to qb-management
--
-- Each branch is wrapped in pcall + a "resource started" check so a missing
-- integration just returns 0 rather than throwing.
-- ---------------------------------------------------------------------------
-- Returns the society account balance as a number, or nil when no
-- integration could be reached (so callers can distinguish "really $0"
-- from "no data" and fall back accordingly).
function ServerBridge.GetSocietyBalance(societyName)
    if not societyName or societyName == '' then return nil end

    if Bridge.Framework == 'esx' then
        if GetResourceState('esx_addonaccount') ~= 'started' then return nil end
        local acct
        pcall(function()
            acct = exports['esx_addonaccount']:GetAccount('society_'..societyName)
        end)
        if acct and acct.money ~= nil then return tonumber(acct.money) or 0 end
        return nil
    end

    if Bridge.Framework == 'qbox' then
        if GetResourceState('qbx_management') == 'started' then
            local v
            pcall(function() v = exports['qbx_management']:GetAccount(societyName) end)
            if v ~= nil then return tonumber(v) or 0 end
        end
        -- fall through to qb-management/qb-banking
    end

    if Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        if GetResourceState('qb-management') == 'started' then
            local v
            pcall(function() v = exports['qb-management']:GetAccount(societyName) end)
            if v ~= nil then return tonumber(v) or 0 end
        end
        if GetResourceState('qb-banking') == 'started' then
            local v
            pcall(function() v = exports['qb-banking']:GetAccountBalance(societyName) end)
            if v ~= nil then return tonumber(v) or 0 end
        end
    end

    return nil
end

-- ---------------------------------------------------------------------------
-- Society / business bank money mutation
--
-- Counterparts to GetSocietyBalance for the restock-order flow. Both return
-- a boolean: true when at least one integration accepted the call. Callers
-- should check GetSocietyBalance first so they don't try to overdraw an
-- account into the negative.
-- ---------------------------------------------------------------------------
function ServerBridge.RemoveSocietyMoney(societyName, amount, reason)
    if not societyName or societyName == '' then return false end
    amount = tonumber(amount) or 0
    if amount <= 0 then return true end
    reason = reason or 'nex_dealerships'

    if Bridge.Framework == 'esx' then
        if GetResourceState('esx_addonaccount') ~= 'started' then return false end
        local ok = false
        pcall(function()
            local acct = exports['esx_addonaccount']:GetAccount('society_'..societyName)
            if acct and (acct.money or 0) >= amount then
                acct.removeMoney(amount)
                ok = true
            end
        end)
        return ok
    end

    if Bridge.Framework == 'qbox' then
        if GetResourceState('qbx_management') == 'started' then
            local ok = false
            pcall(function()
                local bal = exports['qbx_management']:GetAccount(societyName)
                if (tonumber(bal) or 0) >= amount then
                    exports['qbx_management']:RemoveMoney(societyName, amount, reason)
                    ok = true
                end
            end)
            if ok then return true end
        end
    end

    if Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        if GetResourceState('qb-management') == 'started' then
            local ok = false
            pcall(function()
                local bal = exports['qb-management']:GetAccount(societyName)
                if (tonumber(bal) or 0) >= amount then
                    exports['qb-management']:RemoveMoney(societyName, amount, reason)
                    ok = true
                end
            end)
            if ok then return true end
        end
        if GetResourceState('qb-banking') == 'started' then
            local ok = false
            pcall(function()
                local bal = exports['qb-banking']:GetAccountBalance(societyName)
                if (tonumber(bal) or 0) >= amount then
                    exports['qb-banking']:RemoveMoney(societyName, amount, reason)
                    ok = true
                end
            end)
            if ok then return true end
        end
    end

    return false
end

function ServerBridge.AddSocietyMoney(societyName, amount, reason)
    if not societyName or societyName == '' then return false end
    amount = tonumber(amount) or 0
    if amount <= 0 then return true end
    reason = reason or 'nex_dealerships'

    if Bridge.Framework == 'esx' then
        if GetResourceState('esx_addonaccount') ~= 'started' then return false end
        local ok = false
        pcall(function()
            local acct = exports['esx_addonaccount']:GetAccount('society_'..societyName)
            if acct then acct.addMoney(amount); ok = true end
        end)
        return ok
    end

    if Bridge.Framework == 'qbox' then
        if GetResourceState('qbx_management') == 'started' then
            local ok = pcall(function()
                exports['qbx_management']:AddMoney(societyName, amount, reason)
            end)
            if ok then return true end
        end
    end

    if Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        if GetResourceState('qb-management') == 'started' then
            local ok = pcall(function()
                exports['qb-management']:AddMoney(societyName, amount, reason)
            end)
            if ok then return true end
        end
        if GetResourceState('qb-banking') == 'started' then
            local ok = pcall(function()
                exports['qb-banking']:AddMoney(societyName, amount, reason)
            end)
            if ok then return true end
        end
    end

    return false
end

-- ---------------------------------------------------------------------------
-- Plate generation
-- ---------------------------------------------------------------------------
local function generatePlate()
    local p     = Config.Purchase or {}
    local len   = math.max(2, math.min(8, p.PlateLength or 8))
    local pre   = p.PlatePrefix or ''
    local left  = math.max(0, len - #pre)

    local chars = {}
    for i = 1, left do
        if i <= 3 and #pre == 0 then
            chars[i] = string.char(math.random(65, 90))
        else
            chars[i] = tostring(math.random(0, 9))
        end
    end
    local plate = pre .. table.concat(chars)
    if p.UpperPlate ~= false then plate = plate:upper() end
    return plate
end

local function plateExists(plate)
    if Bridge.Framework == 'esx' then
        return MySQL.scalar.await('SELECT 1 FROM owned_vehicles WHERE plate = ? LIMIT 1', { plate }) ~= nil
    end
    return MySQL.scalar.await('SELECT 1 FROM player_vehicles WHERE plate = ? LIMIT 1', { plate }) ~= nil
end

function ServerBridge.GeneratePlate()
    local fn = Config.PlateFn
    if type(fn) == 'function' then
        local ok, plate = pcall(fn)
        if ok and type(plate) == 'string' and #plate > 0 then return plate end
    end

    if Config.Purchase and Config.Purchase.AllowDuplicate then
        return generatePlate()
    end

    for _ = 1, 5 do
        local plate = generatePlate()
        local ok, exists = pcall(plateExists, plate)
        if not ok or not exists then return plate end
    end
    return generatePlate()
end

-- ---------------------------------------------------------------------------
-- Pricing
-- ---------------------------------------------------------------------------
function ServerBridge.ApplyPricing(basePrice, jobName)
    local p = Config.Purchase or {}
    local discount = (p.DiscountByJob and jobName and p.DiscountByJob[jobName]) or 0
    local tax      = p.TaxPercent or 0

    local afterDiscount = basePrice * (1 - (discount / 100))
    local afterTax      = afterDiscount * (1 + (tax / 100))
    return math.floor(afterTax + 0.5), {
        base       = basePrice,
        discount   = discount,
        taxPercent = tax,
        final      = math.floor(afterTax + 0.5),
    }
end

-- ---------------------------------------------------------------------------
-- Discord webhook
-- ---------------------------------------------------------------------------
function ServerBridge.LogPurchase(src, player, dealershipKey, vehicle, breakdown, plate)
    local logs = Config.Logs or {}
    if not logs.Enabled or not logs.LogPurchases or not logs.Webhook or logs.Webhook == '' then
        return
    end
    local name = GetPlayerName(src) or ('player_'..tostring(src))
    local cid  = ServerBridge.GetIdentifier(player) or 'unknown'
    local body = {
        username   = logs.BotName or 'NEX Dealerships',
        avatar_url = logs.Avatar  or nil,
        embeds = { {
            title  = 'Vehicle Purchase',
            color  = 5763719,
            fields = {
                { name = 'Player',     value = ('%s `%s` (id %d)'):format(name, cid, src), inline = false },
                { name = 'Dealership', value = dealershipKey,                inline = true },
                { name = 'Vehicle',    value = vehicle.name or vehicle.model, inline = true },
                { name = 'Model',      value = vehicle.model,                inline = true },
                { name = 'Plate',      value = plate,                        inline = true },
                { name = 'Base price', value = ('$%s'):format(breakdown.base), inline = true },
                { name = 'Discount',   value = ('%s%%'):format(breakdown.discount), inline = true },
                { name = 'Tax',        value = ('%s%%'):format(breakdown.taxPercent), inline = true },
                { name = 'Final',      value = ('$%s'):format(breakdown.final), inline = false },
            },
            timestamp = os.date('!%Y-%m-%dT%H:%M:%SZ'),
        } }
    }
    PerformHttpRequest(logs.Webhook, function() end, 'POST', json.encode(body), {
        ['Content-Type'] = 'application/json',
    })
end
