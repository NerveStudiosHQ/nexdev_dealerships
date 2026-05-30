--[[
    nex_dealerships

    NUI callbacks. Mirrors the contract used by web/src (App.vue,
    stores/data.js, components/ButtonsList.vue and components/ColorsList.vue).
]]

local function reply(cb, value)
    cb(value)
end

RegisterNUICallback('loaded', function(_, cb)
    -- App's onMount hook hits this once the UI is ready.
    if Locales and Locales[Locale] then
        SendNUIMessage({ action = 'setLocales', locales = Locales[Locale] })
    end
    -- Push the configured accent so the whole UI recolors from one value. The
    -- CSS variable is global, so setting it here covers every menu/dialog.
    SendNUIMessage({
        action = 'setTheme',
        accent = (Config.Theme and Config.Theme.AccentColor) or '#FFFFFF',
    })
    reply(cb, true)
end)

RegisterNUICallback('closeMenu', function(_, cb)
    CloseDealership()
    reply(cb, true)
end)

RegisterNUICallback('selectVehicle', function(data, cb)
    if not data or not data.model then
        return reply(cb, false)
    end
    SwapPreviewVehicle(data.model)

    -- Deterministic average stats from the catalog price + category.
    -- Always returns distinct numbers per vehicle, no spawn cost, no
    -- caching, no DLC handling-pool quirks.
    reply(cb, GetVehicleStats(data.model))
end)

RegisterNUICallback('setColor', function(data, cb)
    if not data then return reply(cb, false) end
    SetPreviewColor(
        tonumber(data.r) or 255,
        tonumber(data.g) or 255,
        tonumber(data.b) or 255
    )
    reply(cb, true)
end)

RegisterNUICallback('purchaseVehicle', function(data, cb)
    if not Dealership.current or not data or not data.model then
        return reply(cb, false)
    end
    if data.type ~= 'cash' and data.type ~= 'bank' then
        return reply(cb, false)
    end

    local kind = (data.kind == 'finance') and 'finance' or 'full'
    local term = tonumber(data.term)
    local rgb  = Dealership.previewRGB

    local success = lib.callback.await(
        'nex_dealerships:purchase', false,
        Dealership.current, data.model, data.type, kind, term, rgb
    )

    if success then
        CloseDealership()
    end
    reply(cb, success and true or false)
end)

RegisterNUICallback('finance:config', function(_, cb)
    local resp = lib.callback.await('nex_dealerships:financeConfig', false)
    reply(cb, resp or { enabled = false })
end)

RegisterNUICallback('testDrive', function(_, cb)
    if not Dealership.current or not Dealership.previewModel then
        return reply(cb, false)
    end
    local started = StartTestDrive(Dealership.current, Dealership.previewModel)
    reply(cb, started)
end)
