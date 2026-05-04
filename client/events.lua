--[[
    nex_dealerships - client/events.lua
    NEX Development | DONK

    Net events from the server.
]]

-- Spawns a freshly purchased vehicle for the buyer and applies the
-- configured key + fuel handlers from the integrations folder.
RegisterNetEvent('nex_dealerships:spawnPurchased', function(model, plate, dealershipKey)
    local data   = dealershipKey and Config.Dealerships[dealershipKey] or nil
    local coords = data and data.PurchaseCoords
                or vector4(GetEntityCoords(PlayerPedId()), GetEntityHeading(PlayerPedId()))

    if not LoadModel(model) then
        NexNotify.Send(_L('error'), 'Failed to load vehicle model', 'error')
        return
    end

    local veh = CreateVehicle(joaat(model), coords.x, coords.y, coords.z, coords.w or 0.0, true, false)
    SetVehicleNumberPlateText(veh, plate)
    SetVehicleOnGroundProperly(veh)
    SetVehicleEngineOn(veh, true, true, false)
    SetEntityAsMissionEntity(veh, true, true)
    SetModelAsNoLongerNeeded(joaat(model))

    TaskWarpPedIntoVehicle(PlayerPedId(), veh, -1)

    NexKeys.Apply(veh, plate, model)
    NexFuel.Apply(veh, (Config.Fuel and Config.Fuel.SpawnLevel) or 100)
end)
