--[[
    nexdev_dealerships

    Preview vehicle and helpers. Spawns a non-networked preview vehicle at
    the dealership's PreviewCoords and orbits a camera around it. Updated
    whenever the player picks a new vehicle in the UI.
]]

local function destroyPreviewEntity()
    if Dealership.previewVeh ~= 0 and DoesEntityExist(Dealership.previewVeh) then
        SetEntityAsMissionEntity(Dealership.previewVeh, true, true)
        DeleteVehicle(Dealership.previewVeh)
    end
    Dealership.previewVeh   = 0
    Dealership.previewModel = nil
    Dealership.previewRGB   = nil
end

local function destroyPreviewCam()
    if Dealership.previewCam ~= 0 then
        SetCamActive(Dealership.previewCam, false)
        RenderScriptCams(false, false, 0, true, true)
        DestroyCam(Dealership.previewCam, true)
        Dealership.previewCam = 0
    end
end

function StartPreview(key)
    local data = Config.Dealerships[key]
    if not data or not data.PreviewCoords then return end

    local p = Config.Preview or {}
    local distance = p.CameraDistance or 5.5
    local height   = p.CameraHeight   or 1.5
    local fov      = p.FOV            or 50.0

    local c = data.PreviewCoords
    local fwd = vector3(
        math.sin(math.rad(-c.w)) * distance,
        math.cos(math.rad(-c.w)) * distance,
        height
    )
    local cam = CreateCamWithParams(
        'DEFAULT_SCRIPTED_CAMERA',
        c.x + fwd.x, c.y + fwd.y, c.z + fwd.z,
        0.0, 0.0, c.w + 180.0,
        fov, false, 0
    )
    PointCamAtCoord(cam, c.x, c.y, c.z + 0.5)
    SetCamActive(cam, true)
    RenderScriptCams(true, false, 500, true, false)
    Dealership.previewCam = cam

    if p.HidePlayer ~= false then
        SetEntityVisible(PlayerPedId(), false, false)
        FreezeEntityPosition(PlayerPedId(), true)
    end

    if p.AutoRotate ~= false then
        local rotateSpeed = p.RotateSpeed or 0.15
        CreateThread(function()
            local angle = c.w + 180.0
            while Dealership.previewCam ~= 0 and Dealership.current == key do
                angle = (angle + rotateSpeed) % 360.0
                local r = math.rad(angle)
                SetCamCoord(Dealership.previewCam,
                    c.x + math.sin(r) * distance,
                    c.y + math.cos(r) * distance,
                    c.z + height
                )
                PointCamAtCoord(Dealership.previewCam, c.x, c.y, c.z + 0.5)
                Wait(0)
            end
        end)
    end
end

function SwapPreviewVehicle(model)
    local key = Dealership.current
    if not key then return false end
    local data = Config.Dealerships[key]
    if not data then return false end

    if Dealership.previewModel == model then return true end

    -- Always tear down the previous preview FIRST. If we bailed early on a
    -- LoadModel failure with the old vehicle still alive, the stats reader
    -- would happily return the old vehicle's handling and every DLC click
    -- would show identical specs.
    destroyPreviewEntity()

    -- Skip vehicles this server's build can't run. Their model never loads, so
    -- calling LoadModel would just block for the full 5s timeout and leave an
    -- empty plinth. `supported` is stamped on the catalog server-side.
    local entry = Vehicles and Vehicles[model]
    if entry and entry.supported == false then
        return false
    end

    if not LoadModel(model) then
        return false
    end

    local p = Config.Preview or {}
    local c = data.PreviewCoords
    local veh = CreateVehicle(joaat(model), c.x, c.y, c.z, c.w, false, false)
    if not veh or veh == 0 or not DoesEntityExist(veh) then
        SetModelAsNoLongerNeeded(joaat(model))
        return false
    end

    SetEntityAsMissionEntity(veh, true, true)
    SetVehicleOnGroundProperly(veh)
    FreezeEntityPosition(veh, true)
    SetVehicleDoorsLocked(veh, 2)
    SetEntityInvincible(veh, true)
    if p.LockEngine ~= false then
        SetVehicleEngineOn(veh, true, true, false)
    end
    SetVehicleDirtLevel(veh, p.DirtLevel or 0.0)
    SetModelAsNoLongerNeeded(joaat(model))

    Dealership.previewVeh   = veh
    Dealership.previewModel = model

    -- Re-apply the chosen colour to the new preview so it stays visible
    -- across vehicle swaps (the player picked it for THIS purchase flow).
    local rgb = Dealership.previewRGB
    if rgb then
        SetVehicleCustomPrimaryColour(veh, rgb[1], rgb[2], rgb[3])
        SetVehicleCustomSecondaryColour(veh, rgb[1], rgb[2], rgb[3])
    end
    return true
end

function SetPreviewColor(r, g, b)
    Dealership.previewRGB = { r, g, b }
    if Dealership.previewVeh == 0 or not DoesEntityExist(Dealership.previewVeh) then return end
    SetVehicleCustomPrimaryColour(Dealership.previewVeh, r, g, b)
    SetVehicleCustomSecondaryColour(Dealership.previewVeh, r, g, b)
end

function EndPreview()
    destroyPreviewEntity()
    destroyPreviewCam()
    SetEntityVisible(PlayerPedId(), true, false)
    FreezeEntityPosition(PlayerPedId(), false)
end
