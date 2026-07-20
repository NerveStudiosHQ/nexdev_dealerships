--[[
    nexdev_dealerships - server/directsales.lua

    Employee-mediated sale flow:
      1. Employee picks a model + customer (nearby player) via the NUI
      2. Server creates a pending offer with a configurable timeout
      3. Customer's client receives a prompt; they Accept or Decline
      4. On Accept the standard purchase flow runs as if the customer
         clicked Buy themselves; commission is paid out to the employee
         from the sale total before the rest hits the dealership balance.

    Pending offers live in memory only (lost on restart, by design — the
    customer should accept within Config.DirectSales.PromptTimeoutSecs).
]]

NexDirectSales = NexDirectSales or {}

local function dsc()
    return Config and Config.DirectSales or {}
end

local function isEnabled()
    return dsc() and dsc().Enabled ~= false
end

local function isOwned(key)
    if not NexManagement or not NexManagement.OwnershipFor then return false end
    local d = Config.Dealerships and Config.Dealerships[key]
    local own = NexManagement.OwnershipFor(key, d)
    return own.Type == 'owned'
end

local function isEmployeeOf(src, key)
    if NexEmployees and NexEmployees.RoleOf then
        return NexEmployees.RoleOf(src, key) ~= nil
    end
    return false
end

-- offerId -> {
--   employeeSrc, customerSrc, dealershipKey, model, account, kind, term,
--   placedAt, expiresAt
-- }
local PENDING = {}
local NEXT_ID = 0
local function nextId() NEXT_ID = NEXT_ID + 1 return NEXT_ID end

local function distSrc(a, b)
    if not a or not b then return math.huge end
    local pa = GetPlayerPed(a)
    local pb = GetPlayerPed(b)
    if not pa or not pb or pa == 0 or pb == 0 then return math.huge end
    local ca = GetEntityCoords(pa)
    local cb = GetEntityCoords(pb)
    return #(ca - cb)
end

-- ---------------------------------------------------------------------------
-- Cross-framework online customer list (mirrors what the admin Set Owner
-- modal uses, but filtered to players within MaxNearbyDistance of the
-- employee).
-- ---------------------------------------------------------------------------
local function nearbyCustomers(employeeSrc)
    local maxD = tonumber(dsc().MaxNearbyDistance) or 5.0
    local out = {}

    if Bridge.Framework == 'esx' then
        local players = Bridge.Core and Bridge.Core.GetExtendedPlayers and Bridge.Core.GetExtendedPlayers() or {}
        for _, p in pairs(players) do
            if p.source ~= employeeSrc and distSrc(employeeSrc, p.source) <= maxD then
                local id   = (p.getIdentifier and p:getIdentifier()) or p.identifier
                local name = (p.getName and p:getName()) or GetPlayerName(p.source)
                out[#out + 1] = { source = p.source, identifier = id, name = name }
            end
        end
    elseif Bridge.Framework == 'qb' then
        local players = Bridge.Core.Functions.GetQBPlayers()
        for src, p in pairs(players) do
            local s = tonumber(src) or src
            if s ~= employeeSrc and distSrc(employeeSrc, s) <= maxD then
                local pd = p.PlayerData
                local name = (pd and pd.charinfo and (tostring(pd.charinfo.firstname or '') .. ' ' .. tostring(pd.charinfo.lastname or '')))
                          or GetPlayerName(s)
                out[#out + 1] = { source = s, identifier = pd and pd.citizenid or '', name = name }
            end
        end
    elseif Bridge.Framework == 'qbox' then
        for _, srcStr in ipairs(GetPlayers()) do
            local s = tonumber(srcStr)
            if s ~= employeeSrc and distSrc(employeeSrc, s) <= maxD then
                local p = exports.qbx_core:GetPlayer(s)
                local pd = p and p.PlayerData
                local name = (pd and pd.charinfo and (tostring(pd.charinfo.firstname or '') .. ' ' .. tostring(pd.charinfo.lastname or '')))
                          or GetPlayerName(s)
                out[#out + 1] = { source = s, identifier = pd and pd.citizenid or '', name = name }
            end
        end
    end

    table.sort(out, function(a, b) return (a.name or '') < (b.name or '') end)
    return out
end

-- ---------------------------------------------------------------------------
-- ox_lib callbacks
-- ---------------------------------------------------------------------------
lib.callback.register('nexdev_dealerships:directsales:nearby', function(src, key)
    if not isEnabled() then return {} end
    if not isOwned(key) then return {} end
    if not isEmployeeOf(src, key) then return {} end
    return nearbyCustomers(src)
end)

lib.callback.register('nexdev_dealerships:directsales:offer', function(src, key, customerSrc, model, account, kind, term)
    if not isEnabled() then return false, 'disabled' end
    if not isOwned(key) then return false, 'self-service lot' end
    if not isEmployeeOf(src, key) then return false, 'not an employee' end

    -- Make sure the customer is still nearby + free
    if distSrc(src, customerSrc) > (tonumber(dsc().MaxNearbyDistance) or 5.0) then
        return false, 'customer too far'
    end
    for _, o in pairs(PENDING) do
        if o.customerSrc == customerSrc then return false, 'customer has a pending offer' end
    end

    local id = nextId()
    PENDING[id] = {
        employeeSrc   = src,
        customerSrc   = customerSrc,
        dealershipKey = key,
        model         = model,
        account       = (account == 'cash') and 'cash' or 'bank',
        kind          = (kind == 'finance' and dsc().AllowFinancePath ~= false) and 'finance' or 'full',
        term          = tonumber(term),
        placedAt      = os.time(),
        expiresAt     = os.time() + (tonumber(dsc().PromptTimeoutSecs) or 30),
    }

    -- Notify customer
    TriggerClientEvent('nexdev_dealerships:directsales:incoming', customerSrc, {
        id            = id,
        dealershipKey = key,
        model         = model,
        kind          = PENDING[id].kind,
        account       = PENDING[id].account,
        timeoutSecs   = PENDING[id].expiresAt - os.time(),
    })

    -- Auto-expire
    SetTimeout((PENDING[id].expiresAt - os.time()) * 1000 + 500, function()
        if PENDING[id] then
            TriggerClientEvent('nexdev_dealerships:directsales:cancelled', PENDING[id].customerSrc, id)
            TriggerClientEvent('nexdev_dealerships:directsales:cancelled', PENDING[id].employeeSrc, id)
            PENDING[id] = nil
        end
    end)
    return true, id
end)

lib.callback.register('nexdev_dealerships:directsales:respond', function(src, id, accept)
    local offer = PENDING[id]
    if not offer or offer.customerSrc ~= src then return false end

    if not accept then
        TriggerClientEvent('nexdev_dealerships:directsales:cancelled', offer.employeeSrc, id)
        PENDING[id] = nil
        return true
    end

    -- Run the standard purchase callback as if the customer initiated it.
    -- This re-uses every check (job/category/funds/stock/per-vehicle list).
    local ok = lib.callback.await(
        'nexdev_dealerships:purchase', false,
        offer.dealershipKey, offer.model, offer.account, offer.kind, offer.term
    )
    if ok then
        -- Commission payout to the employee.
        if NexEmployees and NexEmployees.CommissionFor then
            local employeePlayer = ServerBridge.GetPlayer(offer.employeeSrc)
            local employeeId     = employeePlayer and ServerBridge.GetIdentifier(employeePlayer)
            local pct            = NexEmployees.CommissionFor(offer.dealershipKey, employeeId)
            if pct > 0 then
                local v = Vehicles and Vehicles[offer.model]
                local base = v and tonumber(v.price) or 0
                local payout = math.floor(base * (pct / 100))
                if payout > 0 and employeePlayer then
                    ServerBridge.AddMoney(employeePlayer, 'bank', payout, 'dealership-commission')
                    Bridge.NotifyServer(offer.employeeSrc, L('notify.success'),
                        L('direct_sales.commission', payout), 'success')
                end
            end
        end
        TriggerClientEvent('nexdev_dealerships:directsales:completed', offer.employeeSrc, id)
    else
        TriggerClientEvent('nexdev_dealerships:directsales:cancelled', offer.employeeSrc, id)
    end
    PENDING[id] = nil
    return ok and true or false
end)
