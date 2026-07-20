--[[
    nexdev_dealerships - integrations/keys.lua

    User-editable vehicle-keys adapter. Hands the new vehicle's keys to
    the player using the configured keys script.

    Supported (auto-detected, dedicated key scripts win over garage built-ins):

      'qbx_vehiclekeys'   Qbox          server export GiveKeys(src, vehicle)
      'qb-vehiclekeys'    QBCore stock  client event vehiclekeys:client:SetOwner
      'wasabi_carlock'    Wasabi        server export GiveKey(src, plate)
      'qs-vehiclekeys'    Quasar        client export GiveKeys(plate, model, true)
      'renewed'           Renewed-Vehiclekeys  client export addKey(plate)
      'mrnewb'            MrNewbVehicleKeys    client export GiveKeysByPlate(plate)
      'mk_vehiclekeys'    MK            client export AddKey(vehicleEntity)
      't1ger_keys'        T1GER         srv event t1ger_keys:updateOwnedKeys /
                                        client export GiveTemporaryKeys (test drive)
      'jaksam'            jaksam's vehicles_keys
                                        server export giveVehicleKeysToPlayerId
      'f_realcarkeys'     F_RealCarKeysSystem
                                        srv event F_RealCarKeysSystem:generateVehicleKeys
      'cd_garage'         Codesign garage built-in keys
                                        client event cd_garage:AddKeys (+ owned reg.)
      'none'              do nothing (e.g. keys handled via DB triggers)

    Systems whose give-keys API lives server-side (wasabi, jaksam, MrNewb,
    qbx, Renewed) are reached through the nexdev_dealerships:keys:give event;
    the escrowed server.lua validates the plate belongs to the caller (or is
    the test-drive plate) before calling the export.

    `kind` is 'purchase' (default) or 'testdrive' — test drives hand out
    TEMPORARY keys where the target script distinguishes (jaksam, t1ger),
    and NexKeys.Release() revokes them again when the drive ends.

    To add a new keys script, drop another branch into NexKeys.Apply.
    Override entirely with Config.KeyFn(vehicle, plate, model).
]]

NexKeys = NexKeys or {}

local function dbg(...)
    if Config and Config.Debug then print('[nexdev_dealerships:keys]', ...) end
end

-- Detection order. Dedicated key resources come first; cd_garage's built-in
-- key system is last so a dedicated script wins when both are running.
local DETECT = {
    { resource = 'qbx_vehiclekeys',     system = 'qbx_vehiclekeys' },
    { resource = 'qb-vehiclekeys',      system = 'qb-vehiclekeys'  },
    { resource = 'wasabi_carlock',      system = 'wasabi_carlock'  },
    { resource = 'qs-vehiclekeys',      system = 'qs-vehiclekeys'  },
    { resource = 'Renewed-Vehiclekeys', system = 'renewed'         },
    { resource = 'MrNewbVehicleKeys',   system = 'mrnewb'          },
    { resource = 'mk_vehiclekeys',      system = 'mk_vehiclekeys'  },
    { resource = 't1ger_keys',          system = 't1ger_keys'      },
    { resource = 'vehicles_keys',       system = 'jaksam'          },
    { resource = 'F_RealCarKeysSystem', system = 'f_realcarkeys'   },
    { resource = 'cd_garage',           system = 'cd_garage'       },
}

-- Accept the resource name as a config value too ('Renewed-Vehiclekeys'
-- instead of 'renewed', etc.) so operators can paste whatever they know.
local ALIAS = {
    ['Renewed-Vehiclekeys'] = 'renewed',
    ['renewed-vehiclekeys'] = 'renewed',
    ['MrNewbVehicleKeys']   = 'mrnewb',
    ['mrnewbvehiclekeys']   = 'mrnewb',
    ['vehicles_keys']       = 'jaksam',
    ['F_RealCarKeysSystem'] = 'f_realcarkeys',
    ['f_realcarkeyssystem'] = 'f_realcarkeys',
}

local function pickSystem()
    local sel = (Config and Config.Keys and Config.Keys.System) or 'auto'
    if sel ~= 'auto' then return ALIAS[sel] or sel end
    for _, d in ipairs(DETECT) do
        if GetResourceState(d.resource) == 'started' then return d.system end
    end
    return 'none'
end

-- Hop a keys hand-off over to the server for scripts whose API is a server
-- export. server.lua validates ownership of the plate before dispatching.
local function serverGive(system, plate, model, vehicle, kind)
    local netId = nil
    if vehicle and vehicle ~= 0 and DoesEntityExist(vehicle) then
        netId = NetworkGetNetworkIdFromEntity(vehicle)
    end
    TriggerServerEvent('nexdev_dealerships:keys:give', {
        system = system, plate = plate, model = model,
        netId  = netId,  kind  = kind,
    })
end

-- Pretty display name for key menus that want one (t1ger temporary keys).
local function displayNameFor(model)
    local ok, label = pcall(function()
        return GetLabelText(GetDisplayNameFromVehicleModel(joaat(model)))
    end)
    if ok and label and label ~= 'NULL' and label ~= '' then return label end
    return tostring(model)
end

-- vehicle : entity handle when available (0 / nil is fine)
-- plate   : exact plate string written to the DB / set on the entity
-- model   : spawn name ('sultan')
-- kind    : 'purchase' (default) | 'testdrive'
function NexKeys.Apply(vehicle, plate, model, kind)
    if not plate or plate == '' then return end
    kind = kind == 'testdrive' and 'testdrive' or 'purchase'

    local fn = (Config and (Config.KeyFn or Config.KeyExport)) or nil
    if type(fn) == 'function' then
        local ok, err = pcall(fn, vehicle, plate, model)
        if not ok then print('[nexdev_dealerships] KeyFn error:', err) end
        return
    end

    local sys = pickSystem()
    dbg(('Apply: system=%s plate=%s model=%s kind=%s'):format(sys, plate, tostring(model), kind))
    if sys == 'none' then return end

    if sys == 'qbx_vehiclekeys' then
        -- qbx_vehiclekeys' native API is the server export GiveKeys(src, veh);
        -- it also still answers qb-vehiclekeys events, used here as fallback.
        if vehicle and vehicle ~= 0 and DoesEntityExist(vehicle) then
            serverGive('qbx_vehiclekeys', plate, model, vehicle, kind)
        else
            TriggerEvent('vehiclekeys:client:SetOwner', plate)
        end

    elseif sys == 'qb-vehiclekeys' then
        TriggerEvent('vehiclekeys:client:SetOwner', plate)

    elseif sys == 'wasabi_carlock' then
        -- wasabi_carlock's GiveKey is a server export taking source.
        serverGive('wasabi_carlock', plate, model, vehicle, kind)

    elseif sys == 'qs-vehiclekeys' then
        -- Modern Quasar API is a client export; older builds shipped the
        -- qs-vehiclekeys:server:GiveKeys event instead.
        local ok = pcall(function()
            exports['qs-vehiclekeys']:GiveKeys(plate, model, true)
        end)
        if not ok then
            TriggerServerEvent('qs-vehiclekeys:server:GiveKeys', plate, model)
        end

    elseif sys == 'renewed' then
        local ok = pcall(function()
            exports['Renewed-Vehiclekeys']:addKey(plate)
        end)
        if not ok then serverGive('renewed', plate, model, vehicle, kind) end

    elseif sys == 'mrnewb' then
        local ok = pcall(function()
            exports.MrNewbVehicleKeys:GiveKeysByPlate(plate)
        end)
        if not ok then serverGive('mrnewb', plate, model, vehicle, kind) end

    elseif sys == 'mk_vehiclekeys' then
        -- mk_vehiclekeys's documented client export is AddKey(vehicleEntity).
        -- Fall back to the qb-vehiclekeys compat event (which mk_vehiclekeys
        -- also listens for and resolves to a vehicle by plate).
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
        if kind == 'testdrive' then
            -- Owned keys need the vehicle in the DB, which a test car never
            -- is. T1GER's temporary-keys export covers exactly this case.
            pcall(function()
                exports['t1ger_keys']:GiveTemporaryKeys(plate, displayNameFor(model), 'testdrive')
            end)
        else
            -- Purchase: the vehicle row is already inserted server-side
            -- before this event fires, which t1ger requires.
            TriggerServerEvent('t1ger_keys:updateOwnedKeys', plate, true)
        end

    elseif sys == 'jaksam' then
        -- giveVehicleKeysToPlayerId is a server export; 'owned' for bought
        -- cars, 'temporary' for test drives.
        serverGive('jaksam', plate, model, vehicle, kind)

    elseif sys == 'f_realcarkeys' then
        TriggerServerEvent('F_RealCarKeysSystem:generateVehicleKeys', plate)

    elseif sys == 'cd_garage' then
        -- Codesign garage's built-in key system. AddKeys gives session keys;
        -- AddKeysOwnedVehicle additionally registers a bought car in the
        -- player's persistent keys UI.
        TriggerEvent('cd_garage:AddKeys', plate)
        if kind == 'purchase' then
            TriggerServerEvent('cd_garage:AddKeysOwnedVehicle', plate, joaat(model))
        end

    else
        dbg(('unknown keys system %s — set Config.Keys.System or Config.KeyFn'):format(tostring(sys)))
    end
end

-- Revoke keys handed out for a test drive. Only systems that persist keys
-- past the vehicle's despawn need this; session/entity-based systems lose
-- the keys with the car. Best-effort, never throws.
function NexKeys.Release(vehicle, plate)
    if not plate or plate == '' then return end
    local sys = pickSystem()
    dbg(('Release: system=%s plate=%s'):format(sys, plate))

    if sys == 'cd_garage' then
        TriggerEvent('cd_garage:RemoveKeys', plate)
    elseif sys == 'f_realcarkeys' then
        TriggerEvent('F_RealCarKeysSystem:removeVehicleKeysByPlate', plate)
    elseif sys == 'mrnewb' then
        pcall(function() exports.MrNewbVehicleKeys:RemoveKeysByPlate(plate) end)
    end
end
