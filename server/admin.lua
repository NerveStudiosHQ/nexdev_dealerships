--[[
    nexdev_dealerships - server/admin.lua

    Server-wide vehicle catalog editor (/dealershipadmin).

    DATA MODEL: the oxmysql table `nexdev_dealership_vehicles` IS the catalog.
    shared/vehicles.lua is no longer read or merged at runtime — anything
    in it is wiped on boot and replaced with whatever the DB holds. To
    populate the catalog use the Import button (pulls from qb-core,
    qbx_core, or the ESX `vehicles` MySQL table) or the Add button.

    Auth: callers must hold Config.AdminPanel.AcePermission.
]]

NexAdmin = NexAdmin or {}

local function ac()
    return Config and Config.AdminPanel
end

local function isEnabled() return ac() and ac().Enabled ~= false end

-- Auth check. Accepts ANY of:
--   * the configured ace perm (Config.AdminPanel.AcePermission)
--   * group.admin / group.superadmin (the common FiveM admin groups)
--   * command.<command-name>  (what RegisterCommand's `restricted` arg sets)
-- This way `group.admin` works out of the box without needing the user to add
-- `add_ace group.admin nexdev_dealerships.admin allow` to server.cfg.
local function hasAccess(src)
    if not src then return false end
    src = tostring(src)
    local perm    = (ac() and ac().AcePermission) or 'nexdev_dealerships.admin'
    local cmd     = (ac() and ac().Command)       or 'dealershipadmin'
    return IsPlayerAceAllowed(src, perm)
        or IsPlayerAceAllowed(src, 'group.admin')
        or IsPlayerAceAllowed(src, 'group.superadmin')
        or IsPlayerAceAllowed(src, 'command.' .. cmd)
        or IsPlayerAceAllowed(src, 'command')   -- catches "all-commands" admins
end

NexAdmin.HasAccess = hasAccess

-- ---------------------------------------------------------------------------
-- Persistence: oxmysql `nexdev_dealership_vehicles`
--
-- In-memory cache hydrated from the table on resource start. Writes go
-- through MySQL UPSERT; reads come from the cache so the hot path doesn't
-- hit the DB.
-- ---------------------------------------------------------------------------
-- vehicles: model -> { name, brand, price, category, dealerships, minBuildOverride }
-- This IS the catalog. shared/vehicles.lua is no longer consulted.
local OVERRIDE = { vehicles = {} }

-- The server's enforced game build, resolved once on boot (sv_enforceGameBuild
-- can't change without a restart). Catalog entries get a `supported` flag
-- computed against this so the client/UI don't need to know the build value.
local SERVER_BUILD = 1604

-- Stamp `minBuild` (effective) + `supported` onto a Vehicles-shaped entry,
-- using the per-vehicle DB override (if any) layered over the built-in map.
local function applyBuildInfo(entry, override)
    if not NexBuilds then return end
    entry.minBuild  = NexBuilds.Effective(entry.model, override)
    entry.supported = (entry.minBuild <= 0) or (SERVER_BUILD >= entry.minBuild)
end

local function ensureSchema()
    if not _G.MySQL then return end
    pcall(function()
        MySQL.query.await([[
            CREATE TABLE IF NOT EXISTS nexdev_dealership_vehicles (
                model       VARCHAR(64) NOT NULL PRIMARY KEY,
                name        VARCHAR(128),
                brand       VARCHAR(128),
                price       INT NOT NULL DEFAULT 0,
                category    VARCHAR(64) NOT NULL DEFAULT 'sedans',
                dealerships TEXT,
                min_build   INT NOT NULL DEFAULT 0,
                deleted     TINYINT(1) NOT NULL DEFAULT 0,
                created_at  BIGINT NOT NULL DEFAULT 0,
                updated_at  BIGINT NOT NULL DEFAULT 0
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        ]])
        -- Migration for installs that pre-date the `deleted` column. The
        -- ALTER errors if the column exists; pcall swallows it.
        pcall(function()
            MySQL.query.await(
                'ALTER TABLE nexdev_dealership_vehicles ADD COLUMN deleted TINYINT(1) NOT NULL DEFAULT 0'
            )
        end)
        -- Migration for installs that pre-date the per-vehicle build override.
        -- 0 = "use the built-in shared/vehicle_builds.lua map".
        pcall(function()
            MySQL.query.await(
                'ALTER TABLE nexdev_dealership_vehicles ADD COLUMN min_build INT NOT NULL DEFAULT 0'
            )
        end)
    end)
end

local function loadOverride()
    OVERRIDE.vehicles = {}
    if not _G.MySQL then return end
    local rows
    pcall(function()
        rows = MySQL.query.await('SELECT * FROM nexdev_dealership_vehicles WHERE deleted = 0 OR deleted IS NULL')
    end)
    if type(rows) ~= 'table' then return end
    for _, r in ipairs(rows) do
        local dealerships
        if r.dealerships and r.dealerships ~= '' then
            local ok, decoded = pcall(json.decode, r.dealerships)
            if ok and type(decoded) == 'table' then dealerships = decoded end
        end
        OVERRIDE.vehicles[r.model] = {
            model = r.model, name = r.name, brand = r.brand,
            price = r.price, category = r.category,
            dealerships = dealerships,
            minBuildOverride = tonumber(r.min_build) or 0,
        }
    end
end

local function persistOne(entry)
    if not _G.MySQL then return false end
    local now = os.time()
    local ok = pcall(function()
        MySQL.query.await([[
            INSERT INTO nexdev_dealership_vehicles
                (model, name, brand, price, category, dealerships, min_build, deleted, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
            ON DUPLICATE KEY UPDATE
                name = VALUES(name),
                brand = VALUES(brand),
                price = VALUES(price),
                category = VALUES(category),
                dealerships = VALUES(dealerships),
                min_build = VALUES(min_build),
                deleted = 0,
                updated_at = VALUES(updated_at)
        ]], {
            entry.model, entry.name, entry.brand, entry.price, entry.category,
            -- Persist '[]' for an explicit empty allowlist so it survives a
            -- restart as "sells nowhere"; NULL means "no allowlist" (sell at
            -- any eligible lot).
            (type(entry.dealerships) == 'table') and json.encode(entry.dealerships) or nil,
            tonumber(entry.minBuildOverride) or 0,
            now, now,
        })
    end)
    return ok
end

-- ---------------------------------------------------------------------------
-- Rebuild the runtime Vehicles table from the DB cache. Wipes whatever
-- shared/vehicles.lua loaded; the DB is now the single source of truth.
-- ---------------------------------------------------------------------------
local function rebuildVehicles()
    if type(Vehicles) ~= 'table' then Vehicles = {} end
    for k in pairs(Vehicles) do Vehicles[k] = nil end
    for k, v in pairs(OVERRIDE.vehicles) do
        Vehicles[k] = {
            model       = v.model or k,
            name        = v.name  or k,
            brand       = v.brand or 'Generic',
            price       = tonumber(v.price) or 0,
            category    = v.category or 'sedans',
            dealerships = v.dealerships,
        }
        applyBuildInfo(Vehicles[k], v.minBuildOverride)
    end
end

-- Authoritative full broadcast: clients should wipe and replace.
local function broadcastCatalog()
    local catalog = {}
    for k, v in pairs(Vehicles or {}) do catalog[k] = v end
    TriggerClientEvent('nexdev_dealerships:admin:syncCatalog', -1, catalog, true)
    --                                                              ^^^^ replace flag
end

-- Per-edit broadcast. `false` is the "remove this model" sentinel.
local function broadcastOne(model)
    if not model then return end
    TriggerClientEvent('nexdev_dealerships:admin:syncCatalog', -1,
        { [model] = Vehicles[model] or false }, false)
end

CreateThread(function()
    Wait(900)
    ensureSchema()
    if NexBuilds then SERVER_BUILD = NexBuilds.ServerBuild() end
    loadOverride()
    rebuildVehicles()
    Wait(200)
    broadcastCatalog()

    -- Mirror the catalog into ZSX_Garages' vehicle list (custom/addon models
    -- it doesn't know never show in its garage list). Debounced + best-effort.
    if NexZSX then NexZSX.QueueSync() end

    -- One-line console summary so operators can see what build the catalog was
    -- gated against and how many vehicles that leaves unsupported.
    if Config.GameBuild and Config.GameBuild.Enabled ~= false then
        local unsupported = 0
        for _, v in pairs(Vehicles or {}) do
            if v.supported == false then unsupported = unsupported + 1 end
        end
        print(('^5[nexdev_dealerships]^7 game build = %d (%s). %d catalog vehicle(s) need a higher build.')
            :format(SERVER_BUILD, (Config.GameBuild.ServerBuild and 'forced via Config') or 'sv_enforceGameBuild', unsupported))
    end
end)

-- Per-client request (e.g. on player load). Sends the authoritative DB
-- catalog with the replace flag so the client wipes its local Vehicles.
RegisterNetEvent('nexdev_dealerships:admin:requestCatalog', function()
    local payload = {}
    for k, v in pairs(Vehicles or {}) do payload[k] = v end
    TriggerClientEvent('nexdev_dealerships:admin:syncCatalog', source, payload, true)
end)

-- ---------------------------------------------------------------------------
-- Validation
-- ---------------------------------------------------------------------------
local VALID_CATEGORIES = {
    compacts = true, sedans = true, suvs = true, coupes = true, muscle = true,
    sportsclassics = true, sports = true, super = true, motorcycles = true,
    offroad = true, industrial = true, utility = true, vans = true, cycles = true,
    boats = true, helicopters = true, planes = true, service = true,
    emergency = true, military = true, commercial = true, openwheel = true,
}

local function sanitize(entry)
    if type(entry) ~= 'table' or type(entry.model) ~= 'string' or entry.model == '' then return nil end
    local model = entry.model:lower():gsub('%s', '')
    local cat   = entry.category or 'sedans'
    if not VALID_CATEGORIES[cat] then cat = 'sedans' end
    local out = {
        model    = model,
        name     = tostring(entry.name or model),
        brand    = tostring(entry.brand or 'Generic'),
        price    = math.max(0, math.floor(tonumber(entry.price) or 0)),
        category = cat,
        -- Per-vehicle minimum-build override. 0 = "use the built-in
        -- shared/vehicle_builds.lua map" (the common case).
        minBuildOverride = math.max(0, math.floor(tonumber(entry.minBuild) or 0)),
    }
    -- Dealership allowlist semantics:
    --   field absent      → vehicle sells at every lot whose Categories include
    --                       this vehicle's category ("no restriction")
    --   field present     → explicit allowlist; only the named lots sell it.
    --                       An EMPTY array means "sells at no lot" (the admin
    --                       toggled every chip off in the Edit modal / row).
    if type(entry.dealerships) == 'table' then
        local list = {}
        for _, k in ipairs(entry.dealerships) do
            if type(k) == 'string' and k ~= '' then list[#list + 1] = k end
        end
        out.dealerships = list
    end
    return out
end

-- ---------------------------------------------------------------------------
-- ox_lib callbacks (consumed by the Admin Panel UI)
-- ---------------------------------------------------------------------------
local function categoryList()
    local out = {}
    for c in pairs(VALID_CATEGORIES) do out[#out + 1] = c end
    table.sort(out)
    return out
end

local function dealershipKeys()
    local out = {}
    for k, _ in pairs(Config.Dealerships or {}) do out[#out + 1] = k end
    table.sort(out)
    return out
end

-- key -> sorted list of category strings the lot is configured to sell.
-- The UI consumes this to compute "which lots are eligible to sell this
-- vehicle?" (= lots whose Categories include the vehicle's category) so
-- the Add/Edit modal chips can grey out non-matching lots and treat the
-- toggle as a direct on/off rather than confusing allowlist semantics.
local function dealershipCategoriesMap()
    local out = {}
    for key, d in pairs(Config.Dealerships or {}) do
        local cats = d.Categories
        local list = {}
        if type(cats) == 'table' then
            if cats[1] ~= nil then
                for _, c in ipairs(cats) do list[#list + 1] = c end
            else
                for c, on in pairs(cats) do if on then list[#list + 1] = c end end
            end
        end
        table.sort(list)
        out[key] = list
    end
    return out
end

-- Pre-compute a category -> [{ key, hiddenSet }] map so each vehicle row
-- only does an O(matching-lots) walk, not O(all-lots).
local function buildCategoryIndex()
    local idx = {}
    for key, d in pairs(Config.Dealerships or {}) do
        local cats = d.Categories
        local list = {}
        if type(cats) == 'table' then
            if cats[1] ~= nil then
                for _, c in ipairs(cats) do list[#list + 1] = c end
            else
                for c, on in pairs(cats) do if on then list[#list + 1] = c end end
            end
        end
        local hidden = {}
        if type(d.HiddenModels) == 'table' then
            for _, m in ipairs(d.HiddenModels) do hidden[m] = true end
        end
        for _, c in ipairs(list) do
            idx[c] = idx[c] or {}
            idx[c][#idx[c] + 1] = { key = key, hidden = hidden }
        end
    end
    return idx
end

-- Compute the actual list of dealerships that sell this vehicle:
--   1. If the per-vehicle `dealerships` allowlist is set (even empty), it is
--      authoritative: only the named lots sell the model. An empty allowlist
--      means "sells nowhere", which is how the admin disables a vehicle
--      from every lot without deleting the catalog row.
--   2. Otherwise, every lot whose Categories contain the vehicle's category
--      AND that hasn't hidden the model.
local function computeSellingDealerships(v, idx)
    local allowlist
    if type(v.dealerships) == 'table' then
        allowlist = {}
        for _, k in ipairs(v.dealerships) do allowlist[k] = true end
    end

    local out, lots = {}, idx[v.category] or {}
    for _, info in ipairs(lots) do
        local include = true
        if allowlist and not allowlist[info.key] then include = false end
        if include and info.hidden[v.model] then include = false end
        if include then out[#out + 1] = info.key end
    end
    table.sort(out)
    return out
end

lib.callback.register('admin:list', function(src)
    -- Always return a usable shape so the UI can render without nullchecks
    -- everywhere. An empty rows[] just means "no access" or "no vehicles".
    local empty = {
        rows                  = {},
        categories            = categoryList(),
        dealerships           = dealershipKeys(),
        dealershipCategories  = dealershipCategoriesMap(),
        framework             = (Bridge and Bridge.Framework) or 'standalone',
        serverBuild           = SERVER_BUILD,
        knownBuilds           = (NexBuilds and NexBuilds.KnownBuilds) or {},
    }
    if not hasAccess(src) then return empty end

    local idx = buildCategoryIndex()

    -- Per-category "eligible" lookup, derived from the same idx the
    -- selling-list walk uses, so the UI and the server agree on what
    -- counts as eligible.
    local function eligibleFor(category)
        local out = {}
        for _, info in ipairs(idx[category] or {}) do
            out[#out + 1] = info.key
        end
        table.sort(out)
        return out
    end

    local rows = {}
    for k, v in pairs(Vehicles or {}) do
        rows[#rows + 1] = {
            model       = v.model or k,
            name        = v.name,
            brand       = v.brand,
            price       = v.price or 0,
            category    = v.category,
            -- Build gating: effective minimum build, the raw per-vehicle
            -- override (0 = "use built-in map"), and whether this server's
            -- enforced build can run it.
            minBuild         = v.minBuild or 0,
            minBuildOverride = (OVERRIDE.vehicles[k] and OVERRIDE.vehicles[k].minBuildOverride) or 0,
            supported        = v.supported ~= false,
            dealerships = computeSellingDealerships(v, idx),
            -- Lots whose Categories include this vehicle's category. The
            -- Edit modal's chips light up the rows that overlap with
            -- `dealerships`, and disable chips outside `eligible` since
            -- they can never sell this model without a config change.
            eligible    = eligibleFor(v.category),
            -- The per-vehicle allowlist that's actually in the DB (so the
            -- Edit modal can display + edit it without merging in the
            -- category-derived set).
            allowlist   = v.dealerships or {},
            origin      = (OVERRIDE.vehicles[k] ~= nil) and 'override' or 'static',
        }
    end
    table.sort(rows, function(a, b)
        if a.category ~= b.category then return a.category < b.category end
        return (a.name or a.model):lower() < (b.name or b.model):lower()
    end)
    empty.rows = rows
    return empty
end)

lib.callback.register('admin:save', function(src, entry)
    if not hasAccess(src) then return false end
    local clean = sanitize(entry)
    if not clean then return false end

    local wasNew = OVERRIDE.vehicles[clean.model] == nil

    OVERRIDE.vehicles[clean.model] = clean
    Vehicles[clean.model] = {
        model       = clean.model,
        name        = clean.name,
        brand       = clean.brand,
        price       = clean.price,
        category    = clean.category,
        dealerships = clean.dealerships,
    }
    applyBuildInfo(Vehicles[clean.model], clean.minBuildOverride)
    persistOne(clean)
    broadcastOne(clean.model)
    if NexZSX then NexZSX.QueueSync() end

    -- For brand-new entries, auto-seed stock at every dealership whose
    -- Categories include this vehicle's category. (Edits don't reseed —
    -- stock counts already exist for the affected lots.)
    if wasNew and NexStock and NexStock.SeedForCategory then
        NexStock.SeedForCategory(clean.model, clean.category)
    end
    return true
end)

-- Delete removes the row entirely. The DB is the catalog; nothing to
-- "fall back" to. Re-add via the Add button if needed.
lib.callback.register('admin:delete', function(src, model)
    if not hasAccess(src) then return false end
    if type(model) ~= 'string' or model == '' then return false end
    OVERRIDE.vehicles[model] = nil
    Vehicles[model] = nil
    if _G.MySQL then
        pcall(function()
            MySQL.query.await('DELETE FROM nexdev_dealership_vehicles WHERE model = ?', { model })
        end)
    end
    broadcastOne(model)
    return true
end)

-- ---------------------------------------------------------------------------
-- Import sources
-- ---------------------------------------------------------------------------
-- ---------------------------------------------------------------------------
-- Import sources. Each returns a model-keyed table of records or nil if the
-- source isn't reachable. Detailed `[nexdev_dealerships]` diagnostics are
-- printed so the server console explains exactly which path failed.
-- ---------------------------------------------------------------------------

local function dprint(...) print('^5[nexdev_dealerships]^7', ...) end

-- Walk a dotted path like 'QBShared.Vehicles' against a root table.
local function dig(root, dotted)
    local out = root
    for part in dotted:gmatch('[^.]+') do
        if type(out) ~= 'table' then return nil end
        out = out[part]
    end
    return out
end

-- Load another resource's Lua file and return its catalog table.
-- Tries three strategies in order:
--   1. Run the file as a chunk; if it `return`s a table, that's the catalog.
--   2. Run the file with _G as env; then try each candidate global by name
--      (supports dotted paths like 'QBShared.Vehicles').
--   3. Run in an isolated env, then check for the candidate names there too.
-- Module-level slot for the most recent failure reason. Each importXX()
-- helper writes here so the callbacks can surface it to the UI.
local LAST_ERR = nil

local function loadCatalogFromResource(resource, file, candidates)
    local raw = LoadResourceFile(resource, file)
    if not raw or raw == '' then
        local msg = ('LoadResourceFile("%s", "%s") returned empty'):format(resource, file)
        dprint('  ^3' .. msg .. '^7'); LAST_ERR = msg
        return nil
    end

    -- FXLua extends standard Lua with backtick-quoted compile-time joaat
    -- hashes ( e.g. `adder`  -> 0xB779A091 ). The standard `load()` parser
    -- chokes on the backticks, so qb-core/qbx_core vehicle files would fail
    -- to compile. Strip them — we don't need the hash field for an import.
    raw = raw:gsub('`[^`\n]*`', 'nil')

    local function tryCompile(env)
        local chunk, err = load(raw, '@' .. resource .. '/' .. file, 't', env)
        if not chunk then
            local msg = ('compile error in %s/%s: %s'):format(resource, file, tostring(err))
            dprint('  ^1' .. msg .. '^7'); LAST_ERR = msg
        end
        return chunk
    end

    local function tryRun(chunk)
        local ok, ret = pcall(chunk)
        if not ok then
            local msg = ('runtime error in %s: %s'):format(file, tostring(ret))
            dprint('  ^1' .. msg .. '^7'); LAST_ERR = msg
            return nil
        end
        return ret
    end

    -- Strategy A: load in a sandbox; capture returned table or sandbox globals.
    local sandbox = setmetatable({}, { __index = _G,
        __newindex = function(t, k, v) rawset(t, k, v) end })
    local chunk = tryCompile(sandbox)
    if chunk then
        local ret = tryRun(chunk)
        if type(ret) == 'table' and next(ret) then return ret end
        for _, name in ipairs(candidates) do
            local v = dig(sandbox, name)
            if type(v) == 'table' and next(v) then return v end
        end
    end

    -- Strategy B: load against full _G so frameworks that mutate real globals
    -- (qb-core does `QBShared = QBShared or {}` then `QBShared.Vehicles = {…}`)
    -- still leave their data findable.
    chunk = tryCompile(_G)
    if chunk then
        tryRun(chunk)
        for _, name in ipairs(candidates) do
            local v = dig(_G, name)
            if type(v) == 'table' and next(v) then return v end
        end
    end

    local msg = ('%s/%s loaded but no catalog found (tried: %s)'):format(
        resource, file, table.concat(candidates, ', '))
    dprint('  ^3' .. msg .. '^7'); LAST_ERR = msg
    return nil
end

local function importQB()
    -- qb-core/shared/vehicles.lua sets `QBShared.Vehicles = { … }`. Read it
    -- directly so we don't depend on qb-core's runtime export.
    local list = loadCatalogFromResource('qb-core', 'shared/vehicles.lua',
        { 'QBShared.Vehicles', 'Vehicles', 'QBCore.Shared.Vehicles' })
    if type(list) == 'table' and next(list) then return list end

    -- Last-resort fallback: live export.
    if GetResourceState('qb-core') == 'started' then
        pcall(function()
            local QBCore = exports['qb-core']:GetCoreObject()
            list = QBCore and QBCore.Shared and QBCore.Shared.Vehicles
        end)
        if type(list) == 'table' and next(list) then return list end
    end

    dprint("importQB: every strategy returned an empty/nil table"); return nil
end

local function importQbox()
    -- qbx_core/shared/vehicles.lua is a `return { adder = { ... }, ... }`
    -- file. Read it directly — works whether or not qbx_core is started.
    local list = loadCatalogFromResource('qbx_core', 'shared/vehicles.lua',
        { 'VEHICLES', 'Vehicles', 'QBX.Shared.Vehicles' })
    if type(list) == 'table' and next(list) then return list end

    -- Last-resort fallback: live export, in case the user has a fork that
    -- hides the file but exposes the runtime data.
    if GetResourceState('qbx_core') == 'started' then
        pcall(function() list = exports.qbx_core:GetVehiclesByName() end)
        if type(list) == 'table' and next(list) then return list end
    end

    dprint("importQbox: every strategy returned an empty/nil table"); return nil
end

local function importESX()
    if GetResourceState('es_extended') ~= 'started' then
        LAST_ERR = "es_extended resource is not started"
        dprint('importESX: ' .. LAST_ERR); return nil
    end
    if not _G.MySQL then
        LAST_ERR = "oxmysql is not running"
        dprint('importESX: ' .. LAST_ERR); return nil
    end

    local rows, errMsg
    local ok = pcall(function()
        rows = MySQL.query.await('SELECT * FROM vehicles', {})
    end)
    if not ok then
        LAST_ERR = "SELECT * FROM vehicles errored - does the `vehicles` table exist?"
        dprint('importESX: ' .. LAST_ERR); return nil
    end
    if type(rows) ~= 'table' or #rows == 0 then
        LAST_ERR = "the `vehicles` MySQL table is empty"
        dprint('importESX: ' .. LAST_ERR); return nil
    end

    local out = {}
    for _, r in ipairs(rows) do
        local model = r.model or r.spawn_code or r.modelname
        if model and model ~= '' then
            out[model] = {
                model    = model,
                name     = r.name     or model,
                brand    = r.brand    or r.make,
                price    = tonumber(r.price) or 0,
                category = r.category or r.class or r.type,
            }
        end
    end
    return out
end

-- Returns a model->record map of importable vehicles for the source string,
-- or nil if the source isn't available.
local function importSource(source)
    LAST_ERR = nil
    if source == 'qb'   then return importQB()   end
    if source == 'qbox' then return importQbox() end
    if source == 'esx'  then return importESX()  end
    if source == 'auto' then
        local fw = Bridge and Bridge.Framework
        if fw == 'qb'   then return importQB()   end
        if fw == 'qbox' then return importQbox() end
        if fw == 'esx'  then return importESX()  end
        LAST_ERR = ('auto-detect failed: Bridge.Framework = %s'):format(tostring(fw))
        return nil
    end
    LAST_ERR = 'unknown source: ' .. tostring(source)
    return nil
end

lib.callback.register('admin:importPreview', function(src, source)
    if not hasAccess(src) then
        return { available = false, reason = 'no admin access (Config.AdminPanel.AcePermission)' }
    end
    local src_data = importSource(source or 'auto')
    if not src_data then
        return {
            available = false,
            source    = source or 'auto',
            framework = Bridge and Bridge.Framework,
            reason    = LAST_ERR or 'unknown failure',
        }
    end

    local newOnes, existing, total = {}, 0, 0
    for model, v in pairs(src_data) do
        total = total + 1
        if Vehicles[model] then
            existing = existing + 1
        else
            newOnes[#newOnes + 1] = {
                model    = model,
                name     = v.name or model,
                brand    = v.brand or 'Generic',
                price    = tonumber(v.price) or 0,
                category = v.category or 'sedans',
            }
        end
    end
    table.sort(newOnes, function(a, b) return a.model < b.model end)
    return {
        available  = true,
        source     = source or 'auto',
        framework  = Bridge.Framework,
        total      = total,
        existing   = existing,
        newCount   = #newOnes,
        sample     = (function()
            local out = {}
            for i = 1, math.min(50, #newOnes) do out[i] = newOnes[i] end
            return out
        end)(),
    }
end)

-- mode: 'append'    — only writes models that don't already have a DB row.
--       'overwrite' — writes every imported model, replacing any existing row.
lib.callback.register('admin:importApply', function(src, source, defaults, mode)
    if not hasAccess(src) then return 0 end
    local src_data = importSource(source or 'auto')
    if not src_data then return 0 end

    mode = (mode == 'overwrite') and 'overwrite' or 'append'

    local importDefaults = (ac() and ac().Import) or {}
    local fallbackPrice = tonumber(defaults and defaults.price)    or importDefaults.DefaultPrice    or 25000
    local fallbackCat   = (defaults and defaults.category)         or importDefaults.DefaultCategory or 'sedans'
    if not VALID_CATEGORIES[fallbackCat] then fallbackCat = 'sedans' end

    local processed, seeded = 0, 0
    for model, v in pairs(src_data) do
        local hasOverride = OVERRIDE.vehicles[model] ~= nil
        if mode == 'overwrite' or not hasOverride then
            local clean = sanitize({
                model    = model,
                name     = v.name or model,
                brand    = v.brand or 'Generic',
                price    = tonumber(v.price) or fallbackPrice,
                category = (v.category and VALID_CATEGORIES[v.category]) and v.category or fallbackCat,
            })
            if clean then
                OVERRIDE.vehicles[clean.model] = clean
                persistOne(clean)
                processed = processed + 1
                -- Auto-add to every dealership whose Categories list this
                -- vehicle's category. Idempotent — won't reset counts.
                if NexStock and NexStock.SeedForCategory then
                    seeded = seeded + (NexStock.SeedForCategory(clean.model, clean.category) or 0)
                end
            end
        end
    end

    if processed > 0 then
        rebuildVehicles()
        broadcastCatalog()
        if NexZSX then NexZSX.QueueSync() end
        dprint(('imported %d models, seeded %d dealership-stock rows'):format(processed, seeded))
    end
    return processed
end)

-- ---------------------------------------------------------------------------
-- Dealerships admin (/dealershipadmin → Dealerships card)
--
-- Reads dealership entries from Config.Dealerships (shared/locations.lua),
-- joins them with the per-dealership row in nexdev_dealership_settings to
-- expose Owner / Bank Balance / Status. Lets the admin assign a specific
-- player as the dealership's owner, clear that owner, or erase the entry's
-- DB data entirely (useful for dealerships removed from the config file).
-- ---------------------------------------------------------------------------

-- ServerBridge.GetOnlinePlayers (server/utils.lua) is the canonical
-- cross-framework online-list helper; local alias kept for callsite parity.
local function getOnlinePlayers()
    return ServerBridge.GetOnlinePlayers()
end

-- Build a key->settings-row map from the management.lua override store.
-- Falls back to a direct DB read if NexManagement isn't loaded yet.
local function dealershipSettings()
    if NexManagement and NexManagement.SettingsFor then
        return NexManagement.SettingsFor()
    end
    local out = {}
    if not _G.MySQL then return out end
    pcall(function()
        local rows = MySQL.query.await('SELECT * FROM nexdev_dealership_settings')
        if type(rows) ~= 'table' then return end
        for _, r in ipairs(rows) do
            out[r.dealership_key] = {
                ownerIdentifier = r.owner_identifier,
                ownerName       = r.owner_name,
                bankBalance     = tonumber(r.bank_balance) or 0,
            }
        end
    end)
    return out
end

local function ownershipTypeForKey(key, d)
    -- Owner shorthand or DB row → owned. Otherwise self-service.
    if d and (d.Owner or (d.Ownership and d.Ownership.Type == 'owned')) then return 'owned' end
    local s = dealershipSettings()[key]
    if s and s.ownerIdentifier and s.ownerIdentifier ~= '' then return 'owned' end
    return 'self-service'
end

lib.callback.register('admin:listDealerships', function(src)
    if not hasAccess(src) then return { rows = {}, online = {} } end

    local cfg = Config.Dealerships or {}
    local settings = dealershipSettings()

    -- Active rows (in config)
    local rows, seenInDB = {}, {}
    for k, d in pairs(cfg) do
        local s = settings[k] or {}
        seenInDB[k] = true

        -- Resolve which framework society account to read.
        --   1. explicit `Society` field on the dealership (full control)
        --   2. fall back to the OwnerJob — `Owner = 'cardealer'` implies
        --      society 'cardealer' (esx_addonaccount looks up
        --      'society_cardealer'; qb-management looks up 'cardealer')
        --   3. legacy verbose Ownership.OwnerJob
        local society = d.Society
        if not society or society == '' then
            if type(d.Owner) == 'string' and d.Owner ~= '' then
                society = d.Owner
            elseif type(d.Owner) == 'table' and d.Owner[1] then
                society = tostring(d.Owner[1])
            elseif type(d.Ownership) == 'table' and d.Ownership.OwnerJob then
                society = d.Ownership.OwnerJob
            end
        end

        -- Pull the live balance. A returned 0 is a real "0" (not "missing"),
        -- so we only fall back to the DB-tracked value when the helper
        -- couldn't reach any society account at all.
        local balance = tonumber(s.bankBalance) or 0
        if society and society ~= '' and ServerBridge and ServerBridge.GetSocietyBalance then
            local soc = ServerBridge.GetSocietyBalance(society)
            if soc ~= nil then balance = soc end
        end

        rows[#rows + 1] = {
            key             = k,
            type            = ownershipTypeForKey(k, d),
            name            = (d.Blip and d.Blip.Name) or k,
            ownerIdentifier = s.ownerIdentifier or '',
            ownerName       = s.ownerName or '',
            bankBalance     = balance,
            society         = society or '',
            status          = 'active',
        }
    end

    -- Removed rows (have DB data but not in config)
    for k, s in pairs(settings) do
        if not cfg[k] then
            rows[#rows + 1] = {
                key             = k,
                type            = (s.ownerIdentifier and s.ownerIdentifier ~= '') and 'owned' or 'self-service',
                name            = '',
                ownerIdentifier = s.ownerIdentifier or '',
                ownerName       = s.ownerName or '',
                bankBalance     = tonumber(s.bankBalance) or 0,
                status          = 'removed',
            }
        end
    end

    table.sort(rows, function(a, b) return a.key < b.key end)

    return {
        rows      = rows,
        online    = getOnlinePlayers(),
        framework = (Bridge and Bridge.Framework) or 'standalone',
    }
end)

lib.callback.register('admin:setDealershipOwner', function(src, key, identifier, name)
    if not hasAccess(src) then return false end
    if NexManagement and NexManagement.SetOwner then
        return NexManagement.SetOwner(key, identifier, name) and true or false
    end
    return false
end)

lib.callback.register('admin:clearDealershipOwner', function(src, key)
    if not hasAccess(src) then return false end
    if NexManagement and NexManagement.SetOwner then
        return NexManagement.SetOwner(key, nil, nil) and true or false
    end
    return false
end)

lib.callback.register('admin:eraseDealership', function(src, key)
    if not hasAccess(src) then return false end
    if NexManagement and NexManagement.EraseDealership then
        return NexManagement.EraseDealership(key) and true or false
    end
    return false
end)

-- Admin "Manage" shortcut: opens the management dashboard pre-selected on
-- the requested dealership. Admins always pass canManage.
lib.callback.register('admin:openManagement', function(src, key)
    if not hasAccess(src) then return false end
    if NexManagement and NexManagement.OpenForAdmin then
        NexManagement.OpenForAdmin(src, key)
        return true
    end
    return false
end)

-- ---------------------------------------------------------------------------
-- /dealershipadmin command. Ace check is handled by ox_lib's `restricted`
-- field, so unauthorized players don't even see it in chat suggestions.
-- ---------------------------------------------------------------------------
lib.addCommand((ac() and ac().Command) or 'dealershipadmin', {
    help       = L('command.admin_help'),
    restricted = (ac() and ac().AcePermission) or 'nexdev_dealerships.admin',
}, function(source)
    if not isEnabled() then return end
    TriggerClientEvent('nexdev_dealerships:admin:open', source, {})
end)

-- Kept for back-compat with any external integration that may trigger it.
RegisterNetEvent('nexdev_dealerships:admin:requestOpen', function()
    local src = source
    if not isEnabled() then return end
    if not hasAccess(src) then
        Bridge.NotifyServer(src, L('notify.error'), L('admin.no_access'), 'error')
        return
    end
    TriggerClientEvent('nexdev_dealerships:admin:open', src, {})
end)
