--[[
    nexdev_dealerships - client/utils.lua

    Core client helpers. Loaded first via fxmanifest. Owns model loading,
    the runtime dealership state, the inventory check, and the vehicle
    stat helpers.

    Integration code (target / textui / keys / fuel) lives in the
    integrations/ folder so it can stay user-editable when the rest of
    this file is escrowed.
]]

Dealership = {
    current         = nil,
    previewVeh      = 0,
    previewCam      = 0,
    previewModel    = nil,
    previewRGB      = nil, -- { r, g, b } of the player-picked colour, or nil
    spawnedPeds     = {},
    spawnedBlips    = {},
    spawnedDisplays = {}, -- key -> { vehHandle, vehHandle, ... }
    spawnedMarkers  = {}, -- key -> true (the render thread reads this as its keep-alive flag)
}

-- ---------------------------------------------------------------------------
-- Asset loading
-- ---------------------------------------------------------------------------
function LoadModel(model)
    if type(model) == 'string' then model = joaat(model) end
    -- Don't gate on IsModelInCdimage - some addon vehicles fail this check
    -- but still load. Trust HasModelLoaded as the source of truth.
    RequestModel(model)
    local timeout = GetGameTimer() + 5000
    while not HasModelLoaded(model) and GetGameTimer() < timeout do
        Wait(10)
    end
    return HasModelLoaded(model)
end

function LoadAnim(dict)
    if HasAnimDictLoaded(dict) then return true end
    RequestAnimDict(dict)
    local timeout = GetGameTimer() + 5000
    while not HasAnimDictLoaded(dict) and GetGameTimer() < timeout do
        Wait(10)
    end
    return HasAnimDictLoaded(dict)
end

-- ---------------------------------------------------------------------------
-- Player job (across frameworks)
-- ---------------------------------------------------------------------------
function GetPlayerJobData()
    if Bridge.Framework == 'esx' then
        local d = Bridge.Core.GetPlayerData()
        return { name = d and d.job and d.job.name or 'unemployed', grade = d and d.job and d.job.grade or 0 }
    elseif Bridge.Framework == 'qb' then
        local d = Bridge.Core.Functions.GetPlayerData()
        return { name = d and d.job and d.job.name or 'unemployed', grade = d and d.job and d.job.grade and d.job.grade.level or 0 }
    elseif Bridge.Framework == 'qbox' then
        local d = exports.qbx_core:GetPlayerData()
        return { name = d and d.job and d.job.name or 'unemployed', grade = d and d.job and d.job.grade and d.job.grade.level or 0 }
    end
    return { name = 'unemployed', grade = 0 }
end

function GetPlayerJob() return GetPlayerJobData().name end

-- ---------------------------------------------------------------------------
-- Inventory check (used by data.RequiredItem)
-- ---------------------------------------------------------------------------
function HasInventoryItem(item)
    if not item then return true end
    if Bridge.HasOxInv then
        return (exports.ox_inventory:Search('count', item) or 0) > 0
    elseif Bridge.Framework == 'qb' or Bridge.Framework == 'qbox' then
        local pd = (Bridge.Framework == 'qb' and Bridge.Core.Functions.GetPlayerData() or exports.qbx_core:GetPlayerData())
        for _, v in pairs(pd.items or {}) do
            if v and v.name == item and (v.amount or v.count or 0) > 0 then return true end
        end
        return false
    elseif Bridge.Framework == 'esx' then
        local items = Bridge.Core.GetPlayerData().inventory
        for _, v in pairs(items or {}) do
            if v.name == item and (v.count or 0) > 0 then return true end
        end
        return false
    end
    return true
end

-- ---------------------------------------------------------------------------
-- Dealership filtering
-- ---------------------------------------------------------------------------
-- Accept Categories as either an array { 'sedans', 'boats' } or the legacy
-- map { sedans = true, boats = false }. Returns a fast-lookup set.
local function categorySet(cats)
    local out = {}
    if type(cats) ~= 'table' then return out end
    if cats[1] ~= nil then
        for _, c in ipairs(cats) do out[c] = true end
    else
        for c, on in pairs(cats) do if on then out[c] = true end end
    end
    return out
end

function GetDealershipVehicles(dealershipKey)
    local data = Config.Dealerships[dealershipKey]
    if not data then return {} end

    local cats   = categorySet(data.Categories)
    local hidden = {}
    if type(data.HiddenModels) == 'table' then
        for _, m in ipairs(data.HiddenModels) do hidden[m] = true end
    end

    -- Per-dealership price overrides from nexdev_dealership_stock.price_override.
    -- Server-side purchase already uses NexStock.PriceFor; this query is here
    -- so the browse menu DISPLAYS the same number the player will be charged.
    -- pcall + best-effort so the menu still opens when oxmysql is down.
    local priceOverrides = {}
    pcall(function()
        local resp = lib.callback.await('nexdev_dealerships:priceOverrides', false, dealershipKey)
        if type(resp) == 'table' then priceOverrides = resp end
    end)

    -- In-stock filter. When the server enforces stock for this lot (owned lot +
    -- EnforceOnOwned, or public lot + EnforceOnPublic) and Config.Stock.HideOutOfStock
    -- is on, only surface models with a positive on-hand count so players never
    -- see — or try to buy — a sold-out car. `applies = false` (self-service lots
    -- or stock disabled) leaves the full catalog visible. Defaults on; existing
    -- installs without the config key still get the new behaviour.
    local stockLevels, hideOutOfStock = {}, false
    if (Config.Stock and Config.Stock.HideOutOfStock) ~= false then
        pcall(function()
            local resp = lib.callback.await('nexdev_dealerships:stockLevels', false, dealershipKey)
            if type(resp) == 'table' and resp.applies then
                hideOutOfStock = true
                stockLevels = (type(resp.levels) == 'table' and resp.levels) or {}
            end
        end)
    end

    local list = {}
    for _, v in pairs(Vehicles) do
        if v.category and cats[v.category] and not hidden[v.model] then
            -- Per-vehicle dealership allowlist (set via the admin panel).
            -- An empty allowlist is a valid state and means "sells nowhere",
            -- so the membership check runs whenever the field is a table.
            local ok = true
            if type(v.dealerships) == 'table' then
                ok = false
                for _, k in ipairs(v.dealerships) do
                    if k == dealershipKey then ok = true break end
                end
            end
            -- Game-build gating. `supported`/`minBuild` are stamped server-side
            -- (default supported=true for base-game/addon models). In 'hide'
            -- mode, drop the ones this server's build can't run so they never
            -- reach the menu at all.
            local gb        = Config.GameBuild or {}
            local supported = v.supported ~= false
            local hideIt    = gb.Enabled ~= false and gb.Mode == 'hide' and not supported

            -- Drop sold-out models when this lot enforces stock (see above).
            local outOfStock = hideOutOfStock and (tonumber(stockLevels[v.model]) or 0) <= 0

            if ok and not hideIt and not outOfStock then
                -- Shallow-copy so we don't mutate the shared Vehicles entry
                -- with a per-dealership price override.
                local entry = { model = v.model, name = v.name, brand = v.brand,
                                category = v.category, price = v.price, hash = v.hash,
                                dealerships = v.dealerships,
                                minBuild = v.minBuild or 0, supported = supported }
                local override = priceOverrides[v.model]
                if override and override > 0 then entry.price = override end
                list[#list + 1] = entry
            end
        end
    end
    table.sort(list, function(a, b) return (a.price or 0) < (b.price or 0) end)
    return list
end

-- ---------------------------------------------------------------------------
-- Native 3D draw fallback (used by the proximity prompt)
-- ---------------------------------------------------------------------------
function DrawText3D(x, y, z, text)
    local cam = GetGameplayCamCoord()
    local dist = #(vector3(x, y, z) - cam)
    local scale = math.max(0.3, 0.6 - (dist * 0.05))
    SetDrawOrigin(x, y, z, 0)
    SetTextScale(0.0, scale)
    SetTextFont(0)
    SetTextProportional(1)
    SetTextColour(255, 255, 255, 215)
    SetTextOutline()
    SetTextEntry('STRING')
    SetTextCentre(true)
    AddTextComponentString(text)
    DrawText(0.0, 0.0)
    ClearDrawOrigin()
end

-- ---------------------------------------------------------------------------
-- Vehicle stats (0..100)
--
-- Normalised from real handling.meta values. Windows are tuned against a
-- survey of ~50 stock GTA V vehicles so they spread evenly: a Tractor lands
-- under 20, a Premier ~25-35, a Sultan ~45-55, a Comet ~65-75, an Adder /
-- Krieger ~90-100. Tweak the windows below if your handling overrides shift
-- the population (e.g. realistic-handling packs).
-- ---------------------------------------------------------------------------

-- handling.meta windows (lo = "near worst stock vehicle", hi = "best stock
-- vehicle without a 0% / 100% cluster"). p50 should land near the middle.
local W = {
    speed         = { 20.0,  50.0 }, -- m/s         (fInitialDriveMaxFlatVel)
    acceleration  = { 0.10,  0.42 }, -- multiplier  (fInitialDriveForce / GetVehicleModelAcceleration)
    braking       = { 0.45,  1.20 }, -- multiplier  (fBrakeForce / GetVehicleModelMaxBraking)
    traction      = { 1.30,  2.80 }, -- multiplier  (fTractionCurveMax / GetVehicleModelMaxTraction)
    -- derived (model path = avg of brake+traction; entity path = lateral grip + steering lock)
    handlingModel  = { 1.00, 1.95 },
    handlingEntity = { 0.45, 0.95 },
}

local function norm(value, lo, hi)
    if not value or hi == lo then return 0 end
    local t = (value - lo) / (hi - lo)
    if t < 0 then t = 0 elseif t > 1 then t = 1 end
    return math.floor(t * 100 + 0.5)
end

-- ---------------------------------------------------------------------------
-- Read all five handling.meta floats off a spawned entity, retrying for up
-- to N frames since GetVehicleHandlingFloat returns 0 for the first tick or
-- two after CreateVehicle while the engine attaches CHandlingData.
-- ---------------------------------------------------------------------------
local function readHandling(veh, maxFrames)
    maxFrames = maxFrames or 12
    local read = function(field)
        return GetVehicleHandlingFloat(veh, 'CHandlingData', field)
    end
    local maxSpeed
    for _ = 1, maxFrames do
        maxSpeed = read('fInitialDriveMaxFlatVel')
        if maxSpeed and maxSpeed > 0.0 then break end
        Wait(0)
    end
    if not maxSpeed or maxSpeed <= 0.0 then return nil end

    return {
        maxSpeed   = maxSpeed,
        driveForce = read('fInitialDriveForce'),
        brakeForce = read('fBrakeForce'),
        tractMax   = read('fTractionCurveMax'),
        tractLat   = read('fTractionCurveLateral'),
        steeringLk = read('fSteeringLock'),
    }
end

-- ---------------------------------------------------------------------------
-- Read the same five floats off the model metadata. Doesn't require an
-- entity, but the natives only work after RequestModel + HasModelLoaded.
-- ---------------------------------------------------------------------------
local function readModelStats(model)
    if type(model) == 'string' then model = joaat(model) end
    if not LoadModel(model) then return nil end

    local r = {
        maxSpeed   = GetVehicleModelEstimatedMaxSpeed(model),
        driveForce = GetVehicleModelAcceleration(model),
        brakeForce = GetVehicleModelMaxBraking(model),
        tractMax   = GetVehicleModelMaxTraction(model),
        tractLat   = nil,
        steeringLk = nil,
    }
    SetModelAsNoLongerNeeded(model)

    if not r.maxSpeed or r.maxSpeed <= 0.0 then return nil end
    return r
end

-- ---------------------------------------------------------------------------
-- Last-resort fallback: derive plausible stats from the catalog price tier
-- when the natives refuse to cooperate. NEVER returns identical numbers
-- across vehicles - the buyer always sees movement on the bars.
-- ---------------------------------------------------------------------------
local function statsFromPrice(model, category)
    local entry = Vehicles and Vehicles[model] or nil
    local price = entry and entry.price or 50000
    local cat   = category or (entry and entry.category) or 'sedans'

    -- Map price (log-ish) to a 0..100 baseline
    local p = math.log10(math.max(1000, price))   -- 3 .. 7 typically
    local base = math.max(15, math.min(95, math.floor(((p - 3.0) / 4.0) * 100)))

    -- Category bias - supers get more speed, offroad more traction, etc.
    local bias = ({
        super          = { speed = 10, acceleration = 10, handling =  5, braking =  5, traction =  0 },
        sports         = { speed =  5, acceleration =  8, handling =  8, braking =  5, traction =  3 },
        sportsclassics = { speed =  3, acceleration =  3, handling =  0, braking = -2, traction = -2 },
        muscle         = { speed =  4, acceleration =  6, handling = -5, braking = -3, traction =  0 },
        coupes         = { speed =  2, acceleration =  3, handling =  4, braking =  2, traction =  3 },
        sedans         = { speed =  0, acceleration =  0, handling =  0, braking =  0, traction =  0 },
        suvs           = { speed = -3, acceleration = -3, handling = -5, braking = -3, traction =  4 },
        offroad        = { speed = -8, acceleration = -3, handling = -8, braking = -2, traction = 12 },
        motorcycles    = { speed =  6, acceleration = 12, handling = 10, braking = -5, traction = -3 },
        compacts       = { speed = -3, acceleration =  2, handling =  3, braking =  0, traction =  0 },
        vans           = { speed = -6, acceleration = -6, handling = -8, braking = -4, traction = -2 },
        utility        = { speed = -10, acceleration = -8, handling = -10, braking = -2, traction =  0 },
        industrial     = { speed = -12, acceleration = -10, handling = -12, braking = -3, traction = -2 },
        commercial     = { speed = -10, acceleration = -8, handling = -10, braking = -3, traction = -2 },
        boats          = { speed =  0, acceleration = -3, handling = -5, braking = -8, traction =  0 },
        helicopters    = { speed =  4, acceleration =  4, handling =  6, braking =  0, traction =  0 },
        planes         = { speed = 10, acceleration =  4, handling =  4, braking =  0, traction =  0 },
        cycles         = { speed = -25, acceleration = -20, handling = 5, braking = -10, traction = -5 },
    })[cat] or { speed = 0, acceleration = 0, handling = 0, braking = 0, traction = 0 }

    local function clamp(v) return math.max(5, math.min(98, v)) end
    return {
        speed        = clamp(base + bias.speed),
        acceleration = clamp(base + bias.acceleration),
        braking      = clamp(base + bias.braking),
        traction     = clamp(base + bias.traction),
        handling     = clamp(base + bias.handling),
    }
end

-- ---------------------------------------------------------------------------
-- Public API
-- ---------------------------------------------------------------------------
local function normalise(raw, useEntityHandling)
    local cornering
    if useEntityHandling and raw.tractLat then
        cornering = ((raw.tractLat   or 17.0) / 24.0) * 0.6
                  + ((raw.steeringLk or 0.65) / 0.9) * 0.4
        return {
            speed        = norm(raw.maxSpeed,   W.speed[1],          W.speed[2]),
            acceleration = norm(raw.driveForce, W.acceleration[1],   W.acceleration[2]),
            braking      = norm(raw.brakeForce, W.braking[1],        W.braking[2]),
            traction     = norm(raw.tractMax,   W.traction[1],       W.traction[2]),
            handling     = norm(cornering,      W.handlingEntity[1], W.handlingEntity[2]),
        }
    end
    cornering = ((raw.brakeForce or 0.6) + (raw.tractMax or 1.5)) * 0.5
    return {
        speed        = norm(raw.maxSpeed,   W.speed[1],         W.speed[2]),
        acceleration = norm(raw.driveForce, W.acceleration[1],  W.acceleration[2]),
        braking      = norm(raw.brakeForce, W.braking[1],       W.braking[2]),
        traction     = norm(raw.tractMax,   W.traction[1],      W.traction[2]),
        handling     = norm(cornering,      W.handlingModel[1], W.handlingModel[2]),
    }
end

-- ---------------------------------------------------------------------------
-- Public API
--
-- Stats are derived deterministically from the catalog price + category.
-- This skips the model/entity native dance entirely - DLC handling.meta
-- isn't reliably reachable from script-land, so trying to read it just
-- produces stale or identical numbers. Average data, computed every call,
-- guarantees the bars always reflect THIS vehicle.
-- ---------------------------------------------------------------------------
function GetVehicleStats(model)
    local entry = Vehicles and Vehicles[model] or nil
    return statsFromPrice(model, entry and entry.category)
end

-- Kept for API compatibility; the entity path is no longer used by the NUI
-- callback, but external resources may still call it.
function GetVehicleStatsFromEntity(veh)
    if not veh or veh == 0 or not DoesEntityExist(veh) then return nil end
    local raw = readHandling(veh, 12)
    if not raw then return nil end
    return normalise(raw, true)
end
