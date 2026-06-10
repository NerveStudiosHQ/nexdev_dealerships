--[[
    nex_dealerships

    Server side. Validates vehicle purchases against the shared catalog and
    the dealership's allowed categories, charges the player, inserts the
    new vehicle into the framework's persistent store, optionally pays the
    dealership's society account, and logs the event when configured.
]]

local function lookupVehicle(model)
    if not model then return nil end
    if Vehicles[model] then return Vehicles[model] end
    for _, v in pairs(Vehicles) do
        if v.model == model then return v end
    end
    return nil
end

-- Accept Categories as either an array form or the legacy map form.
local function dealershipAllowsCategory(dealership, category)
    local cats = dealership and dealership.Categories
    if type(cats) ~= 'table' or not category then return false end
    if cats[1] ~= nil then
        for _, c in ipairs(cats) do if c == category then return true end end
        return false
    end
    return cats[category] == true
end

-- Sanitise a player-supplied colour blob to a {r,g,b} table of bytes, or nil.
-- We never trust the client past this point.
local function sanitiseRGB(rgb)
    if type(rgb) ~= 'table' then return nil end
    local r = tonumber(rgb[1] or rgb.r)
    local g = tonumber(rgb[2] or rgb.g)
    local b = tonumber(rgb[3] or rgb.b)
    if not r or not g or not b then return nil end
    r = math.max(0, math.min(255, math.floor(r)))
    g = math.max(0, math.min(255, math.floor(g)))
    b = math.max(0, math.min(255, math.floor(b)))
    return { r, g, b }
end

-- account: 'cash' | 'bank'
-- kind:    'full' (default) | 'finance'
-- term:    only used when kind = 'finance'
-- rgb:     { r, g, b } picked in the UI, or nil
local function purchase(src, dealershipKey, model, account, kind, term, rgb)
    kind = kind or 'full'
    rgb  = sanitiseRGB(rgb)
    local dealership = Config.Dealerships[dealershipKey]
    if not dealership then return false, 'unknown dealership' end

    local pCfg = Config.Purchase or {}
    if account == 'cash' and pCfg.AllowCash == false then return false, 'cash disabled' end
    if account == 'bank' and pCfg.AllowBank == false then return false, 'bank disabled' end
    if account ~= 'cash' and account ~= 'bank' then return false, 'invalid account' end

    local vehicle = lookupVehicle(model)
    if not vehicle then return false, 'unknown vehicle' end
    if not dealershipAllowsCategory(dealership, vehicle.category) then return false, 'vehicle not sold here' end

    -- Per-vehicle dealership allowlist (set via /dealershipadmin). If
    -- present and non-empty, the buying lot must appear in it.
    if type(vehicle.dealerships) == 'table' and #vehicle.dealerships > 0 then
        local allowed = false
        for _, k in ipairs(vehicle.dealerships) do
            if k == dealershipKey then allowed = true break end
        end
        if not allowed then return false, 'vehicle restricted to other dealerships' end
    end

    -- Game-build gate. Refuse vehicles the server's enforced build can't spawn
    -- so a player can never buy a car that won't exist for them. `Mode='badge'`
    -- opts out (label-only); direct sales route through this callback too, so
    -- they're covered. `vehicle.supported` is stamped at catalog build time.
    local gb = Config.GameBuild or {}
    if gb.Enabled ~= false and gb.Mode ~= 'badge' and vehicle.supported == false then
        Bridge.NotifyServer(src, _L('error') or 'Error',
            ('That vehicle needs game build %d — this server runs %d.'):format(
                vehicle.minBuild or 0, (NexBuilds and NexBuilds.ServerBuild()) or 0), 'error')
        return false, 'unsupported game build'
    end

    local player = ServerBridge.GetPlayer(src)
    if not player then return false, 'player not found' end

    -- Job + grade gate (server-side enforcement, not just client-side hide)
    local pjob = ServerBridge.GetJobData(player)
    if not Bridge.JobAllowed(dealership.Job, pjob.name, pjob.grade, dealership.Grade or 0) then
        return false, 'not allowed at this dealership'
    end

    -- Optional CanPurchase hook (last word - lets servers refuse for any reason)
    local hook = Config.CanPurchaseFn
    if type(hook) == 'function' then
        local ok, reason = hook(src, dealershipKey, vehicle)
        if ok == false then return false, reason or 'denied' end
    end

    -- Stock gate (owned dealerships, configurable). Returns infinity when
    -- stock isn't enforced for this lot, so a normal sale is unaffected.
    if NexStock and NexStock.Available(dealershipKey, vehicle.model) <= 0 then
        Bridge.NotifyServer(src, _L('error') or 'Error', 'Out of stock at this dealership.', 'error')
        return false, 'out of stock'
    end

    -- Per-dealership price override (Stock.price_override). Falls back to
    -- catalog price when no override is set.
    local effectivePrice = vehicle.price or 0
    if NexStock and NexStock.PriceFor then
        effectivePrice = NexStock.PriceFor(dealershipKey, vehicle.model, effectivePrice)
    end

    -- Pricing: tax + per-job discount on top of the effective price.
    local price, breakdown = ServerBridge.ApplyPricing(math.floor(effectivePrice or 0), pjob.name)

    -- ── Financed purchase branch ───────────────────────────────────────────
    if kind == 'finance' then
        if not (Config.Financing and Config.Financing.Enabled and Config.Financing.AllowFinance) then
            return false, _L('finance_disabled')
        end
        if Bridge.Framework == 'standalone' then
            return false, _L('finance_unavailable')
        end
        return NexFinance.CreateLoan({
            src = src, player = player, vehicle = vehicle,
            dealershipKey = dealershipKey, account = account,
            term = term, price = price, rgb = rgb,
        })
    end

    -- ── Pay-in-full branch (original flow) ─────────────────────────────────
    if ServerBridge.GetMoney(player, account) < price then
        Bridge.NotifyServer(src, _L('error'), _L('not_enough_money'), 'error')
        return false, 'broke'
    end

    if not ServerBridge.RemoveMoney(player, account, price, 'dealership-purchase') then
        return false, 'transaction failed'
    end

    -- Settle the sale: pay the owner Config.Purchase.OwnerSplitPercent of the
    -- gross (default 30%) and deposit the remainder into the dealership's
    -- society account, falling back to the internal bank_balance counter so
    -- it stays visible in the management dashboard.
    if ServerBridge.SettleDealershipRevenue then
        ServerBridge.SettleDealershipRevenue(dealershipKey, price, 'dealership-sale')
    end

    local plate = ServerBridge.GeneratePlate()
    local ok = NexGarage.Give(src, player, vehicle.model, plate, dealership, { rgb = rgb })
    if not ok then
        ServerBridge.AddMoney(player, account, price, 'dealership-refund')
        return false, 'database error'
    end

    -- Decrement stock on the lot (no-op when stock isn't enforced).
    if NexStock and NexStock.Decrement then
        NexStock.Decrement(dealershipKey, vehicle.model, 1)
    end

    Bridge.NotifyServer(src, _L('success'),
        ('Purchased %s for $%s'):format(vehicle.name or vehicle.model, price), 'success')

    TriggerClientEvent('nex_dealerships:spawnPurchased', src, vehicle.model, plate, dealershipKey, rgb)

    -- Discord log (best-effort)
    pcall(ServerBridge.LogPurchase, src, player, dealershipKey, vehicle, breakdown, plate)

    -- nex_dealership_sales log (best-effort; same table the management dashboard reads)
    if NexFinance and NexFinance.LogSale then
        pcall(NexFinance.LogSale, {
            identifier    = ServerBridge.GetIdentifier(player) or 'unknown',
            playerName    = GetPlayerName(src),
            dealershipKey = dealershipKey,
            model         = vehicle.model,
            vehicleName   = vehicle.name,
            plate         = plate,
            basePrice     = breakdown.base,
            finalPrice    = price,
            paymentKind   = 'full',
            account       = account,
        })
    end
    return true
end

lib.callback.register('nex_dealerships:purchase', function(src, dealershipKey, model, account, kind, term, rgb)
    return purchase(src, dealershipKey, model, account, kind, term, rgb)
end)

-- ── Vehicle-keys server dispatcher ──────────────────────────────────────────
-- Several key scripts only expose their give-keys API as a SERVER export
-- (wasabi_carlock, jaksam's vehicles_keys, MrNewbVehicleKeys, qbx_vehiclekeys,
-- Renewed-Vehiclekeys). integrations/keys.lua hops those hand-offs over here.
--
-- Because any client can fire a net event, the plate is validated first:
-- a test-drive grant must use the configured temp plate, and a purchase
-- grant must reference a vehicle the caller actually owns in the DB (the
-- row is inserted before the spawn event reaches the client, so a real
-- buyer always passes). Operators using Config.GiveVehicleFn persist to
-- their own store, so the DB check is skipped for them.

local function plateBelongsTo(src, plate)
    if not _G.MySQL then return true end   -- no DB to check against
    local player = ServerBridge.GetPlayer(src)
    if not player then return false end

    if Bridge.Framework == 'esx' then
        local id = (player.getIdentifier and player:getIdentifier()) or player.identifier
        if not id then return false end
        local ok, hit = pcall(function()
            return MySQL.scalar.await(
                'SELECT 1 FROM owned_vehicles WHERE plate = ? AND owner = ?', { plate, id })
        end)
        return ok and hit ~= nil
    end

    local citizenid = player.PlayerData and player.PlayerData.citizenid
    if not citizenid then return false end
    local ok, hit = pcall(function()
        return MySQL.scalar.await(
            'SELECT 1 FROM player_vehicles WHERE plate = ? AND citizenid = ?', { plate, citizenid })
    end)
    return ok and hit ~= nil
end

RegisterNetEvent('nex_dealerships:keys:give', function(data)
    local src = source
    if type(data) ~= 'table' then return end

    local plate = data.plate
    if type(plate) ~= 'string' or plate == '' or #plate > 16 then return end
    local kind = data.kind == 'testdrive' and 'testdrive' or 'purchase'

    if kind == 'testdrive' then
        local temp = (Config.TestDrive and Config.TestDrive.TempPlate) or 'TESTDRV'
        if plate ~= temp then return end
    elseif type(Config.GiveVehicleFn) ~= 'function' and not plateBelongsTo(src, plate) then
        return
    end

    local system = data.system
    if system == 'wasabi_carlock' and GetResourceState('wasabi_carlock') == 'started' then
        pcall(function() exports.wasabi_carlock:GiveKey(src, plate) end)

    elseif system == 'jaksam' and GetResourceState('vehicles_keys') == 'started' then
        pcall(function()
            exports['vehicles_keys']:giveVehicleKeysToPlayerId(
                src, plate, kind == 'testdrive' and 'temporary' or 'owned')
        end)

    elseif system == 'mrnewb' and GetResourceState('MrNewbVehicleKeys') == 'started' then
        pcall(function() exports.MrNewbVehicleKeys:GiveKeysByPlate(src, plate) end)

    elseif system == 'renewed' and GetResourceState('Renewed-Vehiclekeys') == 'started' then
        pcall(function() exports['Renewed-Vehiclekeys']:addKey(src, plate) end)

    elseif system == 'qbx_vehiclekeys' and GetResourceState('qbx_vehiclekeys') == 'started' then
        local netId = tonumber(data.netId)
        local veh = netId and NetworkGetEntityFromNetworkId(netId) or 0
        if veh ~= 0 and DoesEntityExist(veh) then
            pcall(function() exports.qbx_vehiclekeys:GiveKeys(src, veh) end)
        end
    end
end)

-- Back-compat alias: older copies of the user-editable integrations/keys.lua
-- fired this wasabi-specific event. Same validation path as above.
RegisterNetEvent('nex_dealerships:keys:wasabi', function(plate)
    local src = source
    if type(plate) ~= 'string' or plate == '' or #plate > 16 then return end
    local temp = (Config.TestDrive and Config.TestDrive.TempPlate) or 'TESTDRV'
    if plate ~= temp
        and type(Config.GiveVehicleFn) ~= 'function'
        and not plateBelongsTo(src, plate) then return end
    pcall(function()
        exports.wasabi_carlock:GiveKey(src, plate)
    end)
end)
