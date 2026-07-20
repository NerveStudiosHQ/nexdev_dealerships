--[[
    nexdev_dealerships - shared/locations.lua

    Add a dealership by adding an entry below. Only Coordinates,
    PedCoordinates, PreviewCoords, and Categories are required - everything
    else has a sensible default.

    Optional fields:
      Interaction   'ped'    (default) spawn the salesperson at PedCoordinates
                    'marker' skip the ped and draw a ground marker (upward
                             chevron) at PedCoordinates with a "[E] Browse"
                             textui prompt. Style + interact range are set
                             via Config.Marker in shared/config.lua.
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
      Ped           model spawned when Interaction = 'ped' (ignored otherwise).
      Blip = { Name, Sprite, Colour, Active = false } - any field overrides Config.Blip
      DisplayVehicles = { { model='sultan', coords=vector4(...), colour={27,27} }, ... }
]]

Config = Config or {}

Config.Dealerships = {

    -- Premium Deluxe Motorsport (default GTA location). Public, self-service.
    ['pdm'] = {
        Owner = {'cardealer', 4},
        Interaction =  'marker',
        Coordinates     = vector3(-33.0972, -1097.5510, 27.2744),
        PedCoordinates  = vector4(-33.33413, -1103.742, 25.422317, 71.312294),
        PreviewCoords   = vector4(14.82224, -1070.967, 37.743404, 340.14855),
        PurchaseCoords  = vector4(-13.68, -1092.31, 26.67, 159.82),
        TestCoordinates = vector4(-46.7695, -1076.0365, 27.0419, 67.3260),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'PDM Dealership', Sprite = 326, Colour = 2, Scale = 0.6 },
        Categories      = { 'sedans', 'compacts', 'sports', 'motorcycles', 'offroad', 'coupes', 'muscle', 'suvs', 'sportsclassics', 'super' },
    },

    -- Boat dealership (Puerto del Sol marina). Public, self-service.
    ['boats'] = {
        Coordinates     = vector3(-739.55, -1333.75, 1.6),
        PedCoordinates  = vector4(-739.55, -1333.75, 0.6, 0.0),
        PreviewCoords   = vector4(-808.28, -1491.19, -0.47, 113.53),
        PurchaseCoords  = vector4(-714.42, -1340.01, -0.18, 139.38),
        TestCoordinates = vector4(-714.42, -1340.01, -0.18, 139.38),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'Boat Dealership', Sprite = 410, Colour = 2, Scale = 0.6 },
        Categories      = { 'boats' },
    },

    -- Air dealership (LSIA hangars). Public, self-service.
    ['air'] = {
        Coordinates     = vector3(-1623.0, -3151.56, 13.99),
        PedCoordinates  = vector4(-1623.0, -3151.56, 12.99, 0.0),
        PreviewCoords   = vector4(-1267.0, -3013.14, -48.5, 310.96),
        PurchaseCoords  = vector4(-1654.9, -3147.58, 13.99, 324.78),
        TestCoordinates = vector4(-1654.9, -3147.58, 13.99, 324.78),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'Air Dealership', Sprite = 423, Colour = 2, Scale = 0.6 },
        Categories      = { 'planes', 'helicopters' },
    },

    -- Truck dealership (Murrieta Heights). Public, self-service.
    ['truck'] = {
        Coordinates     = vector3(1214.37, -3204.53, 6.03),
        PedCoordinates  = vector4(1214.37, -3204.53, 5.03, 0.0),
        PreviewCoords   = vector4(-1267.0, -3013.14, -48.5, 310.96),
        PurchaseCoords  = vector4(1196.75, -3205.31, 6.0, 91.12),
        TestCoordinates = vector4(1196.75, -3205.31, 6.0, 91.12),
        Ped             = 's_m_m_autoshop_01',
        Blip            = { Name = 'Truck Dealership', Sprite = 477, Colour = 2, Scale = 0.6 },
        Categories      = { 'vans', 'commercial', 'industrial' },
    },
}
