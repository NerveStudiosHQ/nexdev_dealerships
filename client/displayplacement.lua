--[[
    nex_dealerships - client/displayplacement.lua
    NEX Development | DONK

    Holographic display vehicle placement.

    The Display Vehicles tab fires the `mgmt:placeDisplayVehicle` NUI
    callback. We:

      1. Tell the UI to swap to its placement HUD (placementMode = true)
         and release NUI focus so the player can move + aim normally.
      2. Spawn a frozen, collisionless, semi-transparent vehicle that
         every tick snaps to wherever the gameplay camera is pointing - a
         raycast from the camera into the world map decides where the
         vehicle lands (out to RAYCAST_MAX metres; falls back to the
         ground projection when the ray misses). Q/E rotate fast, LEFT /
         RIGHT fine-rotate, UP / DOWN nudge Z, ENTER confirms, BACKSPACE
         cancels.
      3. On confirm, persist via the existing `mgmt:displayUpsert` server
         callback. The server broadcasts a sync; the management:sync
         handler in client/management.lua then calls
         NexDealership.RespawnDisplay(key) on every client so the new model
         shows up immediately - no resource restart.
]]

local RAYCAST_MAX          = 60.0  -- metres along the camera forward vector
local FAST_ROTATE_PER_TICK = 1.5   -- degrees while Q/E held
local FINE_ROTATE_STEP     = 5.0   -- degrees per LEFT / RIGHT tap
local HEIGHT_NUDGE         = 0.02

local function loadModel(model)
    local hash = type(model) == 'string' and joaat(model) or model
    if not IsModelInCdimage(hash) or not IsModelAVehicle(hash) then return nil end
    RequestModel(hash)
    local timeout = GetGameTimer() + 5000
    while not HasModelLoaded(hash) and GetGameTimer() < timeout do Wait(0) end
    if not HasModelLoaded(hash) then return nil end
    return hash
end

local function spawnGhost(hash, x, y, z, heading)
    local veh = CreateVehicle(hash, x, y, z, heading, false, false)
    if not veh or veh == 0 or not DoesEntityExist(veh) then return 0 end
    SetEntityAsMissionEntity(veh, true, true)
    SetEntityCollision(veh, false, false)
    SetEntityInvincible(veh, true)
    FreezeEntityPosition(veh, true)
    SetEntityAlpha(veh, 130, false)
    SetVehicleDoorsLocked(veh, 2)
    SetVehicleDoorsLockedForAllPlayers(veh, true)
    SetVehicleEngineOn(veh, false, true, true)
    SetVehicleUndriveable(veh, true)
    SetVehicleDirtLevel(veh, 0.0)
    SetVehicleNumberPlateText(veh, 'PREVIEW')
    return veh
end

local function round2(n)
    return math.floor(n * 100 + 0.5) / 100
end

-- ---------------------------------------------------------------------------
-- raycastFromCamera(maxDist)  ->  vector3 hitPos, number camYaw, bool hit
--
-- Casts a ray from the gameplay camera along its forward vector. Flag 1
-- hits the world map only - we deliberately ignore entities so the ghost
-- vehicle can't intercept its own placement raycast. Falls back to the
-- ground projection at maxDist when the ray misses the map entirely (e.g.
-- pointing into the sky).
-- ---------------------------------------------------------------------------
local function raycastFromCamera(maxDist)
    local cam = GetGameplayCamCoord()
    local rot = GetGameplayCamRot(2)

    local rotZ = math.rad(rot.z)
    local rotX = math.rad(rot.x)
    local cosX = math.cos(rotX)

    local dx = -math.sin(rotZ) * cosX
    local dy =  math.cos(rotZ) * cosX
    local dz =  math.sin(rotX)

    local endX = cam.x + dx * maxDist
    local endY = cam.y + dy * maxDist
    local endZ = cam.z + dz * maxDist

    local handle = StartShapeTestRay(cam.x, cam.y, cam.z, endX, endY, endZ, 1, 0, 0)
    local _, hit, hitCoords = GetShapeTestResult(handle)

    if hit == 1 then
        return hitCoords, rot.z, true
    end

    local _, gz = GetGroundZFor_3dCoord(endX, endY, endZ + 5.0, false)
    return vector3(endX, endY, gz ~= 0.0 and gz or endZ), rot.z, false
end

-- ---------------------------------------------------------------------------
-- runPlacement(model)  ->  { x, y, z, w } | nil
-- Blocks (cooperatively, via Wait) until the player confirms or cancels.
-- The ghost vehicle is anchored to the camera raycast hit point every
-- tick - aim with the mouse, the car follows. Initial heading defaults
-- to "front of car faces the camera" so the player sees the showroom
-- side first.
-- ---------------------------------------------------------------------------
local function runPlacement(model)
    local hash = loadModel(model)
    if not hash then return nil end

    local seedPos, seedYaw = raycastFromCamera(RAYCAST_MAX)
    local heading = (seedYaw + 180.0) % 360
    local veh     = spawnGhost(hash, seedPos.x, seedPos.y, seedPos.z, heading)
    if veh == 0 then SetModelAsNoLongerNeeded(hash); return nil end

    local heightOffset = 0.0
    local result       = nil
    local finished     = false

    while not finished do
        Wait(0)

        local pos = raycastFromCamera(RAYCAST_MAX)
        SetEntityCoords(veh, pos.x, pos.y, pos.z + heightOffset, false, false, false, false)
        SetEntityHeading(veh, heading)

        if IsControlPressed(0, 44) then heading = (heading - FAST_ROTATE_PER_TICK) % 360 end
        if IsControlPressed(0, 38) then heading = (heading + FAST_ROTATE_PER_TICK) % 360 end
        if IsControlJustReleased(0, 174) then heading = (heading - FINE_ROTATE_STEP) % 360 end
        if IsControlJustReleased(0, 175) then heading = (heading + FINE_ROTATE_STEP) % 360 end
        if IsControlPressed(0, 172) then heightOffset = heightOffset + HEIGHT_NUDGE end
        if IsControlPressed(0, 173) then heightOffset = heightOffset - HEIGHT_NUDGE end

        if IsControlJustReleased(0, 191) or IsControlJustReleased(0, 18) then
            local fin = GetEntityCoords(veh)
            result = { x = round2(fin.x), y = round2(fin.y), z = round2(fin.z), w = round2(heading) }
            finished = true
        end
        if IsControlJustReleased(0, 177) or IsControlJustReleased(0, 73) then
            result = nil
            finished = true
        end

        DisableControlAction(0, 24, true)   -- LMB
        DisableControlAction(0, 25, true)   -- RMB
        DisableControlAction(0, 257, true)
        DisableControlAction(0, 263, true)
    end

    SetEntityAsMissionEntity(veh, true, true)
    DeleteVehicle(veh)
    SetModelAsNoLongerNeeded(hash)
    return result
end

-- ---------------------------------------------------------------------------
-- NUI: { key, model, index?, colour?, rgb? }  ->  { ok, coords? }
--
--   index: 0 / nil / -1   = append a new entry
--   index: 1-based number = replace that entry's coords (the existing
--                            colour/rgb are preserved unless overridden)
-- ---------------------------------------------------------------------------
RegisterNUICallback('mgmt:placeDisplayVehicle', function(data, cb)
    local key   = data and data.key
    local model = data and data.model
    if type(key) ~= 'string' or type(model) ~= 'string' or model == '' then
        cb({ ok = false, reason = 'bad-payload' }); return
    end

    SendNUIMessage({ action = 'placementMode', enabled = true })
    SetNuiFocus(false, false)

    local coords = runPlacement(model)

    SetNuiFocus(true, true)
    SendNUIMessage({ action = 'placementMode', enabled = false })

    if not coords then
        cb({ ok = false }); return
    end

    local entry = { model = model, coords = coords }
    if type(data.colour) == 'table' and data.colour[1] ~= nil and data.colour[2] ~= nil then
        entry.colour = { tonumber(data.colour[1]) or 0, tonumber(data.colour[2]) or 0 }
    end
    if type(data.rgb) == 'table' and #data.rgb == 3 then
        entry.rgb = { tonumber(data.rgb[1]) or 0, tonumber(data.rgb[2]) or 0, tonumber(data.rgb[3]) or 0 }
    end

    -- The server callback uses 1-based index; anything out-of-range appends.
    local idx = tonumber(data.index)
    local serverIndex = (idx and idx > 0) and idx or 99999

    local ok = lib.callback.await('mgmt:displayUpsert', false, key, serverIndex, entry)
    cb({ ok = ok and true or false, coords = coords })
end)
