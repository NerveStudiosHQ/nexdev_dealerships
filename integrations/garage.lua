--[[
    nexdev_dealerships - integrations/garage.lua

    User-editable garage / persistence adapter. Writes the new vehicle to
    whichever table the active framework expects.

      ESX  -> owned_vehicles
      QB   -> player_vehicles (qb-core stock schema)
      QBox -> player_vehicles via qbx_vehicles:CreatePlayerVehicle when
              available, otherwise the QB direct insert

    THE GARAGE-AGNOSTIC PART
    ------------------------
    Every garage resource bolts its OWN routing columns onto these tables and
    refuses to show a row that doesn't speak its dialect:

      esx_garage / esx_advancedgarage / wasabi / cgarage / loaf / brutal / okok
                          -> `parking` (garage name) + `stored` (1 = in garage)
      qb-garages / jg / okok / qs
                          -> `garage`  (garage name) + `state`  (1 = garaged)
      cd_garage           -> `in_garage` (1 = garaged) + `garage_id`
                             (cd's own ID, default 'A' — deliberately LEFT to
                             its column default; writing our garage name there
                             would route the car to a nonexistent cd garage.
                             Use Config.Garage.ExtraColumns to pin another ID.)
      ZSX_Garages         -> `parked_state` (garage name / sentinel)
                             + `disabled` = 0 + `is_impounded` = 0
                             + `impounded_time` = 0

    Writing only ONE dialect (the old code wrote `parking`+`stored`) makes the
    car invisible to any garage that reads a different column. ZSX in particular
    keys entirely off `parked_state`; with it NULL the car is in NO garage and
    the player sees "no stored vehicles in this garage".

    So we introspect the live column list (INFORMATION_SCHEMA) and populate
    EVERY routing column that actually exists. One insert, valid for all of
    them at once - no per-garage API to call, no config to match column names.

    Override entirely with Config.GiveVehicleFn(src, player, model, plate, ctx).
    `ctx` contains { garage, state, dealership, rgb }.
]]

NexGarage = NexGarage or {}

-- A COMPLETE vehicle-properties table with neutral "brand new" defaults.
--
-- We deliberately emit every field that ESX.Game.GetVehicleProperties /
-- lib.getVehicleProperties (and qb-core's equivalent) produce. Garage scripts
-- read owned_vehicles.vehicle (ESX) / player_vehicles.mods (QB) and feed it
-- straight into SetVehicleProperties; many index fields like fuelLevel,
-- engineHealth, modEngine, etc. WITHOUT nil-guards, and some reject a row that
-- doesn't "look like" a full property set. Writing the whole shape — instead
-- of a bare { model, plate } — is what makes a freshly-sold car spawn and
-- store correctly across every garage resource (esx_garage, esx_advancedgarage,
-- wasabi_advgarage, cgarage, loaf_garage, brutal_advancedgarage, ZSX_Garages,
-- jg-advancedgarages, cd_garage, qb-garages, okokGarage, …).
local function freshVehicleProps(model, plate)
    return {
        model              = joaat(model),
        plate              = plate,
        plateIndex         = 0,

        -- condition: brand new, full tank, clean.
        bodyHealth         = 1000.0,
        engineHealth       = 1000.0,
        tankHealth         = 1000.0,
        fuelLevel          = 100.0,
        dirtLevel          = 0.0,

        -- paint / colours (factory). Custom RGB is layered on in buildPropsJSON.
        color1             = 0,
        color2             = 0,
        pearlescentColor   = 0,
        wheelColor         = 0,
        interiorColor      = 0,
        dashboardColor     = 0,
        windowTint         = 0,
        xenonColor         = 255,
        neonEnabled        = { false, false, false, false },
        neonColor          = { 255, 255, 255 },
        tyreSmokeColor     = { 255, 255, 255 },

        -- wheels.
        wheels             = 0,
        modFrontWheels     = -1,
        modBackWheels      = -1,
        modCustomFrontWheels = false,
        modCustomBackWheels  = false,

        -- every cosmetic/performance mod slot: -1 = stock.
        modSpoilers        = -1,
        modFrontBumper     = -1,
        modRearBumper      = -1,
        modSideSkirt       = -1,
        modExhaust         = -1,
        modFrame           = -1,
        modGrille          = -1,
        modHood            = -1,
        modFender          = -1,
        modRightFender     = -1,
        modRoof            = -1,
        modEngine          = -1,
        modBrakes          = -1,
        modTransmission    = -1,
        modHorns           = -1,
        modSuspension      = -1,
        modArmor           = -1,
        modTurbo           = false,
        modSmokeEnabled    = false,
        modXenon           = false,
        modPlateHolder     = -1,
        modVanityPlate     = -1,
        modTrimA           = -1,
        modOrnaments       = -1,
        modDashboard       = -1,
        modDial            = -1,
        modDoorSpeaker     = -1,
        modSeats           = -1,
        modSteeringWheel   = -1,
        modShifterLeavers  = -1,
        modAPlate          = -1,
        modSpeakers        = -1,
        modTrunk           = -1,
        modHydrolic        = -1,   -- ESX's historical spelling; kept for compat
        modEngineBlock     = -1,
        modAirFilter       = -1,
        modStruts          = -1,
        modArchCover       = -1,
        modAerials         = -1,
        modTrimB           = -1,
        modTank            = -1,
        modWindows         = -1,
        modLivery          = -1,
        modRoofLivery      = -1,
        modLightbar        = -1,

        -- damage / state: undamaged.
        tyresCanBurst      = true,
        windowsBroken      = {},
        doorsBroken        = {},
        tyreBurst          = {},
        extras             = {},
    }
end

-- A fresh property set (with the optional player-picked RGB) as a Lua TABLE —
-- handed as-is to APIs that take a properties table (qbx_vehicles).
local function buildProps(model, plate, ctx)
    local props = freshVehicleProps(model, plate)
    local rgb = ctx and ctx.rgb
    if type(rgb) == 'table' and rgb[1] and rgb[2] and rgb[3] then
        local r = math.floor(tonumber(rgb[1]) or 0)
        local g = math.floor(tonumber(rgb[2]) or 0)
        local b = math.floor(tonumber(rgb[3]) or 0)
        -- Keep color1/color2 as integer paint indices (legacy ESX feeds these
        -- straight into SetVehicleColours, which errors on a table) and carry
        -- the custom RGB in customPrimaryColor/customSecondaryColor, which both
        -- legacy ESX and modern ox_lib apply. This makes the colour stick
        -- regardless of which convention the garage uses.
        props.color1                = 0
        props.color2                = 0
        props.customPrimaryColor    = { r, g, b }
        props.customSecondaryColor  = { r, g, b }
    end
    return props
end

-- The same property set as the single-encoded JSON STRING that gets stored.
-- Passed straight to oxmysql as a bound `?` value, so it is stored verbatim —
-- never double-encoded.
local function buildPropsJSON(model, plate, ctx)
    return json.encode(buildProps(model, plate, ctx))
end

-- ZSX_Garages sentinel. A brand-new car has not been parked in any specific
-- garage yet, so we mark it "garage_not_defined": ZSX shows such a row in
-- WHATEVER garage the player opens (its query is
--   ... AND parked_state = ? OR parked_state = "garage_not_defined")
-- and overwrites it with the real garage name the first time the player parks.
-- This is what makes ZSX "just work" without the operator matching garage names.
local ZSX_INITIAL_STATE = 'garage_not_defined'

-- ── Live column introspection ───────────────────────────────────────────────
-- Read once per table, cache forever (schema doesn't change at runtime). On
-- success returns a lower-cased { [column] = true } set; on failure (old
-- oxmysql / restricted DB user) returns false so callers use the legacy insert.
local _columnCache = {}
local function tableColumns(tableName)
    local cached = _columnCache[tableName]
    if cached ~= nil then return cached end

    local cols = {}
    local ok = pcall(function()
        local rows = MySQL.query.await(
            'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS '
         .. 'WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
            { tableName })
        if rows then
            for _, row in ipairs(rows) do
                local name = row.COLUMN_NAME or row.column_name
                if name then cols[string.lower(name)] = true end
            end
        end
    end)

    local result = (ok and next(cols)) and cols or false
    _columnCache[tableName] = result
    return result
end

-- Merge Config.Garage.ExtraColumns ({ column = value }) into a candidate
-- list: known columns get their value overridden, unknown ones are appended.
-- This is the operator escape hatch for garage scripts with a routing column
-- we don't know about (or to pin cd_garage's `garage_id` to a specific ID).
local function applyExtraColumns(candidates)
    local extra = Config.Garage and Config.Garage.ExtraColumns
    if type(extra) ~= 'table' then return candidates end

    local byName = {}
    for _, c in ipairs(candidates) do byName[c[1]] = c end
    for col, val in pairs(extra) do
        local name = string.lower(tostring(col))
        if byName[name] then
            byName[name][2] = val
        else
            candidates[#candidates + 1] = { name, val }
        end
    end
    return candidates
end

-- Build + run an INSERT that contains ONLY the columns this server's table
-- actually has. `candidates` is an ordered { {column, value}, ... } list; any
-- entry whose column is absent is silently dropped. Returns true on success,
-- or nil if introspection is unavailable (caller should fall back).
local function dynamicInsert(tableName, candidates)
    local cols = tableColumns(tableName)
    if not cols then return nil end
    candidates = applyExtraColumns(candidates)

    local names, marks, params = {}, {}, {}
    for _, c in ipairs(candidates) do
        if cols[c[1]] then
            names[#names + 1]   = '`' .. c[1] .. '`'
            marks[#marks + 1]   = '?'
            params[#params + 1] = c[2]
        end
    end
    if #names == 0 then return nil end

    local sql = ('INSERT INTO `%s` (%s) VALUES (%s)')
        :format(tableName, table.concat(names, ', '), table.concat(marks, ', '))
    return pcall(function() MySQL.insert.await(sql, params) end)
end

-- Backfill the routing columns on an already-existing row (used after
-- qbx_vehicles:CreatePlayerVehicle, which inserts the row but knows nothing
-- about ZSX's parked_state / disabled columns).
local function routeExistingRow(tableName, plate, garage)
    local cols = tableColumns(tableName)
    if not cols then return end

    local sets, params, taken = {}, {}, {}
    local function setIf(name, value)
        if cols[name] and not taken[name] then
            taken[name]         = true
            sets[#sets + 1]     = '`' .. name .. '` = ?'
            params[#params + 1] = value
        end
    end
    -- ExtraColumns first so an operator-pinned value wins over the built-ins.
    local extra = Config.Garage and Config.Garage.ExtraColumns
    if type(extra) == 'table' then
        for col, value in pairs(extra) do
            setIf(string.lower(tostring(col)), value)
        end
    end
    setIf('parked_state',   ZSX_INITIAL_STATE)
    setIf('parking',        garage)
    setIf('garage',         garage)
    setIf('last_garage',    garage)
    setIf('stored',         1)
    setIf('state',          1)
    setIf('in_garage',      1)     -- cd_garage
    setIf('disabled',       0)
    setIf('is_impounded',   0)
    setIf('impounded_time', 0)
    if #sets == 0 then return end

    params[#params + 1] = plate
    pcall(function()
        MySQL.update.await(
            ('UPDATE `%s` SET %s WHERE `plate` = ?')
                :format(tableName, table.concat(sets, ', ')), params)
    end)
end

local function giveESX(player, model, plate, ctx)
    if not _G.MySQL then return false end

    local identifier = (player and player.getIdentifier and player:getIdentifier())
                       or (player and player.identifier)
    if not identifier then return false end

    local payload = buildPropsJSON(model, plate, ctx)
    local job     = (ctx.dealership and ctx.dealership.Society) or ''
    local stored  = (ctx.state == 0) and 0 or 1   -- 1 = sitting in the garage
    local garage  = ctx.garage

    -- Preferred path: one insert that fills every routing column the table has,
    -- so the car is simultaneously visible to esx_garage, esx_advancedgarage,
    -- wasabi_advgarage, cgarage, loaf_garage, brutal_advancedgarage AND ZSX.
    local ok = dynamicInsert('owned_vehicles', {
        { 'owner',          identifier },
        { 'plate',          plate },
        { 'vehicle',        payload },
        { 'type',           'car' },
        { 'job',            job },
        { 'stored',         stored },            -- ESX: 1 = in garage
        { 'state',          stored },            -- some ESX forks mirror QB
        { 'in_garage',      stored },            -- cd_garage
        { 'parking',        garage },            -- esx_advancedgarage et al.
        { 'garage',         garage },            -- misc forks
        { 'last_garage',    garage },
        { 'parked_state',   ZSX_INITIAL_STATE }, -- ZSX_Garages
        { 'disabled',       0 },                 -- ZSX filters `disabled` = 0
        { 'is_impounded',   0 },                 -- ZSX
        { 'impounded_time', 0 },                 -- ZSX
    })
    if ok then return true end
    if ok == false then return false end         -- insert ran but was rejected

    -- Legacy fallback ladder (introspection unavailable: old oxmysql / locked
    -- down DB user). Widest -> narrowest, same as before.
    ok = pcall(function()
        MySQL.insert.await([[
            INSERT INTO owned_vehicles (owner, plate, vehicle, type, stored, job, parking)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ]], { identifier, plate, payload, 'car', stored, job, garage })
    end)
    if ok then return true end

    ok = pcall(function()
        MySQL.insert.await([[
            INSERT INTO owned_vehicles (owner, plate, vehicle, type, stored)
            VALUES (?, ?, ?, ?, ?)
        ]], { identifier, plate, payload, 'car', stored })
    end)
    if ok then return true end

    ok = pcall(function()
        MySQL.insert.await([[
            INSERT INTO owned_vehicles (owner, plate, vehicle, type)
            VALUES (?, ?, ?, ?)
        ]], { identifier, plate, payload, 'car' })
    end)
    return ok
end

local function giveQB(player, model, plate, ctx)
    if not _G.MySQL then return false end

    local pd        = player and player.PlayerData or nil
    local citizenid = pd and pd.citizenid
    local license   = pd and pd.license
    if not citizenid then return false end

    -- A full property set in `mods` (not '{}') so qb-garages / advanced QB
    -- garages spawn the car with correct condition + the chosen colour.
    local mods   = buildPropsJSON(model, plate, ctx)
    local stored = (ctx.state == 0) and 0 or 1

    local ok = dynamicInsert('player_vehicles', {
        { 'license',        license },
        { 'citizenid',      citizenid },
        { 'vehicle',        model },              -- qb stores the spawn name here
        { 'hash',           joaat(model) },
        { 'mods',           mods },               -- ...and the JSON props here
        { 'plate',          plate },
        { 'garage',         ctx.garage },         -- qb-garages
        { 'last_garage',    ctx.garage },
        { 'parked_state',   ZSX_INITIAL_STATE },  -- ZSX_Garages
        { 'state',          ctx.state },          -- qb: 1 = garaged
        { 'stored',         stored },             -- some QB forks
        { 'in_garage',      stored },             -- cd_garage
        { 'fuel',           100 },
        { 'engine',         1000.0 },
        { 'body',           1000.0 },
        { 'disabled',       0 },                  -- ZSX
        { 'is_impounded',   0 },                  -- ZSX
        { 'impounded_time', 0 },                  -- ZSX
    })
    if ok then return true end
    if ok == false then return false end

    -- Legacy fallback (introspection unavailable): qb-core stock schema.
    return pcall(function()
        MySQL.insert.await([[
            INSERT INTO player_vehicles
                (license, citizenid, vehicle, hash, mods, plate, garage, state)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ]], { license, citizenid, model, joaat(model),
              mods, plate, ctx.garage, ctx.state })
    end)
end

local function giveQbox(player, model, plate, ctx)
    if GetResourceState('qbx_vehicles') == 'started' then
        local ok, vehicleId = pcall(function()
            -- CreatePlayerVehicle has NO top-level `plate` field — the stored
            -- plate comes from props.plate, and qbx generates a RANDOM one
            -- when it's absent. Passing the full props table keeps OUR plate
            -- (the one on the spawned car, the keys, the loan row) on the DB
            -- row, and gives garages a complete property set instead of
            -- qbx's minimal default.
            return exports.qbx_vehicles:CreatePlayerVehicle({
                model     = model,
                citizenid = player.PlayerData.citizenid,
                garage    = ctx.garage,
                props     = buildProps(model, plate, ctx),
            })
        end)
        if ok and vehicleId then
            -- qbx_vehicles inserts the row but doesn't speak ZSX's dialect;
            -- backfill parked_state / disabled / etc. so ZSX can see it too.
            routeExistingRow('player_vehicles', plate, ctx.garage)
            return true
        end
    end
    return giveQB(player, model, plate, ctx)
end

-- ── Cache-based garage sync ──────────────────────────────────────────────────
-- We write and delete vehicle rows straight in the DB. Garage scripts that keep
-- an in-memory list (ZSX_Garages) don't re-read the DB on their own, so a
-- just-financed car is missing from the garage and a just-repossessed one
-- lingers until the player reconnects. Calling this after any give/remove
-- re-syncs that player's list. Used by purchases, financing, repo and sell.
-- Best-effort; never throws.
--
-- NOTE: ZSX's RefreshVehiclesListForPlayer can't evict a player's *last*
-- vehicle (its query returns nothing, so it skips the cache update). The common
-- case — player still owns at least one other vehicle — is handled correctly.
function NexGarage.Refresh(src)
    if not src then return end
    local id = tonumber(src) or src

    -- ZSX_Garages: re-read this player's vehicles into its in-memory cache.
    if GetResourceState('ZSX_Garages') == 'started' then
        pcall(function() exports.ZSX_Garages:RefreshVehiclesListForPlayer(id) end)
    end

    -- jaksam's vehicles_keys mirrors the player's OWNED vehicles from the DB
    -- into its own cache, so a just-bought car's keys wouldn't work (and a
    -- just-sold/repossessed car's keys would linger) until reconnect.
    if GetResourceState('vehicles_keys') == 'started' then
        pcall(function() exports['vehicles_keys']:refreshPlayerOwnedVehicles(id, true) end)
    end

    -- Escape hatch for any other cache-based garage resource.
    local hook = Config.Garage and Config.Garage.OnRefresh
    if type(hook) == 'function' then pcall(hook, id) end
end

function NexGarage.Give(src, player, model, plate, dealership, extras)
    local ctx = {
        garage     = (Config.Garage and Config.Garage.DefaultGarage) or 'pillboxgarage',
        state      = (Config.Garage and Config.Garage.State) or 1,
        dealership = dealership,
        rgb        = extras and extras.rgb or nil,
    }

    -- Optional override
    local fn = Config.GiveVehicleFn
    if type(fn) == 'function' then
        local ok, result = pcall(fn, src, player, model, plate, ctx)
        if ok and result == true then return true end
    end

    local fw = Bridge and Bridge.Framework or nil
    local ok = false
    if     fw == 'esx'  then ok = giveESX(player, model, plate, ctx)
    elseif fw == 'qb'   then ok = giveQB(player, model, plate, ctx)
    elseif fw == 'qbox' then ok = giveQbox(player, model, plate, ctx) end

    -- The row is now correct in the DB. Push it into any cache-based garage so
    -- the freshly financed/purchased car appears without a reconnect, then run
    -- the optional operator hook. Best-effort, never fails the sale.
    if ok then
        NexGarage.Refresh(src)
        local hook = Config.Garage and Config.Garage.OnGiven
        if type(hook) == 'function' then
            pcall(hook, src, player, model, plate, ctx)
        end
    end
    return ok
end
