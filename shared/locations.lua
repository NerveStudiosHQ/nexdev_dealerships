--[[
    nex_dealerships - shared/locations.lua
    NEX Development | DONK

    Add a dealership by adding an entry below. Only Coordinates,
    PedCoordinates, PreviewCoords, and Categories are required - everything
    else has a sensible default.

    Optional fields:
      Job           restrict who can BUY here ('cardealer', { 'pd','sheriff' }).
                    Omit to allow anyone (the usual case).
      Grade         minimum job grade if Job is restricted.
      Owner         this lot is PLAYER-OWNED. Members of this job (or admins
                    holding the Config.Management.AcePermission) can run
                    /dealershipmgmt to manage it.
                      Owner = 'cardealer'           -- any grade
                      Owner = { 'cardealer', 2 }    -- grade >= 2
                    Omit for a public, self-service lot (no dashboard).
      Society       society/job account name (used with Config.Purchase.SocietyPayout)
      RequiredItem  inventory item required to interact (e.g. 'dealership_card')
      PurchaseCoords / TestCoordinates / Ped
      Blip = { Name, Sprite, Colour, Active = false } - any field overrides Config.Blip
      DisplayVehicles = { { model='sultan', coords=vector4(...), colour={27,27} }, ... }
]]

Config = Config or {}

Config.Dealerships = {

    -- A public lot. Anyone can buy from any of these categories.
    ['dealership'] = {
        Coordinates     = vector3(-1001.838, -1504.094, 5.7873735),
        PedCoordinates  = vector4(-1000.568, -1503.582, 4.7873749, 123.02299),
        PreviewCoords   = vector4(-986.2765, -1500.699, 5.5867872, 0.2016265),
        PurchaseCoords  = vector4(-1029.968, -1516.695, 5.179665,  214.04962),
        TestCoordinates = vector4(-976.4021, -1477.364, 4.604206,   34.876091),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'Dealership' },
        Categories      = { 'sedans', 'suvs', 'coupes', 'muscle', 'motorcycles', 'offroad', 'vans', 'cycles' },
    },

    -- A player-owned marina. Anyone can buy a boat, but only the
    -- 'boatdealer' job can run /dealershipmgmt to manage it.
    ['boatshop'] = {
        Owner = { 'ambulance', 2 },    -- grade >= 2
        Coordinates     = vector3(-930.7667, -1489.8695, 1.5954),
        PedCoordinates  = vector4(-931.2570, -1488.5648, 0.5954, 203.7110),
        PreviewCoords   = vector4(-930.7531, -1460.4102, -0.4746, 291.0212),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'Boat Dealership', Sprite = 455 },
        Categories      = { 'boats' },
    },

    -- A high-end shop, blip hidden from the map.
    ['autodealership'] = {
        Coordinates     = vector3(-2235.3694, -388.1751, 13.5154),
        PedCoordinates  = vector4(-2236.4766, -389.6043, 12.6153, 315.1613),
        PreviewCoords   = vector4(13.4320, -1075.4951, 38.1520, 340.6046),
        PurchaseCoords  = vector4(-2156.9617, -401.5812, 13.3793, 52.2061),
        TestCoordinates = vector4(-936.5190, -3274.7407, 13.9444, 58.1156),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'Premium Dealership', Active = false },
        Categories      = { 'sportsclassics', 'sports', 'super', 'cycles' },
    },
}
