--[[
    nex_dealerships - server/sellvehicle.lua

    Players can sell an owned vehicle back to a dealership for a percentage
    of its catalog price (Config.SellVehicle.BuybackPercent). The vehicle
    row in owned_vehicles / player_vehicles is deleted, the cash hits the
    player's chosen account, and the dealership's stock of that model goes
    up by 1 (if Config.Stock is enabled).

    Triggered by the /sellvehicle command (registered via lib.addCommand).
]]

NexSellVehicle = NexSellVehicle or {}

local function svc()
    return Config and Config.SellVehicle or {}
end

local function isEnabled()
    return svc() and svc().Enabled ~= false
end

local function buybackPriceFor(vehicle)
    local base = (vehicle and tonumber(vehicle.price)) or 0
    local pct  = tonumber(svc().BuybackPercent) or 40
    return math.max(0, math.floor(base * (pct / 100)))
end

local function isOwned(key)
    if not NexManagement or not NexManagement.OwnershipFor then return false end
    local d = Config.Dealerships and Config.Dealerships[key]
    local own = NexManagement.OwnershipFor(key, d)
    return own.Type == 'owned'
end

-- ---------------------------------------------------------------------------
-- Lookups against the player's vehicles table (cross-framework).
-- Returns an array of { plate, model, name, brand, category, price, buyback }
-- ---------------------------------------------------------------------------
local function listPlayerVehicles(player)
    if not _G.MySQL or not player then return {} end

    local rows = {}
    if Bridge.Framework == 'esx' then
        local id = (player.getIdentifier and player:getIdentifier()) or player.identifier
        if not id then return {} end
        pcall(function()
            local raw = MySQL.query.await(
                'SELECT plate, vehicle FROM owned_vehicles WHERE owner = ?', { id }
            ) or {}
            for _, r in ipairs(raw) do
                local ok, decoded = pcall(json.decode, r.vehicle)
                local model
                if ok and type(decoded) == 'table' then
                    model = decoded.model or decoded.modelName
                end
                if model then
                    rows[#rows + 1] = { plate = r.plate, model = tostring(model) }
                end
            end
        end)
    else  -- qb / qbox
        local citizenid = player.PlayerData and player.PlayerData.citizenid
        if not citizenid then return {} end
        pcall(function()
            rows = MySQL.query.await(
                'SELECT plate, vehicle AS model FROM player_vehicles WHERE citizenid = ?',
                { citizenid }
            ) or {}
        end)
    end

    -- Decorate with catalog metadata + buyback price.
    local out = {}
    for _, r in ipairs(rows) do
        local v = Vehicles and Vehicles[r.model]
        if v then
            out[#out + 1] = {
                plate    = r.plate,
                model    = r.model,
                name     = v.name,
                brand    = v.brand,
                category = v.category,
                price    = v.price,
                buyback  = buybackPriceFor(v),
            }
        end
    end
    return out
end

local function deleteVehicleRow(player, plate)
    if not _G.MySQL then return false end
    if Bridge.Framework == 'esx' then
        return pcall(function()
            MySQL.query.await('DELETE FROM owned_vehicles WHERE plate = ?', { plate })
        end)
    end
    return pcall(function()
        MySQL.query.await('DELETE FROM player_vehicles WHERE plate = ?', { plate })
    end)
end

-- ---------------------------------------------------------------------------
-- ox_lib callbacks
-- ---------------------------------------------------------------------------
lib.callback.register('nex_dealerships:sell:list', function(src)
    if not isEnabled() then return { enabled = false, vehicles = {}, dealerships = {} } end
    local player = ServerBridge.GetPlayer(src)
    if not player then return { enabled = true, vehicles = {}, dealerships = {} } end

    local vehicles = listPlayerVehicles(player)

    -- Available dealerships (filter to owned-only if configured).
    local dealerships = {}
    for k, d in pairs(Config.Dealerships or {}) do
        local include = true
        if svc().OnlyOwnedDealership then include = isOwned(k) end
        if include then
            dealerships[#dealerships + 1] = {
                key  = k,
                name = (d.Blip and d.Blip.Name) or k,
                type = isOwned(k) and 'owned' or 'self-service',
            }
        end
    end
    table.sort(dealerships, function(a, b) return a.key < b.key end)

    return {
        enabled        = true,
        vehicles       = vehicles,
        dealerships    = dealerships,
        buybackPercent = tonumber(svc().BuybackPercent) or 40,
        buybackAccount = svc().BuybackAccount or 'bank',
    }
end)

lib.callback.register('nex_dealerships:sell:confirm', function(src, dealershipKey, plate)
    if not isEnabled() then return false end
    if type(plate) ~= 'string' or plate == '' then return false end

    local player = ServerBridge.GetPlayer(src)
    if not player then return false end

    -- Verify the vehicle belongs to the caller.
    local mine = listPlayerVehicles(player)
    local target
    for _, v in ipairs(mine) do
        if v.plate == plate then target = v break end
    end
    if not target then return false end

    -- Verify the destination dealership exists + accepts buybacks.
    local d = Config.Dealerships and Config.Dealerships[dealershipKey]
    if not d then return false end
    if svc().OnlyOwnedDealership and not isOwned(dealershipKey) then return false end

    local payout  = target.buyback or 0
    local account = svc().BuybackAccount or 'bank'

    -- Pay player + delete vehicle row + bump stock.
    local ok = deleteVehicleRow(player, plate)
    if not ok then return false end

    -- Drop the sold car from cache-based garages (ZSX_Garages) so it no longer
    -- shows in the player's garage.
    if NexGarage and NexGarage.Refresh then NexGarage.Refresh(src) end

    if payout > 0 then
        ServerBridge.AddMoney(player, account, payout, 'dealership-buyback')
    end
    if (svc().AddToStock ~= false) and NexStock and NexStock.Increment then
        NexStock.Increment(dealershipKey, target.model, 1)
    end

    Bridge.NotifyServer(src, _L('success') or 'Success',
        ('Sold %s for $%s'):format(target.name or target.model, payout), 'success')

    -- Log the buyback as a "sale" in reverse for the management Sales tab.
    if NexFinance and NexFinance.LogSale then
        pcall(NexFinance.LogSale, {
            identifier    = ServerBridge.GetIdentifier(player) or 'unknown',
            playerName    = GetPlayerName(src),
            dealershipKey = dealershipKey,
            model         = target.model,
            vehicleName   = target.name,
            plate         = plate,
            basePrice     = target.price,
            finalPrice    = -payout,            -- negative = money OUT of dealership
            paymentKind   = 'buyback',
            account       = account,
        })
    end
    return true
end)

-- ---------------------------------------------------------------------------
-- /sellvehicle command (configurable name)
-- ---------------------------------------------------------------------------
lib.addCommand((svc() and svc().Command) or 'sellvehicle', {
    help = 'Open the sell-vehicle menu',
}, function(source)
    if not isEnabled() then
        Bridge.NotifyServer(source, 'Info', 'Vehicle buybacks are disabled.', 'inform')
        return
    end
    TriggerClientEvent('nex_dealerships:sell:open', source)
end)
