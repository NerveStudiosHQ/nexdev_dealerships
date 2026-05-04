--[[
    nex_dealerships - integrations/garage.lua
    NEX Development | DONK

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

local function giveESX(player, model, plate, ctx)
    if not _G.MySQL then return false end

    local identifier = (player and player.getIdentifier and player:getIdentifier())
                       or (player and player.identifier)
    if not identifier then return false end

    local payload = json.encode({ model = joaat(model), plate = plate })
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

    return pcall(function()
        MySQL.insert.await([[
            INSERT INTO player_vehicles
                (license, citizenid, vehicle, hash, mods, plate, garage, state)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ]], { license, citizenid, model, joaat(model),
              '{}', plate, ctx.garage, ctx.state })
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

function NexGarage.Give(src, player, model, plate, dealership)
    local ctx = {
        garage     = (Config.Garage and Config.Garage.DefaultGarage) or 'pillboxgarage',
        state      = (Config.Garage and Config.Garage.State) or 1,
        dealership = dealership,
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
