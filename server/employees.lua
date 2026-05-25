--[[
    nex_dealerships - server/employees.lua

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

-- Resolve the framework job to assign for this dealership. Prefers the
-- explicit Owner config (string job name or {jobName, minGrade}); falls back
-- to the Job restriction field. Returns the job name + a number that's used
-- as a ceiling for role grades (so a "manager" of a grade-4 dealership won't
-- accidentally outrank the owner).
local function dealershipJob(key)
    local d = Config.Dealerships and Config.Dealerships[key]
    if not d then return nil, nil end
    local job, ownerGrade
    if type(d.Owner) == 'string' and d.Owner ~= '' then
        job = d.Owner
    elseif type(d.Owner) == 'table' then
        job        = type(d.Owner[1]) == 'string' and d.Owner[1] or nil
        ownerGrade = tonumber(d.Owner[2])
    elseif type(d.Job) == 'string' and d.Job ~= '' then
        job = d.Job
    elseif type(d.Job) == 'table' and type(d.Job[1]) == 'string' then
        job = d.Job[1]
    end
    return job, ownerGrade
end

local function gradeForRole(role, ownerGrade)
    local grades = ec().RoleGrades or { owner = 4, manager = 3, employee = 1 }
    local g = tonumber(grades[role]) or 0
    -- The 'owner' role uses the dealership's own grade ceiling when set,
    -- so a server using Owner = {'cardealer', 2} doesn't promote owners
    -- beyond grade 2 just because the default mapping says 4.
    if role == 'owner' and ownerGrade then return ownerGrade end
    return g
end

-- Returns { ok, online, reason, skipped } so the calling lib.callback can
-- forward useful info to the UI. `skipped = true` is the "no-op success"
-- case (SyncFrameworkJob disabled, or dealership isn't job-gated).
local function syncJob(key, identifier, role)
    if ec().SyncFrameworkJob == false then return { ok = true, skipped = true } end
    if not ServerBridge or not ServerBridge.SetPlayerJobByIdentifier then
        return { ok = false, reason = 'ServerBridge.SetPlayerJobByIdentifier missing' }
    end
    local job, ownerGrade = dealershipJob(key)
    if not job then return { ok = true, skipped = true } end   -- dealership isn't job-gated
    return ServerBridge.SetPlayerJobByIdentifier(identifier, job, gradeForRole(role, ownerGrade))
end

local function revertJob(identifier)
    if ec().SyncFrameworkJob == false then return { ok = true, skipped = true } end
    if not ServerBridge or not ServerBridge.SetPlayerJobByIdentifier then
        return { ok = false, reason = 'ServerBridge.SetPlayerJobByIdentifier missing' }
    end
    local fallback = ec().FiredJob or 'unemployed'
    local grade    = tonumber(ec().FiredGrade) or 0
    return ServerBridge.SetPlayerJobByIdentifier(identifier, fallback, grade)
end

local function isEnabled()
    return ec() and ec().Enabled ~= false
end

-- ---------------------------------------------------------------------------
-- Auth: who can manage employees at this dealership?
--   * Server admin (NexAdmin.HasAccess / group.admin)
--   * Anyone NexManagement.CanManage authorises (the mgmt ace permission,
--     the DB owner_identifier, or the configured OwnerJob)
--   * Manager (Config.Employees.Permissions.manager.hire == true)
--
-- The mgmt-side check is reused here so the Employees tab matches the rest
-- of the dashboard's authorisation. Previously this file rolled its own,
-- narrower check, which left ace-permission holders unable to edit roles
-- or commission despite being able to OPEN the dashboard.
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

local function isOwnerLevel(src, key)
    if isAdmin(src) then return true end
    if NexManagement and NexManagement.CanManage then
        return NexManagement.CanManage(src, key)
    end
    return false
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
--   admin / dashboard-authorised user -> owner
--   row in nex_dealership_employees   -> that row's role
--   none of the above                 -> nil  (no access)
local function callerRole(src, key)
    if isOwnerLevel(src, key) then return 'owner' end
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

-- Online-player list for the Hire modal's picker. Same shape Set Owner uses.
lib.callback.register('mgmt:employees:onlinePlayers', function(src, key)
    if not isEnabled() then return {} end
    if not NexEmployees.CanManageRoster(src, key) then return {} end
    if not ServerBridge or not ServerBridge.GetOnlinePlayers then return {} end
    return ServerBridge.GetOnlinePlayers()
end)

-- Returns { ok, reason } so the modal can surface real errors (missing
-- player row, job not registered in QBCore.Shared.Jobs, etc.). The legacy
-- boolean return is preserved via `ok` so any older NUI caller still works.
lib.callback.register('mgmt:employees:hire', function(src, key, identifier, name, role, commission)
    if not isEnabled() then return { ok = false, reason = 'employees module disabled' } end
    if not NexEmployees.CanManageRoster(src, key) then return { ok = false, reason = 'no permission to hire' } end
    if type(identifier) ~= 'string' or identifier == '' then return { ok = false, reason = 'identifier required' } end
    if not _G.MySQL then return { ok = false, reason = 'oxmysql unavailable' } end

    role = role or 'employee'
    local cap = tonumber(ec().MaxCommission) or 50
    commission = math.max(0, math.min(cap, tonumber(commission) or (tonumber(ec().DefaultCommission) or 5)))

    local insertOk = pcall(function()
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
    if not insertOk then return { ok = false, reason = 'employee row insert failed' } end

    local job, _ = dealershipJob(key)
    if not job then
        return { ok = true, jobSynced = false,
                 message = 'Hired. Dealership has no Owner/Job config, so no framework job was assigned.' }
    end

    local res = syncJob(key, identifier, role) or {}
    if res.ok then
        local msg
        if res.skipped then
            msg = 'Hired.'
        elseif res.viaDB and res.online then
            -- Live setter refused (job missing from runtime shared table)
            -- but we wrote the DB anyway; surface so the operator knows to
            -- ask the player to relog OR to add the job to the shared list.
            msg = ('Hired. Wrote %s job to the DB (active on relog) — framework runtime rejected the live update: %s'):format(
                job, res.reason or 'unknown')
        elseif res.online then
            msg = ('Hired and granted %s job (live).'):format(job)
        else
            msg = ('Hired and granted %s job (offline write — active on next login).'):format(job)
        end
        return { ok = true, jobSynced = true, online = res.online, viaDB = res.viaDB, message = msg }
    end
    -- Hire row went in but job sync failed — keep the employee row, but
    -- tell the operator the framework side didn't take.
    return { ok = true, jobSynced = false,
             reason = res.reason,
             message = ('Hired, but framework job sync failed: %s'):format(res.reason or 'unknown') }
end)

lib.callback.register('mgmt:employees:fire', function(src, key, identifier)
    if not isEnabled() then return { ok = false, reason = 'employees module disabled' } end
    if not NexEmployees.CanManageRoster(src, key) then return { ok = false, reason = 'no permission to fire' } end
    if type(identifier) ~= 'string' or identifier == '' then return { ok = false, reason = 'identifier required' } end
    if not _G.MySQL then return { ok = false, reason = 'oxmysql unavailable' } end

    local deleteOk = pcall(function()
        MySQL.query.await(
            'DELETE FROM nex_dealership_employees WHERE dealership_key = ? AND identifier = ?',
            { key, identifier }
        )
    end)
    if not deleteOk then return { ok = false, reason = 'employee row delete failed' } end

    local res = revertJob(identifier) or {}
    if res.ok then
        return { ok = true, jobSynced = res.skipped ~= true, online = res.online }
    end
    return { ok = true, jobSynced = false, reason = res.reason }
end)

lib.callback.register('mgmt:employees:setRole', function(src, key, identifier, role)
    if not isEnabled() then return false end
    if not NexEmployees.CanManageRoster(src, key) then
        Bridge.NotifyServer(src, 'Error',
            'You do not have permission to change employee roles here.', 'error')
        return false
    end
    if not _G.MySQL then return false end
    local affected
    local ok = pcall(function()
        affected = MySQL.update.await(
            'UPDATE nex_dealership_employees SET role = ? WHERE dealership_key = ? AND identifier = ?',
            { role or 'employee', key, identifier }
        )
    end)
    if not ok then return false end
    if (tonumber(affected) or 0) == 0 then
        Bridge.NotifyServer(src, 'Error',
            'No employee row found for that identifier — hire them first.', 'error')
        return false
    end
    -- Role change → re-sync the framework grade so a freshly-promoted
    -- manager actually outranks an employee at the dealership-job gate.
    syncJob(key, identifier, role or 'employee')
    return true
end)

lib.callback.register('mgmt:employees:setCommission', function(src, key, identifier, pct)
    if not isEnabled() then return false end
    if not NexEmployees.CanSetCommission(src, key) then
        Bridge.NotifyServer(src, 'Error',
            'You do not have permission to change commission here.', 'error')
        return false
    end
    if not _G.MySQL then return false end
    local cap = tonumber(ec().MaxCommission) or 50
    pct = math.max(0, math.min(cap, tonumber(pct) or 0))
    local affected
    local ok = pcall(function()
        affected = MySQL.update.await(
            'UPDATE nex_dealership_employees SET commission_pct = ? WHERE dealership_key = ? AND identifier = ?',
            { pct, key, identifier }
        )
    end)
    if not ok then return false end
    if (tonumber(affected) or 0) == 0 then
        Bridge.NotifyServer(src, 'Error',
            'No employee row found for that identifier — hire them first.', 'error')
        return false
    end
    return true
end)
