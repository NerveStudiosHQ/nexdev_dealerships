--[[
    nex_dealerships - shared/bridge.lua
    NEX Development | DONK

    Framework detection. Sets Bridge.Framework to one of:
        'esx' | 'qb' | 'qbox' | 'standalone'
    based on the resources running, or honours Config.Framework when forced.

    Notification dispatch lives in integrations/notify.lua so it stays
    user-editable. Bridge.Notify here is a thin wrapper that forwards
    to NexNotify.Send if it exists, with a native fallback otherwise.
]]

Bridge = {}

Bridge.Framework = nil
Bridge.Core      = nil
Bridge.HasOxLib  = GetResourceState('ox_lib')       == 'started'
Bridge.HasOxInv  = GetResourceState('ox_inventory') == 'started'

local function dprint(...)
    if Config and Config.Debug then print('[nex_dealerships]', ...) end
end

local function detectFromConfig()
    local forced = Config and Config.Framework or 'auto'
    if forced == 'esx'        then return 'esx'        end
    if forced == 'qb'         then return 'qb'         end
    if forced == 'qbox'       then return 'qbox'       end
    if forced == 'standalone' then return 'standalone' end
    return nil
end

local function detectFramework()
    local forced = detectFromConfig()
    if forced then
        Bridge.Framework = forced
    elseif GetResourceState('qbx_core') == 'started' then
        Bridge.Framework = 'qbox'
    elseif GetResourceState('qb-core') == 'started' then
        Bridge.Framework = 'qb'
    elseif GetResourceState('es_extended') == 'started' then
        Bridge.Framework = 'esx'
    else
        Bridge.Framework = 'standalone'
    end

    if     Bridge.Framework == 'qbox' then Bridge.Core = exports.qbx_core
    elseif Bridge.Framework == 'qb'   then Bridge.Core = exports['qb-core']:GetCoreObject()
    elseif Bridge.Framework == 'esx'  then Bridge.Core = exports['es_extended']:getSharedObject()
    end

    dprint('framework =', Bridge.Framework)
end

detectFramework()

-- Re-detect once the rest of the shared_scripts have finished loading.
-- Config.Framework isn't set during the initial detection (this file loads
-- before shared/config.lua), so we run it again with Config available.
CreateThread(function()
    Wait(500)
    detectFramework()
end)

-- ---------------------------------------------------------------------------
-- Notify - thin wrapper over NexNotify.Send (lives in integrations/notify.lua)
-- ---------------------------------------------------------------------------
function Bridge.Notify(title, message, kind, duration)
    if NexNotify and NexNotify.Send then
        NexNotify.Send(title, message, kind, duration)
        return
    end
    -- Hard fallback when notify.lua is missing (shouldn't happen).
    if IsDuplicityVersion() then return end
    SetNotificationTextEntry('STRING')
    AddTextComponentString(('%s: %s'):format(title, message))
    DrawNotification(false, true)
end

function Bridge.NotifyServer(src, title, message, kind, duration)
    TriggerClientEvent('nex_dealerships:notify', src, title, message, kind, duration)
end

-- ---------------------------------------------------------------------------
-- Job comparison helper
-- ---------------------------------------------------------------------------
function Bridge.JobAllowed(required, playerJob, playerGrade, requiredGrade)
    requiredGrade = requiredGrade or 0
    if not required or required == 'all' or required == '' then return true end

    local grade = tonumber(playerGrade or 0) or 0

    if type(required) == 'table' then
        for _, v in ipairs(required) do
            if v == playerJob and grade >= requiredGrade then return true end
        end
        return false
    end
    return required == playerJob and grade >= requiredGrade
end
