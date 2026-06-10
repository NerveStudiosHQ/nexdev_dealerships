--[[
    nex_dealerships - client/events.lua

    Net events from the server.
]]

-- Spawns a freshly purchased vehicle for the buyer, hands them the keys,
-- starts the engine, fills the tank, and drops them in the driver seat.
RegisterNetEvent('nex_dealerships:spawnPurchased', function(model, plate, dealershipKey, rgb)
    local data    = dealershipKey and Config.Dealerships[dealershipKey] or nil
    local pcoords = data and data.PurchaseCoords
                  or vector4(GetEntityCoords(PlayerPedId()), GetEntityHeading(PlayerPedId()))

    if not LoadModel(model) then
        NexNotify.Send(_L('error') or 'Error',
            ('Failed to load vehicle model: %s'):format(tostring(model)), 'error')
        return
    end

    local veh = CreateVehicle(joaat(model),
        pcoords.x, pcoords.y, pcoords.z, pcoords.w or 0.0,
        true, false)

    if not veh or veh == 0 or not DoesEntityExist(veh) then
        SetModelAsNoLongerNeeded(joaat(model))
        NexNotify.Send(_L('error') or 'Error', 'Vehicle could not spawn', 'error')
        return
    end

    -- Vehicle setup BEFORE the player gets in
    SetVehicleNumberPlateText(veh, plate)
    SetVehicleOnGroundProperly(veh)
    SetEntityAsMissionEntity(veh, true, true)

    -- Native flags that make the buyer's experience smoother
    SetVehicleHasBeenOwnedByPlayer(veh, true)   -- game treats it as the player's car
    SetVehicleNeedsToBeHotwired(veh, false)     -- no hotwiring required if no keys script
    SetVehicleDoorsLocked(veh, 1)               -- unlocked
    SetVehicleDirtLevel(veh, 0.0)               -- showroom clean
    SetVehicleFixed(veh)                        -- no scratches

    -- Apply the colour the player picked at the dealership menu.
    if type(rgb) == 'table' and rgb[1] and rgb[2] and rgb[3] then
        local r, g, b = math.floor(rgb[1]), math.floor(rgb[2]), math.floor(rgb[3])
        SetVehicleModKit(veh, 0)
        SetVehicleCustomPrimaryColour(veh, r, g, b)
        SetVehicleCustomSecondaryColour(veh, r, g, b)
    end

    SetModelAsNoLongerNeeded(joaat(model))

    -- Drop the player in the driver seat
    TaskWarpPedIntoVehicle(PlayerPedId(), veh, -1)

    -- Wait one tick for the warp to complete so the engine-on stays sticky
    -- (the game can momentarily turn it off when a ped is forced into a seat)
    Wait(150)

    -- Hand over the keys via the configured integration. 'purchase' grants
    -- permanent/owned keys (the DB row was inserted before this event fired,
    -- which DB-backed key scripts like t1ger require).
    NexKeys.Apply(veh, plate, model, 'purchase')

    -- Fill the tank
    NexFuel.Apply(veh, (Config.Fuel and Config.Fuel.SpawnLevel) or 100)

    -- Force the engine on now that the player is seated. instant=true so we
    -- don't sit through the starter-motor animation; otherwiseDisabled=false
    -- so it behaves like any other running engine (player can stop it normally).
    SetVehicleEngineOn(veh, true, true, false)
    SetVehicleEngineHealth(veh, 1000.0)

    -- Tell the buyer everything is ready
    local vehName = (Vehicles[model] and Vehicles[model].name) or model
    NexNotify.Send(
        _L('success') or 'Success',
        ('Enjoy your new %s! Plate: %s'):format(vehName, plate),
        'success',
        5000
    )
end)
