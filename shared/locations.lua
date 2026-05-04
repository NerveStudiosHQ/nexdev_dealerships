--[[
    nex_dealerships - shared/locations.lua
    NEX Development | DONK

    Dealership locations. Add, remove, or edit entries here without
    touching the rest of the configuration. Each entry attaches to
    Config.Dealerships under the table key you choose.

    Per-dealership keys you can override:
      Job          'all' | 'jobname' | { 'job1', 'job2' }
      Grade        minimum job grade (number) when Job is restricted (default 0)
      Coordinates  map blip + textui anchor
      PedCoordinates / Ped     the salesperson
      PreviewCoords            showroom spot (where the preview vehicle spawns)
      PurchaseCoords           where the bought vehicle is delivered
      TestCoordinates          where the test-drive vehicle spawns
      Blip = { Sprite, scale, Colour, ShortRange, Name, Active }
      Categories   map of GTA category -> bool, only true ones appear
      Society      society/job account (when Config.Purchase.SocietyPayout = true)
      RequiredItem inventory item required to interact (e.g. 'dealership_card')
      DisplayVehicles = {           -- optional, frozen showpieces around the lot
        { model = 'sultan', coords = vector4(x, y, z, h) },
        { model = 'kuruma', coords = vector4(...), colour = { 27, 27 } },     -- GTA paint IDs (primary, secondary)
        { model = 'comet2', coords = vector4(...), rgb = { 217, 70, 239 } },  -- custom RGB paint
      }
]]

Config = Config or {}

Config.Dealerships = {
    ["dealership"] = {
        Job = "all",
        Grade = 0,
        Coordinates     = vector3(-1001.838, -1504.094, 5.7873735),
        PedCoordinates  = vector4(-1000.568, -1503.582, 5.7873749 - 1, 123.02299),
        PreviewCoords   = vector4(-986.2765, -1500.699, 5.5867872, 0.2016265),
        PurchaseCoords  = vector4(-1029.968, -1516.695, 5.179665, 214.04962),
        TestCoordinates = vector4(-976.4021, -1477.364, 4.604206, 34.876091),
        Ped = "s_m_m_autoshop_01",
        Society = nil,
        RequiredItem = nil,
        -- Static showpieces around the lot. Frozen, locked, invincible.
        -- Avoid placing one on top of PreviewCoords or two will overlap when
        -- the menu opens. Coords below are placeholders - dial them in to
        -- your showroom layout.
        -- DisplayVehicles = {
        --     { model = 'sultan', coords = vector4(-988.50, -1505.50, 5.59, 270.0) },
        --     { model = 'kuruma', coords = vector4(-984.00, -1505.50, 5.59, 270.0), colour = { 27, 27 } },
        --     { model = 'comet2', coords = vector4(-979.50, -1505.50, 5.59, 270.0), rgb = { 217, 70, 239 } },
        -- },
        Blip = {
            Sprite     = 225,
            scale      = 0.6,
            Colour     = 2,
            ShortRange = true,
            Name       = "Dealership",
            Active     = true,
        },
        Categories = {
            ["compacts"]       = false,
            ["sedans"]         = true,
            ["suvs"]           = true,
            ["coupes"]         = true,
            ["muscle"]         = true,
            ["sportsclassics"] = false,
            ["sports"]         = false,
            ["super"]          = false,
            ["motorcycles"]    = true,
            ["offroad"]        = true,
            ["industrial"]     = false,
            ["utility"]        = false,
            ["vans"]           = true,
            ["cycles"]         = true,
            ["boats"]          = false,
            ["helicopters"]    = false,
            ["planes"]         = false,
            ["service"]        = false,
            ["emergency"]      = false,
            ["military"]       = false,
            ["commercial"]     = false,
            ["openwheel"]      = false,
        },
    },

    ["boatshop"] = {
        Job = "all",
        Grade = 0,
        Coordinates     = vector3(-930.7667, -1489.8695, 1.5954),
        PedCoordinates  = vector4(-931.2570, -1488.5648, 0.5954, 203.7110),
        PreviewCoords   = vector4(-930.7531, -1460.4102, -0.4746, 291.0212),
        PurchaseCoords  = vector4(-930.7531, -1460.4102, -0.4746, 291.0212),
        TestCoordinates = vector4(-930.7531, -1460.4102, -0.4746, 291.0212),
        Ped = "s_m_m_autoshop_01",
        Society = nil,
        RequiredItem = nil,
        Blip = {
            Sprite     = 455,
            scale      = 0.6,
            Colour     = 2,
            ShortRange = true,
            Name       = "Boat Dealership",
            Active     = true,
        },
        Categories = {
            ["compacts"]       = false,
            ["sedans"]         = false,
            ["suvs"]           = false,
            ["coupes"]         = false,
            ["muscle"]         = false,
            ["sportsclassics"] = false,
            ["sports"]         = false,
            ["super"]          = false,
            ["motorcycles"]    = false,
            ["offroad"]        = false,
            ["industrial"]     = false,
            ["utility"]        = false,
            ["vans"]           = false,
            ["cycles"]         = false,
            ["boats"]          = true,
            ["helicopters"]    = false,
            ["planes"]         = false,
            ["service"]        = false,
            ["emergency"]      = false,
            ["military"]       = false,
            ["commercial"]     = false,
            ["openwheel"]      = false,
        },
    },

    ["autodealership"] = {
        Job = "all",
        Grade = 0,
        Coordinates     = vector3(-2235.3694, -388.1751, 13.5154),
        PedCoordinates  = vector4(-2236.4766, -389.6043, 12.6153, 315.1613),
        PreviewCoords   = vector4(13.4320, -1075.4951, 38.1520, 340.6046),
        PurchaseCoords  = vector4(-2156.9617, -401.5812, 13.3793, 52.2061),
        TestCoordinates = vector4(-936.5190, -3274.7407, 13.9444, 58.1156),
        Ped = "s_m_m_autoshop_01",
        Society = nil,
        RequiredItem = nil,
        Blip = {
            Sprite     = 225,
            scale      = 0.6,
            Colour     = 2,
            ShortRange = true,
            Name       = "Dealership",
            Active     = false,
        },
        Categories = {
            ["compacts"]       = false,
            ["sedans"]         = false,
            ["suvs"]           = false,
            ["coupes"]         = false,
            ["muscle"]         = false,
            ["sportsclassics"] = true,
            ["sports"]         = true,
            ["super"]          = true,
            ["motorcycles"]    = false,
            ["offroad"]        = false,
            ["industrial"]     = false,
            ["utility"]        = false,
            ["vans"]           = false,
            ["cycles"]         = true,
            ["boats"]          = false,
            ["helicopters"]    = false,
            ["planes"]         = false,
            ["service"]        = false,
            ["emergency"]      = false,
            ["military"]       = false,
            ["commercial"]     = false,
            ["openwheel"]      = false,
        },
    },
}
