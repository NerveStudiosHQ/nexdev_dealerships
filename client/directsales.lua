--[[
    nexdev_dealerships - client/directsales.lua

    Customer-side prompt for an incoming direct sale offer (employee
    selected the player as a buyer). Currently uses ox_lib's alert dialog
    for the accept/decline confirmation; a richer NUI prompt can be added
    later if you want a custom look.

    Employee-side initiation lives in the management UI (Direct Sales tab).
]]

-- Customer receives an offer
RegisterNetEvent('nexdev_dealerships:directsales:incoming', function(offer)
    local v = Vehicles and Vehicles[offer.model]
    local label = (v and v.name) or offer.model
    local kind  = offer.kind == 'finance' and L('direct_sales.on_finance') or L('direct_sales.in_full')

    local accepted = lib.alertDialog and lib.alertDialog({
        header     = L('direct_sales.offer_header'),
        content    = L('direct_sales.offer_body', label, kind, offer.account),
        centered   = true,
        cancel     = true,
        size       = 'sm',
        labels     = { confirm = L('direct_sales.accept'), cancel = L('direct_sales.decline') },
    })

    local accept = (accepted == 'confirm')
    lib.callback.await('nexdev_dealerships:directsales:respond', false, offer.id, accept)
end)

RegisterNetEvent('nexdev_dealerships:directsales:cancelled', function(_)
    if NexNotify then NexNotify.Send(L('direct_sales.title'), L('direct_sales.cancelled'), 'inform') end
end)

RegisterNetEvent('nexdev_dealerships:directsales:completed', function(_)
    if NexNotify then NexNotify.Send(L('direct_sales.title'), L('direct_sales.completed'), 'success') end
end)

-- Bridges used by the management Direct Sales tab
local function bridge(name, ...)
    return lib.callback.await('nexdev_dealerships:directsales:' .. name, false, ...)
end
RegisterNUICallback('directsales:nearby', function(d, cb) cb(bridge('nearby', d.key) or {}) end)
RegisterNUICallback('directsales:offer',  function(d, cb)
    local ok, idOrErr = bridge('offer', d.key, d.customerSrc, d.model, d.account, d.kind, d.term)
    cb({ ok = ok and true or false, id = ok and idOrErr or nil, error = (not ok) and tostring(idOrErr) or nil })
end)
