--[[
    nex_dealerships - client/directsales.lua
    NEX Development | DONK

    Customer-side prompt for an incoming direct sale offer (employee
    selected the player as a buyer). Currently uses ox_lib's alert dialog
    for the accept/decline confirmation; a richer NUI prompt can be added
    later if you want a custom look.

    Employee-side initiation lives in the management UI (Direct Sales tab).
]]

-- Customer receives an offer
RegisterNetEvent('nex_dealerships:directsales:incoming', function(offer)
    local v = Vehicles and Vehicles[offer.model]
    local label = (v and v.name) or offer.model
    local kind  = offer.kind == 'finance' and 'on finance' or 'in full'

    local accepted = lib.alertDialog and lib.alertDialog({
        header     = 'Vehicle offer',
        content    = ('A salesperson is offering you a %s (%s, paid by %s). Accept?'):format(label, kind, offer.account),
        centered   = true,
        cancel     = true,
        size       = 'sm',
        labels     = { confirm = 'Accept', cancel = 'Decline' },
    })

    local accept = (accepted == 'confirm')
    lib.callback.await('nex_dealerships:directsales:respond', false, offer.id, accept)
end)

RegisterNetEvent('nex_dealerships:directsales:cancelled', function(_)
    if NexNotify then NexNotify.Send('Direct Sale', 'Offer cancelled or expired.', 'inform') end
end)

RegisterNetEvent('nex_dealerships:directsales:completed', function(_)
    if NexNotify then NexNotify.Send('Direct Sale', 'Sale completed.', 'success') end
end)

-- Bridges used by the management Direct Sales tab
local function bridge(name, ...)
    return lib.callback.await('nex_dealerships:directsales:' .. name, false, ...)
end
RegisterNUICallback('directsales:nearby', function(d, cb) cb(bridge('nearby', d.key) or {}) end)
RegisterNUICallback('directsales:offer',  function(d, cb)
    local ok, idOrErr = bridge('offer', d.key, d.customerSrc, d.model, d.account, d.kind, d.term)
    cb({ ok = ok and true or false, id = ok and idOrErr or nil, error = (not ok) and tostring(idOrErr) or nil })
end)
