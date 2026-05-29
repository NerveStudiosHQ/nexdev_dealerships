--[[
    nex_dealerships - integrations/garage.lua

    User-editable garage / persistence adapter. Writes the new vehicle to
    whichever table the active framework expects.

      ESX  -> owned_vehicles  (tries wide insert first, falls back to
                               smaller schemas - works with esx_garage,
                               esx_advancedgarage, wasabi_advgarage,
                               cgarage, loaf_garage, brutal_advancedgarage)
      QB   -> player_vehicles (qb-core stock schema)
      QBox -> player_vehicles via qbx_vehicles:CreatePlayerVehicle when
              available, otherwise the QB direct insert

    Override entirely with Config.GiveVehicleFn(src, player, model, plate, ctx).
    `ctx` contains { garage, state, dealership }.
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

-- Serialise a fresh property set (with the optional player-picked RGB) to the
-- single-encoded JSON STRING that gets stored. Passed straight to oxmysql as a
-- bound `?` value, so it is stored verbatim — never double-encoded.
local function buildPropsJSON(model, plate, ctx)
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
    return json.encode(props)
end

local function giveESX(player, model, plate, ctx)
    if not _G.MySQL then return false end

    local identifier = (player and player.getIdentifier and player:getIdentifier())
                       or (player and player.identifier)
    if not identifier then return false end

    local payload = buildPropsJSON(model, plate, ctx)
    local job     = (ctx.dealership and ctx.dealership.Society) or ''
    local stored  = (ctx.state == 0) and 0 or 1
    local parking = ctx.garage

    -- 1) wide insert
    local ok = pcall(function()
        MySQL.insert.await([[
            INSERT INTO owned_vehicles (owner, plate, vehicle, type, stored, job, parking)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        ]], { identifier, plate, payload, 'car', stored, job, parking })
    end)
    if ok then return true end

    -- 2) stored-only fallback
    ok = pcall(function()
        MySQL.insert.await([[
            INSERT INTO owned_vehicles (owner, plate, vehicle, type, stored)
            VALUES (?, ?, ?, ?, ?)
        ]], { identifier, plate, payload, 'car', stored })
    end)
    if ok then return true end

    -- 3) bare-minimum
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
    local mods = buildPropsJSON(model, plate, ctx)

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
        local ok = pcall(function()
            exports.qbx_vehicles:CreatePlayerVehicle({
                model     = model,
                citizenid = player.PlayerData.citizenid,
                plate     = plate,
                garage    = ctx.garage,
            })
        end)
        if ok then return true end
    end
    return giveQB(player, model, plate, ctx)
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
    if fw == 'esx'  then return giveESX(player, model, plate, ctx)  end
    if fw == 'qb'   then return giveQB(player, model, plate, ctx)   end
    if fw == 'qbox' then return giveQbox(player, model, plate, ctx) end
    return false
end
