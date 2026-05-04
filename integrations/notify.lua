--[[
    nex_dealerships - integrations/notify.lua
    NEX Development | DONK

    User-editable notification adapter. The escrowed core calls
    NexNotify.Send(...) - this file decides which library actually
    shows the message.

    To add a new system, add a branch in NexNotify.Send and (optionally)
    a detection in pickSystem(). Or set Config.NotifyFn for a one-off
    override that bypasses everything below.
]]

NexNotify = NexNotify or {}

local function pickSystem()
    local sel = (Config and Config.Notify and Config.Notify.System) or 'auto'
    if sel ~= 'auto' then return sel end

    if GetResourceState('ox_lib') == 'started' then return 'ox_lib' end

    -- Bridge.Framework is set by shared/bridge.lua
    local fw = Bridge and Bridge.Framework or nil
    if fw == 'qb' or fw == 'qbox' then return 'qb' end
    if fw == 'esx' then return 'esx' end

    return 'native'
end

function NexNotify.Send(title, message, kind, duration)
    kind     = kind or 'inform'
    duration = duration or (Config and Config.Notify and Config.Notify.DefaultDuration) or 4000

    -- Server side never shows notifications directly.
    if IsDuplicityVersion() then return end

    -- Explicit override hook
    local fn = (Config and (Config.NotifyFn or Config.NotifyLegacy)) or nil
    if type(fn) == 'function' then
        fn(title, message, kind, duration)
        return
    end

    local sys = pickSystem()

    if sys == 'ox_lib' then
        lib.notify({
            title       = title,
            description = message,
            type        = kind,
            duration    = duration,
            position    = (Config.Notify and Config.Notify.Position) or 'top'
        })
        return
    end

    if sys == 'qb' then
        local qbType = ({ inform = 'primary', info = 'primary',
                          success = 'success', error = 'error',
                          warning = 'warning' })[kind] or 'primary'
        TriggerEvent('QBCore:Notify', ('%s: %s'):format(title, message), qbType, duration)
        return
    end

    if sys == 'esx' then
        local esxType = ({ inform = 'info', info = 'info',
                           success = 'success', error = 'error',
                           warning = 'warning' })[kind] or 'info'
        TriggerEvent('esx:showNotification', ('%s: %s'):format(title, message), esxType, duration)
        return
    end

    if sys == 'okok' then
        local okokType = ({ inform = 'info', info = 'info',
                            success = 'success', error = 'error',
                            warning = 'warning' })[kind] or 'info'
        TriggerEvent('okokNotify:Alert', title, message, duration, okokType, false)
        return
    end

    -- native fallback
    SetNotificationTextEntry('STRING')
    AddTextComponentString(('%s: %s'):format(title, message))
    DrawNotification(false, true)
end

-- Server-side helper: hop the notification to the right client.
function NexNotify.SendTo(src, title, message, kind, duration)
    TriggerClientEvent('nex_dealerships:notify', src, title, message, kind, duration)
end
