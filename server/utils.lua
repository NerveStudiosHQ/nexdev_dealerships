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
        if not _G.MySQL then return nil end
        local money
        pcall(function()
            money = MySQL.scalar.await(
                'SELECT money FROM addon_account_data WHERE account_name = ?',
                { 'society_'..societyName }
            )
        end)
        if money == nil then return nil end
        return tonumber(money) or 0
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
        if not _G.MySQL then return false end
        local ok = false
        pcall(function()
            -- Conditional UPDATE: only subtracts when funds are sufficient,
            -- so we never overdraw into the negative.
            local affected = MySQL.update.await(
                'UPDATE addon_account_data SET money = money - ? WHERE account_name = ? AND money >= ?',
                { amount, 'society_'..societyName, amount }
            )
            ok = (tonumber(affected) or 0) > 0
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
        if not _G.MySQL then return false end
        local ok = pcall(function()
            MySQL.update.await(
                'UPDATE addon_account_data SET money = money + ? WHERE account_name = ?',
                { amount, 'society_'..societyName }
            )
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
-- Owner revenue split
--
-- When a sale completes, pay Config.Purchase.OwnerSplitPercent of the gross
-- to the dealership's DB-assigned owner (set via /dealershipadmin -> Set
-- Owner) and return the remainder so the caller can deposit it into the
-- society / dealership-balance account as before.
--
--   * Owner is resolved from NexManagement.OwnershipFor(key).OwnerIdentifier
--     (the job/grade ownership shorthand is intentionally ignored here — only
--     a specific assigned player gets the personal cut).
--   * If the owner is online we credit their bank via ServerBridge.AddMoney.
--   * If offline we write straight to the framework's player-money column
--     (ESX users.accounts.bank / QB players.money.bank) so the money is
--     waiting on next login.
--   * No assigned owner -> 100% returned to the caller untouched.
-- ---------------------------------------------------------------------------
local function payOwnerOffline(identifier, amount)
    if not _G.MySQL then return false end
    if not identifier or identifier == '' or amount <= 0 then return false end
    if Bridge.Framework == 'esx' then
        local ok = pcall(function()
            MySQL.update.await(
                [[UPDATE users
                  SET accounts = JSON_SET(
                      accounts,
                      '$.bank',
                      CAST(JSON_UNQUOTE(JSON_EXTRACT(accounts, '$.bank')) AS SIGNED) + ?
                  )
                  WHERE identifier = ?]],
                { amount, identifier }
            )
        end)
        return ok
    elseif Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        local ok = pcall(function()
            MySQL.update.await(
                [[UPDATE players
                  SET money = JSON_SET(
                      money,
                      '$.bank',
                      CAST(JSON_UNQUOTE(JSON_EXTRACT(money, '$.bank')) AS SIGNED) + ?
                  )
                  WHERE citizenid = ?]],
                { amount, identifier }
            )
        end)
        return ok
    end
    return false
end

local function payOwnerShare(ownerIdentifier, share, reason)
    if share <= 0 or not ownerIdentifier or ownerIdentifier == '' then return false end
    local onlineSrc
    if NexFinance and NexFinance.OnlineSourceFor then
        onlineSrc = NexFinance.OnlineSourceFor(ownerIdentifier)
    end
    if onlineSrc then
        local player = ServerBridge.GetPlayer(onlineSrc)
        if player and ServerBridge.AddMoney(player, 'bank', share, reason) == true then
            pcall(function()
                Bridge.NotifyServer(onlineSrc,
                    (_L and _L('success')) or 'Success',
                    ('Dealership owner share: $%s'):format(share), 'success')
            end)
            return true
        end
    end
    return payOwnerOffline(ownerIdentifier, share)
end

local function resolveDealershipSociety(d)
    if not d then return nil end
    if type(d.Society) == 'string' and d.Society ~= '' then return d.Society end
    if type(d.Owner)   == 'string' and d.Owner   ~= '' then return d.Owner end
    if type(d.Owner)   == 'table'  and d.Owner[1]      then return tostring(d.Owner[1]) end
    if type(d.Ownership) == 'table' and d.Ownership.OwnerJob then return d.Ownership.OwnerJob end
    return nil
end

-- Internal counter on nex_dealership_settings.bank_balance. Fallback so the
-- business share stays visible in the management dashboard when no society
-- account is reachable.
local function creditInternalBalance(key, amount)
    if not _G.MySQL or not key or amount <= 0 then return false end
    return pcall(function()
        MySQL.query.await(
            'INSERT INTO nex_dealership_settings (dealership_key, bank_balance, updated_at) VALUES (?, ?, ?) '
            ..'ON DUPLICATE KEY UPDATE bank_balance = bank_balance + VALUES(bank_balance), updated_at = VALUES(updated_at)',
            { key, amount, os.time() }
        )
    end)
end

local function depositBusinessShare(dealershipKey, dealership, amount, reason)
    if amount <= 0 then return true end
    local society = resolveDealershipSociety(dealership)
    if society and ServerBridge.AddSocietyMoney
       and ServerBridge.AddSocietyMoney(society, amount, reason or 'dealership-sale') then
        return true
    end
    return creditInternalBalance(dealershipKey, amount)
end

function ServerBridge.SettleDealershipRevenue(dealershipKey, gross, reason)
    gross = math.floor(tonumber(gross) or 0)
    if gross <= 0 then return 0 end

    local pCfg = (Config and Config.Purchase) or {}
    local pct  = tonumber(pCfg.OwnerSplitPercent)
    if pct == nil then pct = 30 end
    if pct < 0   then pct = 0   end
    if pct > 100 then pct = 100 end

    local d = Config.Dealerships and Config.Dealerships[dealershipKey]

    local ownerIdentifier
    if NexManagement and NexManagement.OwnershipFor then
        local own = NexManagement.OwnershipFor(dealershipKey, d)
        if own and own.Type == 'owned' and own.OwnerIdentifier and own.OwnerIdentifier ~= '' then
            ownerIdentifier = own.OwnerIdentifier
        end
    end

    local ownerShare = (ownerIdentifier and pct > 0) and math.floor(gross * (pct / 100)) or 0
    local businessShare = gross - ownerShare

    if ownerShare > 0 then
        if not payOwnerShare(ownerIdentifier, ownerShare, reason or 'dealership-owner-share') then
            -- Couldn't reach the owner: fold their share back into business.
            businessShare = gross
        end
    end

    depositBusinessShare(dealershipKey, d, businessShare, reason or 'dealership-sale')
    return businessShare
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
