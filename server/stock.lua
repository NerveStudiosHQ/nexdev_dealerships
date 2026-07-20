--[[
    nexdev_dealerships - server/stock.lua

    Per-dealership inventory + restock order queue.

      * Stock rows live in `nexdev_dealership_stock` (PK = dealership_key + model).
        Manual stock edits are gated to server admins; owners cannot fabricate
        inventory — they have to place a restock order.
      * Restock orders live in `nexdev_dealership_orders`. Owners place an order;
        cost is debited from the dealership's society/job account (esx_addonaccount,
        qb-management, qbx_management, qb-banking) with a fall-back to the
        internal nexdev_dealership_settings.bank_balance counter when no society
        integration is reachable. A background scheduler thread fulfills orders
        whose delivery time has elapsed (incrementing stock + marking fulfilled).
      * NexStock.Available(key, model)            -> n
      * NexStock.Decrement(key, model, by)        -> bool
      * NexStock.PriceFor(key, model, basePrice)  -> overridden price
        (used by the purchase flow to gate sales + apply per-dealership pricing)
]]

NexStock = NexStock or {}

local function sc()
    return Config and Config.Stock or {}
end

local function isEnabled()
    return sc() and sc().Enabled ~= false
end

local function isOwned(key)
    if not NexManagement or not NexManagement.OwnershipFor then return false end
    local d = Config.Dealerships and Config.Dealerships[key]
    local own = NexManagement.OwnershipFor(key, d)
    return own.Type == 'owned'
end

local function applies(key)
    if not isEnabled() then return false end
    if isOwned(key) then return sc().EnforceOnOwned ~= false end
    return sc().EnforceOnPublic == true
end

-- ---------------------------------------------------------------------------
-- Stock query / mutation
-- ---------------------------------------------------------------------------
local function fetchStockRow(key, model)
    if not _G.MySQL then return nil end
    local row
    pcall(function()
        row = MySQL.single.await(
            'SELECT stock, price_override FROM nexdev_dealership_stock WHERE dealership_key = ? AND model = ?',
            { key, model }
        )
    end)
    return row
end

function NexStock.Available(key, model)
    if not applies(key) then return math.huge end
    local row = fetchStockRow(key, model)
    return row and tonumber(row.stock) or 0
end

function NexStock.PriceFor(key, model, basePrice)
    local row = fetchStockRow(key, model)
    if row and row.price_override then
        local n = tonumber(row.price_override)
        if n and n > 0 then return n end
    end
    return basePrice
end

function NexStock.Decrement(key, model, by)
    if not applies(key) then return true end
    if not _G.MySQL then return false end
    by = tonumber(by) or 1
    local ok = pcall(function()
        MySQL.query.await([[
            UPDATE nexdev_dealership_stock SET stock = GREATEST(stock - ?, 0), updated_at = ?
            WHERE dealership_key = ? AND model = ? AND stock >= ?
        ]], { by, os.time(), key, model, by })
    end)
    return ok
end

function NexStock.Increment(key, model, by)
    if not _G.MySQL then return false end
    by = tonumber(by) or 1
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nexdev_dealership_stock (dealership_key, model, stock, updated_at)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                stock = stock + VALUES(stock),
                updated_at = VALUES(updated_at)
        ]], { key, model, by, os.time() })
    end)
end

-- ---------------------------------------------------------------------------
-- Auto-seed: when a new vehicle hits the catalog (import or manual Add),
-- create a stock row for every dealership whose `Categories` config
-- includes the vehicle's category. Idempotent (INSERT IGNORE) so re-imports
-- don't reset stock counts that owners have already adjusted.
--
-- Returns the count of dealerships that received a row.
-- ---------------------------------------------------------------------------
local function dealershipAcceptsCategory(d, category)
    local cats = d and d.Categories
    if type(cats) ~= 'table' or not category then return false end
    if cats[1] ~= nil then
        for _, c in ipairs(cats) do if c == category then return true end end
        return false
    end
    return cats[category] == true
end

function NexStock.SeedForCategory(model, category)
    if not _G.MySQL or not model or not category then return 0 end
    if not Config.Dealerships then return 0 end

    local starting = tonumber(sc().StartingStock) or 0
    local now      = os.time()
    local seeded   = 0

    for key, d in pairs(Config.Dealerships) do
        if dealershipAcceptsCategory(d, category) then
            local ok = pcall(function()
                MySQL.query.await([[
                    INSERT IGNORE INTO nexdev_dealership_stock
                        (dealership_key, model, stock, updated_at)
                    VALUES (?, ?, ?, ?)
                ]], { key, model, starting, now })
            end)
            if ok then seeded = seeded + 1 end
        end
    end
    return seeded
end

-- ---------------------------------------------------------------------------
-- ox_lib callbacks (Stock tab)
-- ---------------------------------------------------------------------------
local function isAdmin(src)
    if NexAdmin and NexAdmin.HasAccess then return NexAdmin.HasAccess(src) end
    return IsPlayerAceAllowed(tostring(src), 'group.admin')
end

local function canManage(src, key)
    if isAdmin(src) then return true end
    if NexManagement and NexManagement.CanManage and NexManagement.CanManage(src, key) then return true end
    return false
end

-- Shared list query — used by both the management dashboard (read-only)
-- and the admin panel (with edit controls).
local function listStockRows(key)
    if not _G.MySQL then return {} end
    local rows = {}
    pcall(function()
        rows = MySQL.query.await(
            'SELECT * FROM nexdev_dealership_stock WHERE dealership_key = ? ORDER BY model ASC',
            { key }
        ) or {}
    end)
    for _, r in ipairs(rows) do
        local v = Vehicles and Vehicles[r.model]
        if v then
            r.name      = v.name
            r.brand     = v.brand
            r.basePrice = v.price
            r.category  = v.category
        end
    end
    return rows
end

-- Per-dealership price-override map, consumed by the in-game browse menu
-- so the displayed price actually matches what the server charges. Returns
-- { model = override_price, ... } only for rows whose override > 0.
lib.callback.register('nexdev_dealerships:priceOverrides', function(_, key)
    if type(key) ~= 'string' or key == '' then return {} end
    if not _G.MySQL then return {} end
    local out = {}
    pcall(function()
        local rows = MySQL.query.await(
            'SELECT model, price_override FROM nexdev_dealership_stock WHERE dealership_key = ? AND price_override IS NOT NULL AND price_override > 0',
            { key }
        ) or {}
        for _, r in ipairs(rows) do
            local n = tonumber(r.price_override)
            if n and n > 0 then out[r.model] = n end
        end
    end)
    return out
end)

-- On-hand stock per model for the in-game browse menu, so sold-out vehicles
-- can be hidden before they ever reach the player (rather than letting them
-- click through to an "out of stock" notify). Returns `applies = false` for
-- lots where stock isn't enforced (self-service / stock disabled) so the
-- client leaves the full catalog visible. Best-effort: an empty/failed query
-- with applies=true simply hides nothing extra that has no row.
lib.callback.register('nexdev_dealerships:stockLevels', function(_, key)
    if type(key) ~= 'string' or key == '' then return { applies = false, levels = {} } end
    if not applies(key) then return { applies = false, levels = {} } end
    local levels = {}
    if _G.MySQL then
        pcall(function()
            local rows = MySQL.query.await(
                'SELECT model, stock FROM nexdev_dealership_stock WHERE dealership_key = ?', { key }
            ) or {}
            for _, r in ipairs(rows) do
                levels[r.model] = tonumber(r.stock) or 0
            end
        end)
    end
    return { applies = true, levels = levels }
end)

lib.callback.register('mgmt:stock:list', function(src, key)
    if not canManage(src, key) then return { rows = {}, applies = applies(key) } end
    return {
        rows           = listStockRows(key),
        applies        = applies(key),
        lowStockWarn   = tonumber(sc().LowStockWarn) or 3,
    }
end)

-- Dealership owners can still set the per-model selling price (that's a
-- business decision, not stock manipulation), so this stays in the mgmt
-- namespace.
lib.callback.register('mgmt:stock:setPriceOverride', function(src, key, model, price)
    if not canManage(src, key) then return false end
    if not _G.MySQL then return false end
    local override = tonumber(price)
    if override and override <= 0 then override = nil end
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nexdev_dealership_stock (dealership_key, model, stock, price_override, updated_at)
            VALUES (?, ?, 0, ?, ?)
            ON DUPLICATE KEY UPDATE
                price_override = VALUES(price_override),
                updated_at = VALUES(updated_at)
        ]], { key, model, override, os.time() })
    end)
end)

-- ---------------------------------------------------------------------------
-- Admin-only stock controls — used by /dealershipadmin's Stock manager
-- modal. Manual qty edits + per-dealership SKU seeding live here so they
-- never appear in /dealershipmgmt for the dealership owner.
-- ---------------------------------------------------------------------------
lib.callback.register('admin:stock:list', function(src, key)
    if not isAdmin(src) then return { rows = {}, applies = false } end
    return {
        rows         = listStockRows(key),
        applies      = applies(key),
        lowStockWarn = tonumber(sc().LowStockWarn) or 3,
    }
end)

lib.callback.register('admin:stock:setQty', function(src, key, model, qty)
    if not isAdmin(src) then return false end
    if not _G.MySQL then return false end
    if type(model) ~= 'string' or model == '' then return false end
    qty = math.max(0, math.floor(tonumber(qty) or 0))
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nexdev_dealership_stock (dealership_key, model, stock, updated_at)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                stock = VALUES(stock),
                updated_at = VALUES(updated_at)
        ]], { key, model, qty, os.time() })
    end)
end)

-- Seeds stock rows for every model in `models` (or every model whose
-- catalog category matches the dealership's Categories list when `models`
-- is nil). Idempotent: existing rows keep their current quantity.
lib.callback.register('admin:stock:seed', function(src, key)
    if not isAdmin(src) then return 0 end
    if not _G.MySQL then return 0 end
    local d = Config.Dealerships and Config.Dealerships[key]
    if not d then return 0 end

    local cats = {}
    if type(d.Categories) == 'table' then
        if d.Categories[1] ~= nil then
            for _, c in ipairs(d.Categories) do cats[c] = true end
        else
            for c, on in pairs(d.Categories) do if on then cats[c] = true end end
        end
    end

    local starting = tonumber(sc().StartingStock) or 0
    local now      = os.time()
    local seeded   = 0
    for model, v in pairs(Vehicles or {}) do
        if v and v.category and cats[v.category] then
            local ok = pcall(function()
                MySQL.query.await([[
                    INSERT IGNORE INTO nexdev_dealership_stock
                        (dealership_key, model, stock, updated_at)
                    VALUES (?, ?, ?, ?)
                ]], { key, model, starting, now })
            end)
            if ok then seeded = seeded + 1 end
        end
    end
    return seeded
end)

-- ---------------------------------------------------------------------------
-- Restock orders
-- ---------------------------------------------------------------------------
local function restockCfg()
    return (sc().Restock) or {}
end

local function deliverySecsFor(qty)
    local r   = restockCfg()
    local per = tonumber(r.SecsPerUnit) or 30
    local min = tonumber(r.MinDeliverySecs) or 300
    local max = tonumber(r.MaxDeliverySecs) or 3600
    return math.max(min, math.min(max, min + (qty * per)))
end

local function restockCostFor(model, qty)
    local v = Vehicles and Vehicles[model]
    local base = (v and tonumber(v.price)) or 0
    local pct  = tonumber(restockCfg().CostPercent) or 60
    return math.floor(base * (pct / 100) * qty)
end

-- Figure out which society/job account this dealership's money lives in.
-- Mirrors the resolution used by server/admin.lua's listDealerships handler.
local function resolveSociety(d)
    if not d then return nil end
    if type(d.Society) == 'string' and d.Society ~= '' then return d.Society end
    if type(d.Owner) == 'string' and d.Owner ~= '' then return d.Owner end
    if type(d.Owner) == 'table' and d.Owner[1] then return tostring(d.Owner[1]) end
    if type(d.Ownership) == 'table' and d.Ownership.OwnerJob then return d.Ownership.OwnerJob end
    return nil
end

-- Internal counter on nexdev_dealership_settings.bank_balance. Used as a fall
-- back when no real society account is reachable so single-player / testing
-- setups still work.
local function debitInternalBalance(key, amount)
    if not _G.MySQL then return false end
    local row
    pcall(function()
        row = MySQL.single.await(
            'SELECT bank_balance FROM nexdev_dealership_settings WHERE dealership_key = ?', { key }
        )
    end)
    local bal = (row and tonumber(row.bank_balance)) or 0
    if bal < amount then return false end
    local ok = pcall(function()
        MySQL.query.await(
            'UPDATE nexdev_dealership_settings SET bank_balance = bank_balance - ? WHERE dealership_key = ?',
            { amount, key }
        )
    end)
    return ok
end

local function creditInternalBalance(key, amount)
    if not _G.MySQL or amount <= 0 then return false end
    return pcall(function()
        MySQL.query.await(
            'UPDATE nexdev_dealership_settings SET bank_balance = bank_balance + ? WHERE dealership_key = ?',
            { amount, key }
        )
    end)
end

-- Pay a restock order: try the configured society account first, fall back
-- to the internal counter so the feature still works on standalone / esx
-- setups without esx_addonaccount. Returns (ok, source) where source is
-- 'society' or 'internal' on success and lets the cancel flow refund the
-- right pot.
local function debitDealership(key, d, amount)
    if amount <= 0 then return true, 'society' end
    local society = resolveSociety(d)
    if society and ServerBridge.RemoveSocietyMoney
       and ServerBridge.RemoveSocietyMoney(society, amount, 'dealership-restock') then
        return true, 'society'
    end
    -- Fall back to the internal counter (legacy behaviour).
    if debitInternalBalance(key, amount) then return true, 'internal' end
    return false, nil
end

local function refundDealership(key, d, amount, source)
    if amount <= 0 then return true end
    if source == 'society' or source == nil then
        local society = resolveSociety(d)
        if society and ServerBridge.AddSocietyMoney
           and ServerBridge.AddSocietyMoney(society, amount, 'dealership-restock-refund') then
            return true
        end
    end
    return creditInternalBalance(key, amount)
end

lib.callback.register('mgmt:orders:list', function(src, key)
    if not canManage(src, key) then return {} end
    if not _G.MySQL then return {} end
    local rows
    pcall(function()
        rows = MySQL.query.await(
            'SELECT * FROM nexdev_dealership_orders WHERE dealership_key = ? ORDER BY placed_at DESC LIMIT 100',
            { key }
        ) or {}
    end)
    return rows or {}
end)

lib.callback.register('mgmt:orders:place', function(src, key, model, quantity)
    if not canManage(src, key) then return false end
    if type(model) ~= 'string' or model == '' then
        Bridge.NotifyServer(src, L('notify.error'), L('stock.pick_valid_model'), 'error')
        return false
    end
    quantity = math.max(1, math.floor(tonumber(quantity) or 1))
    local v = Vehicles and Vehicles[model]
    if not v then
        Bridge.NotifyServer(src, L('notify.error'),
            L('stock.unknown_model', model), 'error')
        return false
    end

    local d    = Config.Dealerships and Config.Dealerships[key]
    local cost = restockCostFor(model, quantity)

    local source = 'society'
    if (restockCfg().PaidFromBalance ~= false) and cost > 0 then
        local ok, src_used = debitDealership(key, d, cost)
        if not ok then
            local society = resolveSociety(d)
            local where = society and L('stock.society_account', society) or L('stock.dealership_balance')
            Bridge.NotifyServer(src, L('notify.error'),
                L('stock.not_enough_funds', where, cost), 'error')
            return false
        end
        source = src_used or 'society'
    end

    local placedBy = callerIdentifierForKey(src, key)
    local secs     = deliverySecsFor(quantity)
    local inserted = false
    pcall(function()
        MySQL.insert.await([[
            INSERT INTO nexdev_dealership_orders
                (dealership_key, model, quantity, cost_total, placed_by, placed_at,
                 delivery_seconds, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        ]], { key, model, quantity, cost, placedBy, os.time(), secs })
        inserted = true
    end)

    if not inserted then
        -- Couldn't write the order row — refund so the operator isn't out
        -- of pocket for an order that never made it onto the queue.
        refundDealership(key, d, cost, source)
        Bridge.NotifyServer(src, L('notify.error'),
            L('stock.order_save_failed'), 'error')
        return false
    end

    local society = resolveSociety(d)
    Bridge.NotifyServer(src, L('notify.success'),
        L('stock.order_placed',
            quantity, v.name or model, cost,
            source == 'internal' and L('stock.from_balance') or (society or 'society')),
        'success')
    return true
end)

lib.callback.register('mgmt:orders:cancel', function(src, key, id)
    if not canManage(src, key) then return false end
    if not _G.MySQL then return false end
    local row
    pcall(function()
        row = MySQL.single.await(
            "SELECT * FROM nexdev_dealership_orders WHERE id = ? AND dealership_key = ? AND status = 'pending'",
            { tonumber(id), key }
        )
    end)
    if not row then return false end

    local d    = Config.Dealerships and Config.Dealerships[key]
    local cost = tonumber(row.cost_total) or 0
    -- Refund the society account that paid; falls back to the internal
    -- counter if society isn't reachable (mirrors the debit path).
    refundDealership(key, d, cost, 'society')

    pcall(function()
        MySQL.query.await(
            "UPDATE nexdev_dealership_orders SET status = 'cancelled' WHERE id = ?",
            { row.id }
        )
    end)
    return true
end)

-- Helper to capture who placed an order (citizenid / steam / license).
function callerIdentifierForKey(src, key)
    local p = ServerBridge.GetPlayer(src)
    return p and ServerBridge.GetIdentifier(p) or 'unknown'
end

-- ---------------------------------------------------------------------------
-- Scheduler: fulfill orders whose delivery_seconds elapsed.
-- ---------------------------------------------------------------------------
CreateThread(function()
    while true do
        Wait(30 * 1000) -- check every 30 seconds
        if isEnabled() and _G.MySQL then
            pcall(function()
                local rows = MySQL.query.await(
                    "SELECT * FROM nexdev_dealership_orders WHERE status = 'pending'"
                ) or {}
                local now = os.time()
                for _, o in ipairs(rows) do
                    local readyAt = (tonumber(o.placed_at) or 0) + (tonumber(o.delivery_seconds) or 0)
                    if now >= readyAt then
                        NexStock.Increment(o.dealership_key, o.model, o.quantity)
                        MySQL.query.await(
                            "UPDATE nexdev_dealership_orders SET status = 'fulfilled', fulfilled_at = ? WHERE id = ?",
                            { now, o.id }
                        )
                    end
                end
            end)
        end
    end
end)
