--[[
    nexdev_dealerships - client/financing.lua

    Client glue for the financing subsystem.

      * Registers the configurable /financemenu command (default name set in
        Config.Financing.Command) and opens the React finance view via NUI.

      * Exposes a small set of NUI callbacks the React finance screen uses
        to load loans + post payments back through the server.

      * Mirrors the menu open / close protocol used by the dealership flow
        so SetNuiFocus is paired correctly and ESC closes both screens.
]]

local financeMenuOpen = false

local function openFinanceMenu()
    if financeMenuOpen then return end
    if not (Config.Financing and Config.Financing.Enabled) then
        if NexNotify and NexNotify.Send then
            NexNotify.Send(L('notify.info'), L('finance.disabled'), 'inform')
        end
        return
    end

    financeMenuOpen = true
    SendNUIMessage({ action = 'setLocales', locales = (Locale and Locale.ui) or {} })
    SendNUIMessage({ action = 'openFinanceMenu' })
    SetNuiFocus(true, true)
end

local function closeFinanceMenu()
    if not financeMenuOpen then return end
    financeMenuOpen = false
    SetNuiFocus(false, false)
end

-- Open is triggered by the server-side lib.addCommand registration in
-- server/financing.lua. Keeps command auth + chat suggestions in one place.
RegisterNetEvent('nexdev_dealerships:finance:open', function()
    openFinanceMenu()
end)

-- ---------------------------------------------------------------------------
-- NUI callbacks
-- ---------------------------------------------------------------------------
RegisterNUICallback('closeFinanceMenu', function(_, cb)
    closeFinanceMenu()
    cb(true)
end)

RegisterNUICallback('finance:list', function(_, cb)
    local resp = lib.callback.await('nexdev_dealerships:listLoans', false)
    cb(resp or { enabled = false, loans = {} })
end)

RegisterNUICallback('finance:payNext', function(data, cb)
    if not data or not data.id then return cb(false) end
    local ok = lib.callback.await(
        'nexdev_dealerships:payLoanInstallment', false,
        tonumber(data.id), data.account
    )
    cb(ok and true or false)
end)

RegisterNUICallback('finance:payInFull', function(data, cb)
    if not data or not data.id then return cb(false) end
    local ok = lib.callback.await(
        'nexdev_dealerships:payLoanInFull', false,
        tonumber(data.id), data.account
    )
    cb(ok and true or false)
end)
