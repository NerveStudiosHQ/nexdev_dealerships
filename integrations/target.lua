--[[
    nexdev_dealerships - integrations/target.lua

    User-editable target adapter. The escrowed core calls
    NexTarget.Attach(key, data, ped) and expects the player to be able
    to interact with the ped to open the dealership.

    If your server uses a target script not listed here, add a branch and
    call OpenDealership(key) when the option is selected.
]]

NexTarget = NexTarget or {}

-- Resolves which interaction backend to use. Honors the top-level
-- Config.Interaction toggle, then falls back to Config.Target.System.
local function pickSystem()
    local mode = (Config and Config.Interaction) or 'auto'

    -- 'textui' mode skips all target wiring outright.
    if mode == 'textui' then return 'textui' end

    -- Per-adapter override still honored ('textui' kept for back-compat).
    local sel = (Config and Config.Target and Config.Target.System) or 'auto'
    if sel == 'textui' then return 'textui' end
    if sel ~= 'auto'   then return sel end

    -- Auto-detect a running target script.
    if GetResourceState('ox_target') == 'started' then return 'ox_target' end
    if GetResourceState('qb-target') == 'started' then return 'qb-target' end
    if GetResourceState('qtarget')   == 'started' then return 'qtarget'   end

    -- Nothing detected. If the user insisted on target mode, warn and still
    -- fall through to textui so the dealership stays usable.
    if mode == 'target' then
        print('^3[nexdev_dealerships]^7 Config.Interaction = "target" but no supported target script is running; falling back to textui.')
    end
    return 'textui'
end

-- Returns true if the proximity-prompt fallback should be used.
function NexTarget.IsTextUIFallback()
    return pickSystem() == 'textui'
end

-- Attach an interaction option to the dealership ped.
-- canInteract :: function -> bool, the script provides this and it
-- already accounts for "menu currently open" + RequiredItem checks.
function NexTarget.Attach(key, data, ped, openFn, canInteract)
    local label = L('interact.browse', (data.Blip and data.Blip.Name) or L('interact.vehicles_fallback'))
    local sys   = pickSystem()
    local dist  = (Config.Target and Config.Target.Distance) or 2.5
    local icon  = (Config.Target and Config.Target.Icon) or 'fa-solid fa-car'

    if sys == 'ox_target' then
        exports.ox_target:addLocalEntity(ped, { {
            name        = 'nexdev_dealerships_open_' .. key,
            icon        = icon,
            label       = label,
            distance    = dist,
            onSelect    = function() if canInteract() then openFn() end end,
            canInteract = canInteract,
        } })
        return true
    end

    if sys == 'qb-target' then
        exports['qb-target']:AddTargetEntity(ped, {
            options = { {
                type        = 'client',
                icon        = icon,
                label       = label,
                action      = function() if canInteract() then openFn() end end,
                canInteract = canInteract,
            } },
            distance = dist,
        })
        return true
    end

    if sys == 'qtarget' then
        exports.qtarget:AddTargetEntity(ped, {
            options = { {
                icon        = icon,
                label       = label,
                action      = function() if canInteract() then openFn() end end,
                canInteract = canInteract,
            } },
            distance = dist,
        })
        return true
    end

    -- 'textui' -> caller should run the proximity prompt loop instead
    return false
end
