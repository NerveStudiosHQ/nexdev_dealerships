--[[
    nex_dealerships

    Test drive. Spawns a temporary vehicle the player can drive for
    Config.TestDrive.Time seconds. Cooldown enforced via
    Config.TestDrive.Cooldown. Returns the player to their original
    position once the timer expires.
]]

local active        = false
local cooldownUntil = 0

local function format(s) return ('%02d:%02d'):format(math.floor(s / 60), s % 60) end

function StartTestDrive(dealershipKey, model)
    if active then
        NexNotify.Send(_L('info'), _L('test_drive_time_left'):format(0), 'inform')
        return false
    end

    local now = GetGameTimer()
    if now < cooldownUntil then
        local remaining = math.ceil((cooldownUntil - now) / 1000)
        NexNotify.Send(_L('info'), _L('test_drive_cooldown'):format(remaining), 'inform')
        return false
    end

    local data = Config.Dealerships[dealershipKey]
    if not data or not data.TestCoordinates then return false end
    if not LoadModel(model) then return false end

    local td = Config.TestDrive or {}

    -- close UI before teleporting
    CloseDealership()
    Wait(250)

    local c = data.TestCoordinates
    local ped = PlayerPedId()
    local original = vector4(GetEntityCoords(ped).x, GetEntityCoords(ped).y, GetEntityCoords(ped).z, GetEntityHeading(ped))

    local plate = td.TempPlate or 'TESTDRV'
    local veh = CreateVehicle(joaat(model), c.x, c.y, c.z, c.w, true, false)
    SetVehicleNumberPlateText(veh, plate)
    SetVehicleOnGroundProperly(veh)
    SetEntityAsMissionEntity(veh, true, true)
    SetVehicleNeedsToBeHotwired(veh, false)
    TaskWarpPedIntoVehicle(ped, veh, -1)
    SetVehicleEngineOn(veh, true, true, false)
    SetModelAsNoLongerNeeded(joaat(model))

    -- Hand the player keys for the test vehicle. Without this, key-enforcing
    -- scripts (mk_vehiclekeys, qb-vehiclekeys, etc.) refuse to let the player
    -- drive even though they're seated with the engine running. Wait a tick so
    -- the warp completes before the keys script resolves the vehicle/seat.
    -- 'testdrive' hands out TEMPORARY keys on systems that distinguish
    -- (jaksam, t1ger) and is revoked again via NexKeys.Release below.
    Wait(150)
    if DoesEntityExist(veh) then
        NexKeys.Apply(veh, plate, model, 'testdrive')
    end

    if td.DisableDamage then
        SetEntityInvincible(veh, true)
        SetVehicleCanBeVisiblyDamaged(veh, false)
        SetEntityProofs(veh, true, true, true, true, true, true, 1, true)
    end

    active = true
    NexNotify.Send(_L('info'), _L('test_drive_time'):format(td.Time or 120), 'inform')

    CreateThread(function()
        local endsAt = GetGameTimer() + ((td.Time or 120) * 1000)
        local pos    = (td.TimerPosition or { x = 0.45, y = 0.02 })
        local exited = false
        while active and GetGameTimer() < endsAt do
            local seconds = math.ceil((endsAt - GetGameTimer()) / 1000)

            -- End the moment the player leaves the test vehicle. IsPedInVehicle
            -- with atGetIn=false flips false as soon as the exit animation
            -- starts, the vehicle is destroyed, or the player is ragdolled
            -- out — all of which should terminate the test drive.
            if not IsPedInVehicle(ped, veh, false) then
                exited = true
                break
            end

            if td.DisableWantedLevel then
                SetPlayerWantedLevel(PlayerId(), 0, false)
                SetPlayerWantedLevelNow(PlayerId(), false)
            end

            if td.ShowTimer ~= false then
                SetTextFont(4)
                SetTextScale(0.55, 0.55)
                SetTextColour(255, 255, 255, 220)
                SetTextOutline()
                SetTextEntry('STRING')
                AddTextComponentString(('Test Drive: %s'):format(format(seconds)))
                DrawText(pos.x, pos.y)
            end

            Wait(0)
        end

        if exited then
            NexNotify.Send(_L('info'), _L('test_drive_exited'), 'inform')
        end

        -- Revoke the test keys on systems that persist them past despawn.
        NexKeys.Release(veh, plate)

        if DoesEntityExist(veh) and (td.DespawnOnExit ~= false) then
            SetEntityAsMissionEntity(veh, true, true)
            DeleteVehicle(veh)
        end

        if td.ReturnPlayer ~= false then
            SetEntityCoords(ped, original.x, original.y, original.z, false, false, false, false)
            SetEntityHeading(ped, original.w)
        end

        active = false
        cooldownUntil = GetGameTimer() + ((td.Cooldown or 30) * 1000)
    end)

    return true
end
