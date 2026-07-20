--[[
    nexdev_dealerships - integrations/zsx_vehicles.lua

    ZSX_Garages vehicle-list sync (server side).

    THE PROBLEM
    -----------
    ZSX_Garages renders its garage list from its OWN vehicle catalogue
    (ZSX_Garages/shared/config_vehicles.lua). For every owned_vehicles /
    player_vehicles row it resolves the stored model HASH against that
    catalogue to get the brand + label shown in the UI. A model that is not
    in the catalogue simply never appears in the garage list — the DB row is
    perfect, the car parks fine, keys work, but the list stays empty.

    The shipped catalogue only contains stock GTA models, so every CUSTOM /
    addon car a dealership sells is invisible in ZSX garages. (ZSX's own
    config comment says you must add entries for custom vehicles.) This has
    nothing to do with HOW the car was bought — cash and financed purchases
    write identical rows.

    THE FIX
    -------
    Mirror the dealership catalogue (DB table nexdev_dealership_vehicles, the
    same data /dealershipadmin manages) into ZSX's config_vehicles.lua.
    Entries are appended AFTER the stock table between marker comments as
        Config.Vehicles[#Config.Vehicles + 1] = { brand = ..., label = ..., model = ... }
    statements, so ZSX's own entries are never touched and re-running the
    sync just regenerates our block. Models ZSX already knows are skipped.

    Models that later get REMOVED from the dealership catalogue are kept in
    the block: players still own those cars, and dropping the entry would
    make them invisible again.

    ZSX (like any FiveM resource) only reads shared scripts at start, so the
    console prints a reminder to `ensure ZSX_Garages` after the file changed.

    Disable with Config.Garage.SyncZSXVehicleList = false.
]]

NexZSX = NexZSX or {}

local TARGET_RESOURCE = 'ZSX_Garages'
local TARGET_FILE     = 'shared/config_vehicles.lua'

local MARK_BEGIN = '-- >>> nexdev_dealerships auto-sync (generated - edits between these markers are overwritten)'
local MARK_END   = '-- <<< nexdev_dealerships auto-sync'

local function enabled()
    if Config.Garage and Config.Garage.SyncZSXVehicleList == false then return false end
    return GetResourceState(TARGET_RESOURCE) ~= 'missing'
end

-- One generated line per vehicle. The format doubles as the parse format for
-- carrying forward entries of models no longer in the dealership catalogue.
local function entryLine(e)
    return ('Config.Vehicles[#Config.Vehicles + 1] = { brand = %q, label = %q, model = %q }')
        :format(e.brand, e.label, e.model)
end

local function parseBlockEntries(block, into)
    for brand, label, model in
        block:gmatch('{ brand = "(.-)", label = "(.-)", model = "(.-)" }') do
        local key = string.lower(model)
        if not into[key] then
            into[key] = { brand = brand, label = label, model = model }
        end
    end
end

-- Split the current file into (content without our block, our previous block).
local function splitContent(content)
    local s = content:find(MARK_BEGIN, 1, true)
    if not s then return content, nil end
    local e = content:find(MARK_END, s, true)
    if not e then return content, nil end
    e = e + #MARK_END - 1
    local block  = content:sub(s, e)
    local before = content:sub(1, s - 1):gsub('%s+$', '')
    local after  = content:sub(e + 1):gsub('^[^\n]*\n?', '')
    return before .. (after ~= '' and ('\n' .. after) or ''), block
end

function NexZSX.Sync()
    if not enabled() then return end

    local content = LoadResourceFile(TARGET_RESOURCE, TARGET_FILE)
    if type(content) ~= 'string' or content == '' then
        print(('^3[nexdev_dealerships]^7 could not read %s/%s - add your dealership '
            .. 'vehicles to it manually or they will not show in ZSX garages.')
            :format(TARGET_RESOURCE, TARGET_FILE))
        return
    end

    local native, prevBlock = splitContent(content)

    -- Models ZSX's own catalogue already resolves (matched by spawn name;
    -- ZSX joaat()s these to compare with the hash stored in the vehicle row).
    local known = {}
    for model in native:gmatch('model%s*=%s*["\']([^"\']+)["\']') do
        known[string.lower(model)] = true
    end

    -- Start from the previous block so cars sold in the past stay visible
    -- even after their model leaves the catalogue, then overlay the live
    -- catalogue (current name/brand win).
    local entries = {}
    if prevBlock then parseBlockEntries(prevBlock, entries) end
    for model, v in pairs(Vehicles or {}) do
        local key = string.lower(tostring(v.model or model))
        entries[key] = {
            brand = tostring(v.brand or 'Generic'),
            label = tostring(v.name or v.model or model),
            model = tostring(v.model or model),
        }
    end

    local missing = {}
    for key, e in pairs(entries) do
        if not known[key] then missing[#missing + 1] = e end
    end
    if #missing == 0 then
        -- Nothing to add; if a stale block lingers (e.g. ZSX merged the
        -- entries upstream) leave the file untouched.
        return
    end
    table.sort(missing, function(a, b) return a.model < b.model end)

    local lines = { MARK_BEGIN }
    lines[#lines + 1] = '-- Custom dealership vehicles mirrored from nexdev_dealerships so they show'
    lines[#lines + 1] = '-- in the garage list. Managed automatically; disable via'
    lines[#lines + 1] = '-- Config.Garage.SyncZSXVehicleList = false in nexdev_dealerships.'
    for _, e in ipairs(missing) do
        lines[#lines + 1] = entryLine(e)
    end
    lines[#lines + 1] = MARK_END
    local block = table.concat(lines, '\n')

    -- No-op write guard: identical block means the file is already current.
    if prevBlock and prevBlock == block then return end

    local newContent = native:gsub('%s+$', '') .. '\n\n' .. block .. '\n'
    local ok = SaveResourceFile(TARGET_RESOURCE, TARGET_FILE, newContent, -1)
    if not ok then
        print(('^3[nexdev_dealerships]^7 failed to write %s/%s (file permissions?). '
            .. 'Add your dealership vehicles to it manually or they will not '
            .. 'show in ZSX garages.'):format(TARGET_RESOURCE, TARGET_FILE))
        return
    end

    print(('^5[nexdev_dealerships]^7 synced %d custom vehicle(s) into %s/%s - '
        .. 'restart it (^5ensure %s^7) to make them visible in garages.')
        :format(#missing, TARGET_RESOURCE, TARGET_FILE, TARGET_RESOURCE))
end

-- Debounced entry point used by server/admin.lua (boot, add/edit, delete,
-- import). Collapses bursts (e.g. a 200-model import) into one file write.
local pending = false
function NexZSX.QueueSync()
    if not enabled() then return end
    if pending then return end
    pending = true
    CreateThread(function()
        Wait(3000)
        pending = false
        local ok, err = pcall(NexZSX.Sync)
        if not ok then
            print('^3[nexdev_dealerships]^7 ZSX vehicle-list sync failed: ' .. tostring(err))
        end
    end)
end
