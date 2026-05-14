--[[
    nex_dealerships - integrations/keys.lua
    NEX Development | DONK

    User-editable vehicle-keys adapter. Hands the new vehicle's keys to
    the player using the configured keys script. To add a new keys
    script, drop another branch into NexKeys.Apply.

    Override entirely with Config.KeyFn(vehicle, plate, model).
]]

NexKeys = NexKeys or {}

local function pickSystem()
    local sel = (Config and Config.Keys and Config.Keys.System) or 'auto'
    if sel ~= 'auto' then return sel end
    if GetResourceState('qb-vehiclekeys') == 'started' then return 'qb-vehiclekeys' end
    if GetResourceState('wasabi_carlock') == 'started' then return 'wasabi_carlock' end
    if GetResourceState('qs-vehiclekeys') == 'started' then return 'qs-vehiclekeys' end
    if GetResourceState('mk_vehiclekeys') == 'started' then return 'mk_vehiclekeys' end
    if GetResourceState('t1ger_keys')     == 'started' then return 't1ger_keys'     end
    if GetResourceState('vehicles_keys')  == 'started' then return 'jaksam'         end
    return 'none'
end

function NexKeys.Apply(vehicle, plate, model)
    if not plate or plate == '' then return end

    local fn = (Config and (Config.KeyFn or Config.KeyExport)) or nil
    if type(fn) == 'function' then
        local ok, err = pcall(fn, vehicle, plate, model)
        if not ok then print('[nex_dealerships] KeyFn error:', err) end
        return
    end

    local sys = pickSystem()
    if sys == 'none' then return end

    if sys == 'qb-vehiclekeys' then
        TriggerEvent('vehiclekeys:client:SetOwner', plate)

    elseif sys == 'wasabi_carlock' then
        -- wasabi_carlock's GiveKey is a server export taking source. The
        -- escrowed server.lua listens for nex_dealerships:keys:wasabi.
        TriggerServerEvent('nex_dealerships:keys:wasabi', plate)

    elseif sys == 'qs-vehiclekeys' then
        TriggerServerEvent('qs-vehiclekeys:server:GiveKeys', plate, model)

    elseif sys == 'mk_vehiclekeys' then
        -- mk_vehiclekeys's documented client export is AddKey(vehicleEntity).
        -- Pass the actual vehicle handle when we have it; fall back to the
        -- legacy qb-vehiclekeys compat event (which mk_vehiclekeys also
        -- listens for and resolves to a vehicle by plate).
        if vehicle and vehicle ~= 0 and DoesEntityExist(vehicle) then
            local ok = pcall(function()
                exports['mk_vehiclekeys']:AddKey(vehicle)
            end)
            if not ok then
                TriggerEvent('vehiclekeys:client:SetOwner', plate)
            end
        else
            TriggerEvent('vehiclekeys:client:SetOwner', plate)
        end

    elseif sys == 't1ger_keys' then
        TriggerServerEvent('t1ger_keys:addNew', plate)

    elseif sys == 'jaksam' then
        TriggerEvent('vehicles_keys:setOwner', plate)
    end
end
