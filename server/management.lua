--[[
    nexdev_dealerships - server/management.lua

    Server side of the Phase-2 management dashboard.

      * Loads JSON overrides at boot and merges them into Config.Dealerships
        (settings, hidden models, display vehicles). Edits made through the
        dashboard write back to the same file so config.lua / locations.lua
        never get touched between restarts.

      * Authorises every request via Config.Management.Access.Mode:
          'job'  → caller's job + grade matches the dealership's Job/Grade
          'ace'  → caller has Config.Management.Access.AcePermission
          'both' → either of the above grants access

      * lib.callback handlers consumed by the React management UI:
          mgmt:listDealerships     -> { keys the caller can manage }
          mgmt:loadDealership      -> all data for one dealership
          mgmt:dashboard           -> aggregate metrics for one dealership
          mgmt:vehicles            -> catalog rows + hidden flags
          mgmt:setVehicleHidden    -> toggle a model into/out of HiddenModels
          mgmt:displayList         -> array of display vehicle entries
          mgmt:displayUpsert       -> add or update a display entry
          mgmt:displayRemove       -> delete a display entry by index
          mgmt:orders              -> active loans for the dealership
          mgmt:sales               -> paginated sales history
          mgmt:saveSettings        -> overwrite editable Settings fields
          mgmt:cancelLoan          -> mgmt-side wipe of a financed loan
]]

NexManagement = NexManagement or {}

local function mc()
    return Config and Config.Management
end

local function isEnabled() return mc() and mc().Enabled ~= false end

-- ---------------------------------------------------------------------------
-- Persistence: oxmysql `nexdev_dealership_settings`
-- ---------------------------------------------------------------------------
local OVERRIDES = { dealerships = {} }

local function ensureSchema()
    if not _G.MySQL then return end
    pcall(function()
        MySQL.query.await([[
            CREATE TABLE IF NOT EXISTS nexdev_dealership_settings (
                dealership_key   VARCHAR(64) NOT NULL PRIMARY KEY,
                settings         TEXT,
                hidden_models    TEXT,
                display_vehicles TEXT,
                owner_identifier VARCHAR(64),
                owner_name       VARCHAR(128),
                bank_balance     INT NOT NULL DEFAULT 0,
                updated_at       BIGINT NOT NULL DEFAULT 0
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        ]])
        -- Migrations for installs that pre-date the owner / balance columns.
        for _, sql in ipairs({
            "ALTER TABLE nexdev_dealership_settings ADD COLUMN owner_identifier VARCHAR(64)",
            "ALTER TABLE nexdev_dealership_settings ADD COLUMN owner_name VARCHAR(128)",
            "ALTER TABLE nexdev_dealership_settings ADD COLUMN bank_balance INT NOT NULL DEFAULT 0",
        }) do
            pcall(function() MySQL.query.await(sql) end)
        end
    end)
end

local function decodeJSON(s)
    if not s or s == '' then return nil end
    local ok, decoded = pcall(json.decode, s)
    if ok and type(decoded) == 'table' then return decoded end
    return nil
end

local function loadOverrides()
    OVERRIDES.dealerships = {}
    if not _G.MySQL then return end
    local rows
    pcall(function() rows = MySQL.query.await('SELECT * FROM nexdev_dealership_settings') end)
    if type(rows) ~= 'table' then return end
    for _, r in ipairs(rows) do
        OVERRIDES.dealerships[r.dealership_key] = {
            settings        = decodeJSON(r.settings),
            hiddenModels    = decodeJSON(r.hidden_models),
            displayVehicles = decodeJSON(r.display_vehicles),
            ownerIdentifier = r.owner_identifier,
            ownerName       = r.owner_name,
            bankBalance     = tonumber(r.bank_balance) or 0,
        }
    end
end

local function persistKey(key)
    if not _G.MySQL or not key then return false end
    local bucket = OVERRIDES.dealerships[key] or {}
    local now = os.time()
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nexdev_dealership_settings
                (dealership_key, settings, hidden_models, display_vehicles,
                 owner_identifier, owner_name, bank_balance, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                settings = VALUES(settings),
                hidden_models = VALUES(hidden_models),
                display_vehicles = VALUES(display_vehicles),
                owner_identifier = VALUES(owner_identifier),
                owner_name = VALUES(owner_name),
                bank_balance = VALUES(bank_balance),
                updated_at = VALUES(updated_at)
        ]], {
            key,
            bucket.settings        and json.encode(bucket.settings)        or nil,
            bucket.hiddenModels    and json.encode(bucket.hiddenModels)    or nil,
            bucket.displayVehicles and json.encode(bucket.displayVehicles) or nil,
            bucket.ownerIdentifier,
            bucket.ownerName,
            tonumber(bucket.bankBalance) or 0,
            now,
        })
    end)
end

-- ---------------------------------------------------------------------------
-- Apply overrides to Config.Dealerships at runtime
-- ---------------------------------------------------------------------------
local function applyOverrides()
    if not Config or not Config.Dealerships then return end
    for key, override in pairs(OVERRIDES.dealerships or {}) do
        local d = Config.Dealerships[key]
        if d then
            -- Settings: shallow-merge a small allow-list of editable fields.
            if type(override.settings) == 'table' then
                if override.settings.Job ~= nil       then d.Job       = override.settings.Job end
                if override.settings.Grade ~= nil     then d.Grade     = override.settings.Grade end
                if override.settings.Society ~= nil   then d.Society   = override.settings.Society end
                if override.settings.RequiredItem ~= nil then d.RequiredItem = override.settings.RequiredItem end
                if type(override.settings.Blip) == 'table' then
                    d.Blip = d.Blip or {}
                    for k, v in pairs(override.settings.Blip) do d.Blip[k] = v end
                end
            end
            if type(override.hiddenModels) == 'table' then
                d.HiddenModels = override.hiddenModels
            end
            if type(override.displayVehicles) == 'table' then
                d.DisplayVehicles = override.displayVehicles
            end
        end
    end
end

-- ---------------------------------------------------------------------------
-- Broadcast overrides to clients so client/utils.lua's HiddenModels filter
-- and client/dealership.lua's display vehicles see the same data the server
-- does. Sent on resource start and after every save; per-client on request.
-- ---------------------------------------------------------------------------
local function buildSyncPayload()
    local payload = {}
    for k, d in pairs(Config.Dealerships or {}) do
        payload[k] = {
            HiddenModels    = d.HiddenModels or {},
            DisplayVehicles = d.DisplayVehicles or {},
        }
    end
    return payload
end

local function syncToAll()
    TriggerClientEvent('nexdev_dealerships:management:sync', -1, buildSyncPayload())
end

-- Persist a single dealership's bucket to MySQL and re-broadcast to clients.
local function saveAndSync(key)
    local ok = persistKey(key)
    syncToAll()
    return ok
end

CreateThread(function()
    Wait(800)
    ensureSchema()
    loadOverrides()
    applyOverrides()
    syncToAll()
end)

NexManagement.Reload = function()
    loadOverrides()
    applyOverrides()
    syncToAll()
end

-- Per-client request (fires from client/management.lua on player load)
RegisterNetEvent('nexdev_dealerships:management:requestSync', function()
    TriggerClientEvent('nexdev_dealerships:management:sync', source, buildSyncPayload())
end)

-- Expose the HiddenModels filter for the catalog query in client/utils.lua /
-- server/server.lua so a model the boss has hidden never appears in the UI.
function NexManagement.IsModelHidden(dealershipKey, model)
    local d = Config.Dealerships and Config.Dealerships[dealershipKey]
    if not d or type(d.HiddenModels) ~= 'table' then return false end
    for _, m in ipairs(d.HiddenModels) do
        if m == model then return true end
    end
    return false
end

-- ---------------------------------------------------------------------------
-- Authorisation
--
-- A dealership is manageable only when its Ownership.Type is 'owned'. The
-- 'job' branch checks the OwnerJob / OwnerGrade fields (NOT the buyer-side
-- Job / Grade). Self-service lots are excluded outright regardless of mode.
-- ---------------------------------------------------------------------------
-- Resolve who owns a dealership. Returns BOTH the job-based ownership
-- (from config) AND the DB owner_identifier (from /dealershipadmin →
-- Set Owner) when both exist, so consumers see the complete picture:
--
--   { Type            = 'self_service' | 'owned',
--     OwnerJob        = string,        -- from config (Owner / Ownership)
--     OwnerGrade      = number,        -- minimum grade
--     OwnerIdentifier = string|nil,    -- specific player (DB)
--     OwnerName       = string|nil }   -- friendly display name (DB)
local function ownershipFor(key, d)
    local out = { Type = 'self_service', OwnerJob = '', OwnerGrade = 0 }

    -- Config Owner shorthand or legacy Ownership block
    if d then
        local o = d.Owner
        if type(o) == 'string' and o ~= '' then
            out.Type, out.OwnerJob, out.OwnerGrade = 'owned', o, 0
        elseif type(o) == 'table' then
            out.Type       = 'owned'
            out.OwnerJob   = tostring(o[1] or o.job or '')
            out.OwnerGrade = tonumber(o[2] or o.grade) or 0
        elseif type(d.Ownership) == 'table' then
            out.Type       = d.Ownership.Type or 'owned'
            out.OwnerJob   = d.Ownership.OwnerJob or ''
            out.OwnerGrade = tonumber(d.Ownership.OwnerGrade) or 0
        end
    end

    -- Layer DB-set specific owner on top (forces 'owned' even if config
    -- didn't declare a job-based ownership).
    local bucket = key and OVERRIDES.dealerships[key]
    if bucket and bucket.ownerIdentifier and bucket.ownerIdentifier ~= '' then
        out.Type            = 'owned'
        out.OwnerIdentifier = bucket.ownerIdentifier
        out.OwnerName       = bucket.ownerName
    end

    return out
end

local function hasAce(src)
    local perm = (mc() and mc().AcePermission) or 'nexdev_dealerships.manage'
    return IsPlayerAceAllowed(tostring(src), perm)
end

local function hasOwnerJob(src, ownership)
    if not ownership.OwnerJob or ownership.OwnerJob == '' then return false end
    local player = ServerBridge.GetPlayer(src)
    if not player then return false end
    local pjob = ServerBridge.GetJobData(player)
    return Bridge.JobAllowed(ownership.OwnerJob, pjob.name, pjob.grade, ownership.OwnerGrade or 0)
end

local function hasOwnerIdentifier(src, ownership)
    if not ownership.OwnerIdentifier or ownership.OwnerIdentifier == '' then return false end
    local player = ServerBridge.GetPlayer(src)
    if not player then return false end
    return ServerBridge.GetIdentifier(player) == ownership.OwnerIdentifier
end

-- Server admins (Config.AdminPanel.AcePermission OR group.admin) bypass the
-- ownership check entirely so they can Manage any dealership from the panel.
local function isAdmin(src)
    if NexAdmin and NexAdmin.HasAccess then return NexAdmin.HasAccess(src) end
    return IsPlayerAceAllowed(tostring(src), 'group.admin')
end

-- "Job/identifier-only" check. Used by /dealershipmgmt's listing so the
-- player only sees the dealership(s) they actually work at — admins
-- without the matching job or owner_identifier do NOT show up here.
local function isOwnerOrEmployee(src, dealershipKey)
    if not isEnabled() then return false end
    local d = Config.Dealerships and Config.Dealerships[dealershipKey]
    if not d then return false end
    local own = ownershipFor(dealershipKey, d)
    if own.Type ~= 'owned' then return false end
    return hasOwnerIdentifier(src, own) or hasOwnerJob(src, own)
end

-- Full op-level auth used by every management callback. Admins bypass so
-- the admin panel's "Manage" shortcut works on any lot, but they don't
-- get put into the /dealershipmgmt picker (see openForSource below).
local function canManage(src, dealershipKey)
    if not isEnabled() then return false end
    local d = Config.Dealerships and Config.Dealerships[dealershipKey]
    if not d then return false end

    if isAdmin(src) then return true end
    if hasAce(src)  then return true end

    return isOwnerOrEmployee(src, dealershipKey)
end

NexManagement.OwnershipFor = ownershipFor

-- ---------------------------------------------------------------------------
-- Per-dealership bucket helper (must be declared before any callback or
-- API function that touches OVERRIDES.dealerships, since `local function`s
-- are only visible from their declaration onwards).
-- ---------------------------------------------------------------------------
local function ensureBucket(key)
    OVERRIDES.dealerships = OVERRIDES.dealerships or {}
    OVERRIDES.dealerships[key] = OVERRIDES.dealerships[key] or {}
    return OVERRIDES.dealerships[key]
end

-- ---------------------------------------------------------------------------
-- Owner management API (consumed by server/admin.lua → admin panel)
-- ---------------------------------------------------------------------------

-- Snapshot of every dealership's settings row, keyed by dealership_key.
function NexManagement.SettingsFor()
    local out = {}
    for k, b in pairs(OVERRIDES.dealerships or {}) do
        out[k] = {
            ownerIdentifier = b.ownerIdentifier,
            ownerName       = b.ownerName,
            bankBalance     = tonumber(b.bankBalance) or 0,
        }
    end
    return out
end

-- Assign (or clear, if identifier is nil/empty) a specific player as the
-- dealership's owner. Persists to nexdev_dealership_settings + broadcasts the
-- override sync so live management tabs refresh.
function NexManagement.SetOwner(key, identifier, name)
    if type(key) ~= 'string' or key == '' then return false end
    local bucket = ensureBucket(key)
    if identifier and identifier ~= '' then
        bucket.ownerIdentifier = tostring(identifier)
        bucket.ownerName       = name and tostring(name) or nil
    else
        bucket.ownerIdentifier = nil
        bucket.ownerName       = nil
    end
    return saveAndSync(key) and true or false
end

-- Erase the per-dealership row entirely (settings, hidden models, display
-- vehicles, owner, balance). Used to clean up dealerships that have been
-- removed from shared/locations.lua.
function NexManagement.EraseDealership(key)
    if type(key) ~= 'string' or key == '' then return false end
    OVERRIDES.dealerships[key] = nil
    if _G.MySQL then
        pcall(function()
            MySQL.query.await('DELETE FROM nexdev_dealership_settings WHERE dealership_key = ?', { key })
        end)
    end
    syncToAll()
    return true
end

-- Used by /dealershipmgmt + the management picker. Strictly job/owner
-- match — admins are not included so they don't see lots they don't
-- actually work at. They use the admin panel's "Manage" button instead,
-- which routes through NexManagement.OpenForAdmin and bypasses this list.
local function listAccessibleKeys(src)
    local out = {}
    if not isEnabled() or not Config.Dealerships then return out end
    for key, _ in pairs(Config.Dealerships) do
        if isOwnerOrEmployee(src, key) then out[#out + 1] = key end
    end
    table.sort(out)
    return out
end

NexManagement.CanManage = canManage
NexManagement.ListAccessibleKeys = listAccessibleKeys

-- ---------------------------------------------------------------------------
-- Helpers used by tabs (ensureBucket is defined further up)
-- ---------------------------------------------------------------------------

local function shallowClone(t)
    if type(t) ~= 'table' then return t end
    local out = {}
    for k, v in pairs(t) do out[k] = v end
    return out
end

local function dealershipSnapshot(key)
    local d = Config.Dealerships[key]
    if not d then return nil end
    -- Accept either the array form { 'sedans', 'boats' } or the legacy map.
    local enabledCats = {}
    if type(d.Categories) == 'table' then
        if d.Categories[1] ~= nil then
            for _, c in ipairs(d.Categories) do enabledCats[#enabledCats + 1] = c end
        else
            for c, on in pairs(d.Categories) do if on then enabledCats[#enabledCats + 1] = c end end
        end
    end
    table.sort(enabledCats)
    local own = ownershipFor(key, d)
    return {
        key            = key,
        name           = (d.Blip and d.Blip.Name) or 'Dealership',
        job            = d.Job,
        grade          = d.Grade or 0,
        society        = d.Society or '',
        requiredItem   = d.RequiredItem or '',
        coordinates    = d.Coordinates and { x = d.Coordinates.x, y = d.Coordinates.y, z = d.Coordinates.z } or nil,
        categories     = enabledCats,
        hiddenModels   = shallowClone(d.HiddenModels or {}),
        displayVehicles= shallowClone(d.DisplayVehicles or {}),
        ownership      = {
            type            = own.Type,
            ownerJob        = own.OwnerJob,
            ownerGrade      = own.OwnerGrade,
            ownerIdentifier = own.OwnerIdentifier,
            ownerName       = own.OwnerName,
        },
    }
end

-- ---------------------------------------------------------------------------
-- Aggregate dashboard metrics
-- ---------------------------------------------------------------------------
local function dashboardMetrics(key)
    local out = {
        totalSales      = 0,
        totalRevenue    = 0,
        salesToday      = 0,
        revenueToday    = 0,
        activeLoans     = 0,
        outstandingDebt = 0,
        repossessed     = 0,
        recentSales     = {},
    }
    if not _G.MySQL then return out end

    local dayCutoff = os.time() - 86400

    pcall(function()
        local row = MySQL.single.await([[
            SELECT COUNT(*) AS c, COALESCE(SUM(final_price),0) AS r
            FROM nexdev_dealership_sales WHERE dealership_key = ?
        ]], { key })
        if row then out.totalSales = row.c or 0 out.totalRevenue = row.r or 0 end
    end)

    pcall(function()
        local row = MySQL.single.await([[
            SELECT COUNT(*) AS c, COALESCE(SUM(final_price),0) AS r
            FROM nexdev_dealership_sales WHERE dealership_key = ? AND created_at >= ?
        ]], { key, dayCutoff })
        if row then out.salesToday = row.c or 0 out.revenueToday = row.r or 0 end
    end)

    pcall(function()
        local row = MySQL.single.await([[
            SELECT COUNT(*) AS c, COALESCE(SUM(remaining),0) AS r
            FROM nexdev_dealership_loans WHERE dealership_key = ? AND status = 'active'
        ]], { key })
        if row then out.activeLoans = row.c or 0 out.outstandingDebt = row.r or 0 end
    end)

    pcall(function()
        local row = MySQL.single.await([[
            SELECT COUNT(*) AS c FROM nexdev_dealership_loans WHERE dealership_key = ? AND status = 'repossessed'
        ]], { key })
        if row then out.repossessed = row.c or 0 end
    end)

    pcall(function()
        out.recentSales = MySQL.query.await([[
            SELECT id, player_name, vehicle_name, vehicle_model, plate, final_price,
                   payment_kind, created_at
            FROM nexdev_dealership_sales WHERE dealership_key = ?
            ORDER BY created_at DESC LIMIT 8
        ]], { key }) or {}
    end)

    return out
end

-- ---------------------------------------------------------------------------
-- ox_lib callbacks (consumed by web/src/features/management/*)
-- ---------------------------------------------------------------------------
lib.callback.register('mgmt:listDealerships', function(src)
    if not isEnabled() then return { enabled = false, items = {} } end
    local keys = listAccessibleKeys(src)
    local items = {}
    for _, k in ipairs(keys) do
        local d = Config.Dealerships[k]
        local own = ownershipFor(k, d)
        items[#items + 1] = {
            key      = k,
            name     = (d.Blip and d.Blip.Name) or k,
            ownerJob = own.OwnerJob,
        }
    end
    return {
        enabled = true,
        items   = items,
        tabs    = {},
    }
end)

lib.callback.register('mgmt:loadDealership', function(src, key)
    if not canManage(src, key) then return { ok = false, reason = 'no_access' } end
    return { ok = true, dealership = dealershipSnapshot(key), tabs = mc().Tabs or {} }
end)

lib.callback.register('mgmt:dashboard', function(src, key)
    if not canManage(src, key) then return nil end
    return dashboardMetrics(key)
end)

lib.callback.register('mgmt:vehicles', function(src, key)
    if not canManage(src, key) then return nil end
    local d = Config.Dealerships[key]
    if not d then return nil end

    -- Build category set from either form
    local cats = {}
    if type(d.Categories) == 'table' then
        if d.Categories[1] ~= nil then
            for _, c in ipairs(d.Categories) do cats[c] = true end
        else
            for c, on in pairs(d.Categories) do if on then cats[c] = true end end
        end
    end

    local hidden = {}
    for _, m in ipairs(d.HiddenModels or {}) do hidden[m] = true end

    local rows = {}
    for _, v in pairs(Vehicles or {}) do
        if v and v.category and cats[v.category] then
            rows[#rows + 1] = {
                model    = v.model,
                name     = v.name,
                brand    = v.brand,
                price    = v.price,
                category = v.category,
                hidden   = hidden[v.model] == true,
            }
        end
    end
    table.sort(rows, function(a, b)
        if a.category ~= b.category then return a.category < b.category end
        return (a.name or a.model) < (b.name or b.model)
    end)
    return rows
end)

lib.callback.register('mgmt:setVehicleHidden', function(src, key, model, hidden)
    if not canManage(src, key) then return false end
    if type(model) ~= 'string' or model == '' then return false end

    local bucket = ensureBucket(key)
    bucket.hiddenModels = bucket.hiddenModels or {}

    -- Filter the model out, then re-add if hidden=true
    local next = {}
    for _, m in ipairs(bucket.hiddenModels) do
        if m ~= model then next[#next + 1] = m end
    end
    if hidden then next[#next + 1] = model end
    bucket.hiddenModels = next

    -- Live-apply so the change takes effect immediately for the next NUI open
    Config.Dealerships[key].HiddenModels = next
    return saveAndSync(key) and true or false
end)

lib.callback.register('mgmt:displayList', function(src, key)
    if not canManage(src, key) then return nil end
    return Config.Dealerships[key].DisplayVehicles or {}
end)

lib.callback.register('mgmt:displayUpsert', function(src, key, index, entry)
    if not canManage(src, key) then return false end
    if type(entry) ~= 'table' or not entry.model or not entry.coords then return false end

    local bucket = ensureBucket(key)
    bucket.displayVehicles = bucket.displayVehicles or shallowClone(Config.Dealerships[key].DisplayVehicles or {})

    local i = tonumber(index)
    if not i or i < 1 or i > #bucket.displayVehicles then
        bucket.displayVehicles[#bucket.displayVehicles + 1] = entry
    else
        bucket.displayVehicles[i] = entry
    end
    Config.Dealerships[key].DisplayVehicles = bucket.displayVehicles
    return saveAndSync(key) and true or false
end)

lib.callback.register('mgmt:displayRemove', function(src, key, index)
    if not canManage(src, key) then return false end
    local i = tonumber(index)
    if not i then return false end
    local bucket = ensureBucket(key)
    bucket.displayVehicles = bucket.displayVehicles or shallowClone(Config.Dealerships[key].DisplayVehicles or {})
    if i < 1 or i > #bucket.displayVehicles then return false end
    table.remove(bucket.displayVehicles, i)
    Config.Dealerships[key].DisplayVehicles = bucket.displayVehicles
    return saveAndSync(key) and true or false
end)

lib.callback.register('mgmt:orders', function(src, key)
    if not canManage(src, key) then return nil end
    if not _G.MySQL then return {} end
    local rows
    pcall(function()
        rows = MySQL.query.await([[
            SELECT id, identifier, vehicle_name, vehicle_model, plate, total_with_interest,
                   remaining, payments_made, term, payment_amount, next_due_at, late_count,
                   created_at, status
            FROM nexdev_dealership_loans WHERE dealership_key = ? AND status = 'active'
            ORDER BY next_due_at ASC LIMIT 100
        ]], { key })
    end)
    return rows or {}
end)

lib.callback.register('mgmt:sales', function(src, key, page)
    if not canManage(src, key) then return nil end
    if not _G.MySQL then return { rows = {}, total = 0 } end
    page = math.max(1, tonumber(page) or 1)
    local pageSize = math.max(1, tonumber(mc().PageSize) or 25)
    local offset   = (page - 1) * pageSize

    local rows, total
    pcall(function()
        rows = MySQL.query.await([[
            SELECT id, player_name, identifier, vehicle_name, vehicle_model, plate,
                   final_price, payment_kind, account, created_at
            FROM nexdev_dealership_sales WHERE dealership_key = ?
            ORDER BY created_at DESC LIMIT ? OFFSET ?
        ]], { key, pageSize, offset })
    end)
    pcall(function()
        local row = MySQL.single.await(
            'SELECT COUNT(*) AS c FROM nexdev_dealership_sales WHERE dealership_key = ?', { key }
        )
        if row then total = row.c end
    end)
    return { rows = rows or {}, total = total or 0, page = page, pageSize = pageSize }
end)

-- Settings tab is intentionally tight: the only field a manager can edit
-- here is the dealership's display name (stored under settings.Blip.Name).
-- Job / grade / society / required item / coordinates / categories all
-- live in shared/locations.lua and require a config edit + restart to
-- change. Owner assignment goes through the admin panel's Set Owner flow.
lib.callback.register('mgmt:saveSettings', function(src, key, settings)
    if not canManage(src, key) then return false end
    if type(settings) ~= 'table' then return false end

    local bucket = ensureBucket(key)
    bucket.settings = bucket.settings or {}

    if type(settings.Blip) == 'table' and type(settings.Blip.Name) == 'string' then
        local trimmed = settings.Blip.Name:gsub('^%s+', ''):gsub('%s+$', '')
        if #trimmed == 0 or #trimmed > 64 then return false end
        bucket.settings.Blip = bucket.settings.Blip or {}
        bucket.settings.Blip.Name = trimmed
    else
        return false
    end

    applyOverrides()
    return saveAndSync(key) and true or false
end)

lib.callback.register('mgmt:cancelLoan', function(src, key, loanId)
    if not canManage(src, key) then return false end
    if not _G.MySQL then return false end
    local id = tonumber(loanId)
    if not id then return false end

    local loan
    pcall(function()
        loan = MySQL.single.await(
            "SELECT * FROM nexdev_dealership_loans WHERE id = ? AND dealership_key = ? AND status = 'active'",
            { id, key }
        )
    end)
    if not loan then return false end

    pcall(function()
        if Bridge.Framework == 'esx' then
            MySQL.query.await('DELETE FROM owned_vehicles WHERE plate = ?', { loan.plate })
        else
            MySQL.query.await('DELETE FROM player_vehicles WHERE plate = ?', { loan.plate })
        end
        MySQL.update.await(
            "UPDATE nexdev_dealership_loans SET status = 'repossessed', updated_at = ? WHERE id = ?",
            { os.time(), id }
        )
    end)
    -- Evict the repossessed car from cache-based garages (ZSX_Garages).
    if NexGarage and NexGarage.Refresh and NexFinance and NexFinance.OnlineSourceFor then
        local src = NexFinance.OnlineSourceFor(loan.identifier)
        if src then NexGarage.Refresh(src) end
    end
    return true
end)

-- ---------------------------------------------------------------------------
-- /dealershipmgmt command. Auth is per-call (depends on which dealership
-- the player owns), so we can't use lib.addCommand's `restricted` field;
-- we run the listAccessibleKeys check inside the handler instead.
-- ---------------------------------------------------------------------------
-- Open the management UI for a player. Optional `selectedKey` pre-selects a
-- specific dealership in the picker (used by the admin Manage button).
local function openForSource(src, selectedKey)
    if not isEnabled() then return end
    local keys = listAccessibleKeys(src)
    if #keys == 0 then
        Bridge.NotifyServer(src, L('notify.error'), L('mgmt.no_access'), 'error')
        return
    end
    TriggerClientEvent('nexdev_dealerships:management:open', src, {
        keys        = keys,
        tabs        = {},
        selectedKey = selectedKey,
    })
end

-- Admin shortcut: bypass the job/owner picker and open the management UI
-- with just the one lot the admin clicked Manage on. Doesn't add the
-- admin to listAccessibleKeys, so /dealershipmgmt still won't show them
-- every dealership on the server. We send the picker `items` inline so
-- the UI doesn't refetch (which would come back empty for the admin).
function NexManagement.OpenForAdmin(src, key)
    if not isEnabled() then return end
    local d = Config.Dealerships and Config.Dealerships[key]
    if not d then return end
    TriggerClientEvent('nexdev_dealerships:management:open', src, {
        keys        = { key },
        items       = { { key = key, name = (d.Blip and d.Blip.Name) or key } },
        tabs        = {},
        selectedKey = key,
        fromAdmin   = true,   -- lets the UI show a "Back" button that returns to admin
    })
end

lib.addCommand((mc() and mc().Command) or 'dealershipmgmt', {
    help = L('command.mgmt_help'),
}, function(source)
    openForSource(source)
end)

-- Kept for back-compat in case any client integration still triggers it.
RegisterNetEvent('nexdev_dealerships:management:requestOpen', function()
    openForSource(source)
end)
