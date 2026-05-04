--[[
    nex_dealerships - integrations/fuel.lua
    NEX Development | DONK

    User-editable fuel adapter. Sets the spawn fuel level on a freshly
    purchased vehicle using whichever fuel script is configured.

    Statebag-based scripts (ox_fuel, lj-fuel) write to Entity().state.fuel.
    Export-based scripts (LegacyFuel, cdn-fuel, ps-fuel, rcore_fuel) take
    a vehicle handle.

    Override entirely with Config.FuelFn(vehicle, level).
]]

NexFuel = NexFuel or {}

function NexFuel.Apply(vehicle, level)
    if not DoesEntityExist(vehicle) then return end

    local fn = Config and Config.FuelFn or nil
    if type(fn) == 'function' then
        pcall(fn, vehicle, level)
        return
    end

    local sys  = (Config and Config.Fuel and Config.Fuel.System) or 'none'
    local fuel = level + 0.0

    if sys == 'ox_fuel' then
        Entity(vehicle).state.fuel = fuel

    elseif sys == 'lj-fuel' then
        Entity(vehicle).state.fuel = fuel

    elseif sys == 'LegacyFuel' then
        exports['LegacyFuel']:SetFuel(vehicle, fuel)

    elseif sys == 'cdn-fuel' then
        exports['cdn-fuel']:SetFuel(vehicle, fuel)

    elseif sys == 'ps-fuel' then
        exports['ps-fuel']:SetFuel(vehicle, fuel)

    elseif sys == 'rcore_fuel' then
        exports.rcore_fuel:setFuel(vehicle, fuel)
    end

    -- always set the native level as a baseline so the in-game gauge moves
    SetVehicleFuelLevel(vehicle, fuel)
end
