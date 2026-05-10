--[[
    nex_dealerships - server/schema.lua
    NEX Development | DONK

    Bootstrap for the additional `nex_dealership_*` tables that back the
    employees / stock / restock-orders / display-vehicles features.

    Existing tables (loans, payments, sales, settings, vehicles) live in
    their feature-owning files (server/financing.lua, server/management.lua,
    server/admin.lua) and are unaffected by this module.

    Run as: idempotent CREATE TABLE IF NOT EXISTS on resource start.
    The install/install-{esx,qb}.sql files mirror these statements for
    operators who prefer to run schema migrations by hand.
]]

NexSchema = NexSchema or {}

local function exec(sql)
    pcall(function() MySQL.query.await(sql) end)
end

-- Add a column with `IF NOT EXISTS` semantics. MySQL doesn't natively
-- support that for ADD COLUMN until 8.0, so we pcall + swallow duplicates.
local function alter(sql)
    pcall(function() MySQL.query.await(sql) end)
end

local function ensureSchema()
    if not _G.MySQL then return end

    -- ── Per-dealership employees ────────────────────────────────────────
    -- Tracks who works at which dealership and what role they hold.
    -- Roles: 'owner' | 'manager' | 'employee'  (configurable; freeform string)
    exec [[
        CREATE TABLE IF NOT EXISTS nex_dealership_employees (
            id              INT AUTO_INCREMENT PRIMARY KEY,
            dealership_key  VARCHAR(64) NOT NULL,
            identifier      VARCHAR(64) NOT NULL,
            display_name    VARCHAR(128),
            role            VARCHAR(32) NOT NULL DEFAULT 'employee',
            commission_pct  TINYINT UNSIGNED NOT NULL DEFAULT 0,
            hired_at        BIGINT NOT NULL,
            UNIQUE KEY uniq_employee (dealership_key, identifier),
            INDEX idx_dealership (dealership_key),
            INDEX idx_identifier (identifier)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]]

    -- ── Per-dealership stock + price override ───────────────────────────
    -- Each (dealership_key, model) row is a stocked SKU. `stock` is the
    -- on-hand quantity; `price_override` lets a dealership sell a model
    -- at a different price than the global catalog default.
    exec [[
        CREATE TABLE IF NOT EXISTS nex_dealership_stock (
            dealership_key   VARCHAR(64) NOT NULL,
            model            VARCHAR(64) NOT NULL,
            stock            INT NOT NULL DEFAULT 0,
            price_override   INT,
            updated_at       BIGINT NOT NULL,
            PRIMARY KEY (dealership_key, model),
            INDEX idx_model (model)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]]

    -- ── Restock orders (queued vehicles awaiting delivery) ──────────────
    -- Owner / manager places an order for N units of a model; after the
    -- delivery_seconds elapse the stock is incremented and the order is
    -- marked fulfilled.
    exec [[
        CREATE TABLE IF NOT EXISTS nex_dealership_orders (
            id                INT AUTO_INCREMENT PRIMARY KEY,
            dealership_key    VARCHAR(64) NOT NULL,
            model             VARCHAR(64) NOT NULL,
            quantity          INT NOT NULL DEFAULT 1,
            cost_total        INT NOT NULL DEFAULT 0,
            placed_by         VARCHAR(64),
            placed_at         BIGINT NOT NULL,
            delivery_seconds  INT NOT NULL DEFAULT 0,
            fulfilled_at      BIGINT,
            status            VARCHAR(16) NOT NULL DEFAULT 'pending',
            INDEX idx_dealership (dealership_key),
            INDEX idx_status (status),
            INDEX idx_model (model)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]]

    -- ── Display vehicles persisted (used to live in JSON on the
    --     management overrides row; promoted to its own table for
    --     queryability) ────────────────────────────────────────────────
    exec [[
        CREATE TABLE IF NOT EXISTS nex_dealership_dispveh (
            id              INT AUTO_INCREMENT PRIMARY KEY,
            dealership_key  VARCHAR(64) NOT NULL,
            model           VARCHAR(64) NOT NULL,
            coords          TEXT NOT NULL,
            colour          VARCHAR(64),
            rgb             VARCHAR(64),
            INDEX idx_dealership (dealership_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ]]

    -- ── Optional financing-on-vehicle columns ───────────────────────────
    -- Mirrors the convention some other dealership scripts use: a flag
    -- and a JSON blob on the player's vehicle row. Not required by the
    -- core financing flow (we still keep nex_dealership_loans), but lets
    -- third-party garage/repair scripts see at-a-glance whether a vehicle
    -- is under finance.
    if Bridge and Bridge.Framework == 'esx' then
        alter('ALTER TABLE owned_vehicles  ADD COLUMN financed     TINYINT(1) NOT NULL DEFAULT 0')
        alter('ALTER TABLE owned_vehicles  ADD COLUMN finance_data LONGTEXT   DEFAULT NULL')
    elseif Bridge and (Bridge.Framework == 'qb' or Bridge.Framework == 'qbox') then
        alter('ALTER TABLE player_vehicles ADD COLUMN financed     TINYINT(1) NOT NULL DEFAULT 0')
        alter('ALTER TABLE player_vehicles ADD COLUMN finance_data LONGTEXT   DEFAULT NULL')
    end
end

NexSchema.Ensure = ensureSchema

CreateThread(function()
    Wait(1100)  -- after Bridge.Framework + financing/management schemas
    if not _G.MySQL then
        print('^3[nex_dealerships]^7 oxmysql is not running; extra schema not bootstrapped.')
        return
    end
    pcall(ensureSchema)
end)
