--[[
    nex_dealerships - server/employees.lua
    NEX Development | DONK

    Per-dealership employee roster. Owners (the player whose identifier
    matches nex_dealership_settings.owner_identifier) and managers can
    hire / fire other players, change their roles, and adjust commission.

    Commission is applied at sale time via Config.Employees.Permissions.

    Backed by `nex_dealership_employees` (created by server/schema.lua).
]]

NexEmployees = NexEmployees or {}

local function ec()
    return Config and Config.Employees or {}
end

local function isEnabled()
    return ec() and ec().Enabled ~= false
end

-- ---------------------------------------------------------------------------
-- Auth: who can manage employees at this dealership?
--   * Server admin (NexAdmin.HasAccess)
--   * Dealership owner (nex_dealership_settings.owner_identifier match)
--   * Manager (Config.Employees.Permissions.manager.hire == true)
-- ---------------------------------------------------------------------------
local function isAdmin(src)
    if NexAdmin and NexAdmin.HasAccess then return NexAdmin.HasAccess(src) end
    return IsPlayerAceAllowed(tostring(src), 'group.admin')
end

local function callerIdentifier(src)
    local p = ServerBridge.GetPlayer(src)
    if not p then return nil end
    return ServerBridge.GetIdentifier(p)
end

local function isDBOwnerOf(src, key)
    if NexManagement and NexManagement.OwnershipFor then
        local d = Config.Dealerships and Config.Dealerships[key]
        local own = NexManagement.OwnershipFor(key, d)
        local id  = callerIdentifier(src)
        return own.OwnerIdentifier and own.OwnerIdentifier == id
    end
    return false
end

local function isJobOwnerOf(src, key)
    if not NexManagement or not NexManagement.OwnershipFor then return false end
    local d = Config.Dealerships and Config.Dealerships[key]
    local own = NexManagement.OwnershipFor(key, d)
    if not own.OwnerJob or own.OwnerJob == '' then return false end
    local player = ServerBridge.GetPlayer(src)
    if not player then return false end
    local pjob = ServerBridge.GetJobData(player)
    return Bridge.JobAllowed(own.OwnerJob, pjob.name, pjob.grade, own.OwnerGrade or 0)
end

local function fetchEmployee(key, identifier)
    if not _G.MySQL then return nil end
    local row
    pcall(function()
        row = MySQL.single.await(
            'SELECT * FROM nex_dealership_employees WHERE dealership_key = ? AND identifier = ?',
            { key, identifier }
        )
    end)
    return row
end

-- Role resolution (highest first):
--   admin (ace)                    -> owner
--   DB owner_identifier match      -> owner
--   matches OwnerJob (config)      -> owner   (e.g. anyone on 'cardealer')
--   row in nex_dealership_employees -> that row's role
--   none of the above              -> nil  (no access)
local function callerRole(src, key)
    if isAdmin(src) then return 'owner' end
    if isDBOwnerOf(src, key) then return 'owner' end
    if isJobOwnerOf(src, key) then return 'owner' end
    local id = callerIdentifier(src)
    if not id then return nil end
    local row = fetchEmployee(key, id)
    return row and row.role or nil
end

local function rolePerm(role, perm)
    if role == 'owner' then return true end  -- owners can do anything
    local perms = ec().Permissions or {}
    local r     = perms[role]
    return r and r[perm] == true or false
end

function NexEmployees.CanManageRoster(src, key)
    return rolePerm(callerRole(src, key), 'hire')
end
function NexEmployees.CanSetCommission(src, key)
    return rolePerm(callerRole(src, key), 'setCommission')
end
function NexEmployees.CanSeeBalance(src, key)
    return rolePerm(callerRole(src, key), 'seeBalance')
end
function NexEmployees.RoleOf(src, key) return callerRole(src, key) end

-- ---------------------------------------------------------------------------
-- Commission lookup (used by sale flows)
--    Returns the commission % for a specific identifier at a specific lot.
--    Capped by Config.Employees.MaxCommission.
-- ---------------------------------------------------------------------------
function NexEmployees.CommissionFor(dealershipKey, identifier)
    if not isEnabled() or not identifier then return 0 end
    local row = fetchEmployee(dealershipKey, identifier)
    if not row then return 0 end
    local pct = tonumber(row.commission_pct) or 0
    local cap = tonumber(ec().MaxCommission) or 50
    if pct < 0 then pct = 0 end
    if pct > cap then pct = cap end
    return pct
end

-- ---------------------------------------------------------------------------
-- ox_lib callbacks (consumed by the management Employees tab)
-- ---------------------------------------------------------------------------
lib.callback.register('mgmt:employees:list', function(src, key)
    if not isEnabled() then return { rows = {}, role = nil, canHire = false } end
    if not callerRole(src, key) then return { rows = {}, role = nil, canHire = false } end

    local rows = {}
    if _G.MySQL then
        pcall(function()
            rows = MySQL.query.await(
                'SELECT * FROM nex_dealership_employees WHERE dealership_key = ? ORDER BY hired_at DESC',
                { key }
            ) or {}
        end)
    end

    -- Synthesise the owner row from settings so the UI shows them too.
    local d = Config.Dealerships and Config.Dealerships[key]
    if d and NexManagement and NexManagement.OwnershipFor then
        local own = NexManagement.OwnershipFor(key, d)
        if own.Type == 'owned' and own.OwnerIdentifier and own.OwnerIdentifier ~= '' then
            local hasOwnerRow = false
            for _, r in ipairs(rows) do
                if r.identifier == own.OwnerIdentifier then hasOwnerRow = true break end
            end
            if not hasOwnerRow then
                table.insert(rows, 1, {
                    id             = 0,
                    dealership_key = key,
                    identifier     = own.OwnerIdentifier,
                    display_name   = own.OwnerName or own.OwnerIdentifier,
                    role           = 'owner',
                    commission_pct = 0,
                    hired_at       = 0,
                })
            end
        end
    end

    local role = callerRole(src, key)
    return {
        rows           = rows,
        role           = role,
        canHire        = NexEmployees.CanManageRoster(src, key),
        canSetCommission = NexEmployees.CanSetCommission(src, key),
        roles          = ec().Roles or { 'manager', 'employee' },
        defaultPct     = tonumber(ec().DefaultCommission) or 5,
        maxPct         = tonumber(ec().MaxCommission) or 50,
    }
end)

lib.callback.register('mgmt:employees:hire', function(src, key, identifier, name, role, commission)
    if not isEnabled() then return false end
    if not NexEmployees.CanManageRoster(src, key) then return false end
    if type(identifier) ~= 'string' or identifier == '' then return false end

    role = role or 'employee'
    local cap = tonumber(ec().MaxCommission) or 50
    commission = math.max(0, math.min(cap, tonumber(commission) or (tonumber(ec().DefaultCommission) or 5)))

    if not _G.MySQL then return false end
    return pcall(function()
        MySQL.query.await([[
            INSERT INTO nex_dealership_employees
                (dealership_key, identifier, display_name, role, commission_pct, hired_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                display_name = VALUES(display_name),
                role = VALUES(role),
                commission_pct = VALUES(commission_pct)
        ]], { key, identifier, name or identifier, role, commission, os.time() })
    end)
end)

lib.callback.register('mgmt:employees:fire', function(src, key, identifier)
    if not isEnabled() then return false end
    if not NexEmployees.CanManageRoster(src, key) then return false end
    if type(identifier) ~= 'string' or identifier == '' then return false end

    if not _G.MySQL then return false end
    return pcall(function()
        MySQL.query.await(
            'DELETE FROM nex_dealership_employees WHERE dealership_key = ? AND identifier = ?',
            { key, identifier }
        )
    end)
end)

lib.callback.register('mgmt:employees:setRole', function(src, key, identifier, role)
    if not isEnabled() then return false end
    if not NexEmployees.CanManageRoster(src, key) then return false end
    if not _G.MySQL then return false end
    return pcall(function()
        MySQL.query.await(
            'UPDATE nex_dealership_employees SET role = ? WHERE dealership_key = ? AND identifier = ?',
            { role or 'employee', key, identifier }
        )
    end)
end)

lib.callback.register('mgmt:employees:setCommission', function(src, key, identifier, pct)
    if not isEnabled() then return false end
    if not NexEmployees.CanSetCommission(src, key) then return false end
    if not _G.MySQL then return false end
    local cap = tonumber(ec().MaxCommission) or 50
    pct = math.max(0, math.min(cap, tonumber(pct) or 0))
    return pcall(function()
        MySQL.query.await(
            'UPDATE nex_dealership_employees SET commission_pct = ? WHERE dealership_key = ? AND identifier = ?',
            { pct, key, identifier }
        )
    end)
end)
