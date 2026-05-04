--[[
    nex_dealerships
    NEX Development | DONK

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

local function purchase(src, dealershipKey, model, account)
    local dealership = Config.Dealerships[dealershipKey]
    if not dealership then return false, 'unknown dealership' end

    local pCfg = Config.Purchase or {}
    if account == 'cash' and pCfg.AllowCash == false then return false, 'cash disabled' end
    if account == 'bank' and pCfg.AllowBank == false then return false, 'bank disabled' end
    if account ~= 'cash' and account ~= 'bank' then return false, 'invalid account' end

    local vehicle = lookupVehicle(model)
    if not vehicle then return false, 'unknown vehicle' end
    if not dealership.Categories[vehicle.category] then return false, 'vehicle not sold here' end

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

    -- Pricing: tax + per-job discount
    local price, breakdown = ServerBridge.ApplyPricing(math.floor(vehicle.price or 0), pjob.name)

    if ServerBridge.GetMoney(player, account) < price then
        Bridge.NotifyServer(src, _L('error'), _L('not_enough_money'), 'error')
        return false, 'broke'
    end

    if not ServerBridge.RemoveMoney(player, account, price, 'dealership-purchase') then
        return false, 'transaction failed'
    end

    -- Pay into society if configured
    if pCfg.SocietyPayout and dealership.Society and dealership.Society ~= '' then
        if Bridge.Framework == 'esx' and exports['esx_addonaccount'] then
            local acct = exports['esx_addonaccount']:GetAccount('society_'..dealership.Society)
            if acct then acct.addMoney(price) end
        elseif Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
            -- qb-management style (best-effort)
            pcall(function()
                exports['qb-management']:AddMoney(dealership.Society, price)
            end)
        end
    end

    local plate = ServerBridge.GeneratePlate()
    local ok = NexGarage.Give(src, player, vehicle.model, plate, dealership)
    if not ok then
        ServerBridge.AddMoney(player, account, price, 'dealership-refund')
        return false, 'database error'
    end

    Bridge.NotifyServer(src, _L('success'),
        ('Purchased %s for $%s'):format(vehicle.name or vehicle.model, price), 'success')

    TriggerClientEvent('nex_dealerships:spawnPurchased', src, vehicle.model, plate, dealershipKey)

    -- Discord log (best-effort)
    pcall(ServerBridge.LogPurchase, src, player, dealershipKey, vehicle, breakdown, plate)
    return true
end

lib.callback.register('nex_dealerships:purchase', function(src, dealershipKey, model, account)
    return purchase(src, dealershipKey, model, account)
end)

-- wasabi_carlock's GiveKey is a SERVER export (takes the source as the first
-- arg). The client triggers this event to hop the keys hand-off over.
RegisterNetEvent('nex_dealerships:keys:wasabi', function(plate)
    local src = source
    if not plate or plate == '' then return end
    pcall(function()
        exports.wasabi_carlock:GiveKey(src, plate)
    end)
end)
