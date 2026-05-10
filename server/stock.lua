--[[
    nex_dealerships - server/stock.lua
    NEX Development | DONK

    Per-dealership inventory + restock order queue.

      * Stock rows live in `nex_dealership_stock` (PK = dealership_key + model)
      * Restock orders live in `nex_dealership_orders`. Owners place an order;
        a background scheduler thread fulfills orders whose delivery time
        has elapsed (incrementing stock + marking order fulfilled + debiting
        the dealership balance if not already debited).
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
            'SELECT stock, price_override FROM nex_dealership_stock WHERE dealership_key = ? AND model = ?',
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
            UPDATE nex_dealership_stock SET stock = GREATEST(stock - ?, 0), updated_at = ?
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
            INSERT INTO nex_dealership_stock (dealership_key, model, stock, updated_at)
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
                    INSERT IGNORE INTO nex_dealership_stock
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
local function canManage(src, key)
    if NexAdmin and NexAdmin.HasAccess and NexAdmin.HasAccess(src) then return true end
    if NexManagement and NexManagement.CanManage and NexManagement.CanManage(src, key) then return true end
    return false
end

lib.callback.register('mgmt:stock:list', function(src, key)
    if not canManage(src, key) then return { rows = {}, applies = applies(key) } end
    if not _G.MySQL then return { rows = {}, applies = applies(key) } end

    local rows = {}
    pcall(function()
        rows = MySQL.query.await(
            'SELECT * FROM nex_dealership_stock WHERE dealership_key = ? ORDER BY model ASC',
            { key }
        ) or {}
    end)

    -- Augment with catalog info (name, brand, base price) so the UI can
    -- show readable rows without a second fetch.
    for _, r in ipairs(rows) do
        local v = Vehicles and Vehicles[r.model]
        if v then
            r.name      = v.name
            r.brand     = v.brand
            r.basePrice = v.price
            r.category  = v.category
        end
    end

    return {
        rows           = rows,
        applies        = applies(key),
        lowStockWarn   = tonumber(sc().LowStockWarn) or 3,
    }
end)

lib.callback.register('mgmt:stock:setQty', function(src, key, model, qty)
    if not canManage(src, key) then return false end
    if not _G.MySQL then return false end
    qty = math.max(0, math.floor(tonumber(qty) or 0))
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nex_dealership_stock (dealership_key, model, stock, updated_at)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                stock = VALUES(stock),
                updated_at = VALUES(updated_at)
        ]], { key, model, qty, os.time() })
    end)
end)

lib.callback.register('mgmt:stock:setPriceOverride', function(src, key, model, price)
    if not canManage(src, key) then return false end
    if not _G.MySQL then return false end
    local override = tonumber(price)
    if override and override <= 0 then override = nil end
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nex_dealership_stock (dealership_key, model, stock, price_override, updated_at)
            VALUES (?, ?, 0, ?, ?)
            ON DUPLICATE KEY UPDATE
                price_override = VALUES(price_override),
                updated_at = VALUES(updated_at)
        ]], { key, model, override, os.time() })
    end)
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

local function debitDealershipBalance(key, amount)
    if amount <= 0 then return true end
    if not NexManagement or not NexManagement.SetOwner then return false end
    -- Use existing settings cache if available
    if not _G.MySQL then return false end
    local row
    pcall(function()
        row = MySQL.single.await(
            'SELECT bank_balance FROM nex_dealership_settings WHERE dealership_key = ?', { key }
        )
    end)
    local bal = (row and tonumber(row.bank_balance)) or 0
    if bal < amount then return false end
    return pcall(function()
        MySQL.query.await(
            'UPDATE nex_dealership_settings SET bank_balance = bank_balance - ? WHERE dealership_key = ?',
            { amount, key }
        )
    end)
end

lib.callback.register('mgmt:orders:list', function(src, key)
    if not canManage(src, key) then return {} end
    if not _G.MySQL then return {} end
    local rows
    pcall(function()
        rows = MySQL.query.await(
            'SELECT * FROM nex_dealership_orders WHERE dealership_key = ? ORDER BY placed_at DESC LIMIT 100',
            { key }
        ) or {}
    end)
    return rows or {}
end)

lib.callback.register('mgmt:orders:place', function(src, key, model, quantity)
    if not canManage(src, key) then return false end
    if type(model) ~= 'string' or model == '' then return false end
    quantity = math.max(1, math.floor(tonumber(quantity) or 1))
    local v = Vehicles and Vehicles[model]
    if not v then return false end

    local cost = restockCostFor(model, quantity)
    if (restockCfg().PaidFromBalance ~= false) and cost > 0 then
        local ok = debitDealershipBalance(key, cost)
        if not ok then
            Bridge.NotifyServer(src, 'Error', 'Dealership balance is insufficient to place this order.', 'error')
            return false
        end
    end

    local placedBy = callerIdentifierForKey(src, key)
    local secs     = deliverySecsFor(quantity)
    return pcall(function()
        MySQL.insert.await([[
            INSERT INTO nex_dealership_orders
                (dealership_key, model, quantity, cost_total, placed_by, placed_at,
                 delivery_seconds, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        ]], { key, model, quantity, cost, placedBy, os.time(), secs })
    end)
end)

lib.callback.register('mgmt:orders:cancel', function(src, key, id)
    if not canManage(src, key) then return false end
    if not _G.MySQL then return false end
    -- Refund the cost back to the dealership balance.
    local row
    pcall(function()
        row = MySQL.single.await(
            "SELECT * FROM nex_dealership_orders WHERE id = ? AND dealership_key = ? AND status = 'pending'",
            { tonumber(id), key }
        )
    end)
    if not row then return false end
    pcall(function()
        MySQL.query.await(
            'UPDATE nex_dealership_settings SET bank_balance = bank_balance + ? WHERE dealership_key = ?',
            { tonumber(row.cost_total) or 0, key }
        )
        MySQL.query.await(
            "UPDATE nex_dealership_orders SET status = 'cancelled' WHERE id = ?",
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
                    "SELECT * FROM nex_dealership_orders WHERE status = 'pending'"
                ) or {}
                local now = os.time()
                for _, o in ipairs(rows) do
                    local readyAt = (tonumber(o.placed_at) or 0) + (tonumber(o.delivery_seconds) or 0)
                    if now >= readyAt then
                        NexStock.Increment(o.dealership_key, o.model, o.quantity)
                        MySQL.query.await(
                            "UPDATE nex_dealership_orders SET status = 'fulfilled', fulfilled_at = ? WHERE id = ?",
                            { now, o.id }
                        )
                    end
                end
            end)
        end
    end
end)
