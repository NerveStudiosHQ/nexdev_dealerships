--[[
    nex_dealerships - integrations/textui.lua
    NEX Development | DONK

    User-editable text-UI adapter. Used as the proximity prompt when no
    target script is available, or when Config.Target.System = 'textui'.

    NexTextUI.Show(text)  - display the prompt
    NexTextUI.Hide()      - clear it
    NexTextUI.IsNative()  - returns true if the script should fall back to
                            DrawText3D (native draw) inside its proximity loop
]]

NexTextUI = NexTextUI or {}

local function pickSystem()
    local sel = (Config and Config.TextUI and Config.TextUI.System) or 'auto'
    if sel ~= 'auto' then return sel end
    if GetResourceState('ox_lib') == 'started' then return 'ox_lib' end
    local fw = Bridge and Bridge.Framework
    if fw == 'qb' or fw == 'qbox' then return 'qb' end
    if fw == 'esx' then return 'esx' end
    return 'native'
end

function NexTextUI.IsNative()
    return pickSystem() == 'native'
end

function NexTextUI.Show(text)
    local sys = pickSystem()
    if sys == 'ox_lib' then
        lib.showTextUI(text, {
            position = (Config.TextUI and Config.TextUI.Position) or 'top-center'
        })
    elseif sys == 'qb' then
        exports['qb-core']:DrawText(text, 'left')
    elseif sys == 'esx' then
        TriggerEvent('esx:showHelpNotification', text)
    end
    -- 'native' is handled by the caller via DrawText3D
end

function NexTextUI.Hide()
    local sys = pickSystem()
    if     sys == 'ox_lib' then lib.hideTextUI()
    elseif sys == 'qb'     then exports['qb-core']:HideText()
    end
    -- esx help notifications fade on their own; native nothing to clear
end
