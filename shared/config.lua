--[[
    nexdev_dealerships

    Master configuration. Each section is independent - override anything you
    don't want with `nil` or change `System` to `'none'`/`'custom'` and
    provide your own function in the *Fn fields at the bottom.
]]

Config = {}

-- ───────────────────────────────────────────────────────────────────────────
-- Core
-- ───────────────────────────────────────────────────────────────────────────
Config.Framework = 'auto'   -- 'auto' | 'esx' | 'qb' | 'qbox' | 'standalone'
Config.OldESX    = false    -- legacy ESX (pre-1.2) identifier API
Config.Locale    = 'en'     -- language code: loads locales/<code>.json. To add a
                            -- language, copy locales/en.json to e.g. locales/de.json,
                            -- translate the values (keep the keys), set this to 'de'.
Config.Debug     = false    -- prints framework detection + key actions

-- ───────────────────────────────────────────────────────────────────────────
-- Theme - the whole UI is monochrome (black + one accent). Recolor every white
-- element (buttons, headings, borders, glows, active states, focus rings) by
-- changing this one value. Accepts a hex string ('#e11d48', '#1f9ef3') or an
-- 'r g b' / 'r,g,b' triplet. Leave as '#FFFFFF' for the stock black & white look.
-- On-accent text (text sitting on a filled button) auto-picks black or white
-- from the accent's brightness so it stays readable.
-- ───────────────────────────────────────────────────────────────────────────
Config.Theme = {
    AccentColor = '#1f9ef3',
}

-- ───────────────────────────────────────────────────────────────────────────
-- Interaction mode - top-level switch between target and textui prompts.
--   'auto'   : use a target script if one is running, else fall back to textui
--   'target' : force target wiring (prints a warning and falls back to textui
--              if no supported target script is available)
--   'textui' : force the proximity textui prompt (no target wiring at all)
-- ───────────────────────────────────────────────────────────────────────────
Config.Interaction = 'auto'   -- 'auto' | 'target' | 'textui'

-- ───────────────────────────────────────────────────────────────────────────
-- Target system - which target script to use when Config.Interaction
-- resolves to target mode (auto-detected when set to 'auto').
-- ───────────────────────────────────────────────────────────────────────────
Config.Target = {
    System   = 'auto',      -- 'auto' | 'ox_target' | 'qb-target' | 'qtarget'
    Distance = 2.5,         -- max distance to interact
    Icon     = 'fa-solid fa-car',
    Label    = 'Browse Vehicles',
}

-- ───────────────────────────────────────────────────────────────────────────
-- TextUI - which textui adapter to use when Config.Interaction resolves
-- to textui mode (auto-detected when set to 'auto').
-- ───────────────────────────────────────────────────────────────────────────
Config.TextUI = {
    System   = 'auto',      -- 'auto' | 'ox_lib' | 'qb' | 'esx' | 'native'
    Key      = 38,          -- E
    KeyLabel = '[E]',
    Distance = 2.0,         -- proximity to show the hint
    Position = 'right-center' -- ox_lib only: top-center | right-center | left-center | bottom-center
}

-- ───────────────────────────────────────────────────────────────────────────
-- Notifications
-- ───────────────────────────────────────────────────────────────────────────
Config.Notify = {
    System          = 'auto', -- 'auto' | 'ox_lib' | 'qb' | 'esx' | 'okok' | 'native' | 'custom'
    DefaultDuration = 4000,   -- ms
    Position        = 'top',  -- ox_lib only: top | top-right | top-left | bottom | bottom-right | bottom-left | center-right | center-left
}

-- ───────────────────────────────────────────────────────────────────────────
-- Vehicle keys - hand the new vehicle's keys to the player
--
--   'auto'              pick the first installed integration (recommended)
--   'qbx_vehiclekeys'   Qbox; server export GiveKeys(src, vehicle)
--   'qb-vehiclekeys'    qb-core stock; fires vehiclekeys:client:SetOwner
--   'wasabi_carlock'    Wasabi; server export GiveKey(source, plate)
--   'qs-vehiclekeys'    Quasar; client export GiveKeys(plate, model)
--                       (falls back to the legacy qs server event)
--   'renewed'           Renewed-Vehiclekeys; export addKey(plate)
--   'mrnewb'            MrNewbVehicleKeys; export GiveKeysByPlate(plate)
--   'mk_vehiclekeys'    MK; client export AddKey(vehicle)
--   't1ger_keys'        T1GER; t1ger_keys:updateOwnedKeys (purchases) +
--                       GiveTemporaryKeys (test drives)
--   'jaksam'            jaksam vehicles_keys; server export
--                       giveVehicleKeysToPlayerId ('owned' on purchase,
--                       'temporary' on test drives; owned-vehicle cache is
--                       auto-refreshed after buy/finance/repo/sell)
--   'f_realcarkeys'     F_RealCarKeysSystem; generateVehicleKeys event
--   'cd_garage'         Codesign garage built-in keys; cd_garage:AddKeys +
--                       AddKeysOwnedVehicle (auto-picked only when no
--                       dedicated keys script is running)
--   'none'              do nothing (e.g. paid script handles it via DB triggers)
--   'custom'            use Config.KeyFn(vehicle, plate, model)
--
-- Test drives hand out TEMPORARY keys where the script distinguishes and
-- revoke them when the drive ends. Purchases grant owned/permanent keys —
-- the vehicle row is already in the DB by the time keys are issued, so
-- DB-backed key scripts (t1ger, jaksam, F_Real) work out of the box.
-- ───────────────────────────────────────────────────────────────────────────
Config.Keys = {
    System = 'auto',
}

-- ───────────────────────────────────────────────────────────────────────────
-- Fuel - set the spawn fuel level on the new vehicle
--
--   'none'         only set the native fuel level
--   'ox_fuel'      Entity(vehicle).state.fuel = level   (statebag, correct API)
--   'lj-fuel'      Entity(vehicle).state.fuel = level   (statebag)
--   'LegacyFuel'   exports['LegacyFuel']:SetFuel(vehicle, level)
--   'cdn-fuel'     exports['cdn-fuel']:SetFuel(vehicle, level)
--   'ps-fuel'      exports['ps-fuel']:SetFuel(vehicle, level)
--   'rcore_fuel'   exports.rcore_fuel:setFuel(vehicle, level)
--   'custom'       use Config.FuelFn(vehicle, level)
-- ───────────────────────────────────────────────────────────────────────────
Config.Fuel = {
    System     = 'none',
    SpawnLevel = 100,    -- 0-100
}

-- ───────────────────────────────────────────────────────────────────────────
-- Garage - where the purchased vehicle gets persisted
--
-- This script writes the new vehicle to whichever table the active framework
-- expects, AND fills every garage-routing column that table happens to have,
-- so ANY garage script picks the car up automatically - no per-garage API,
-- no column-name matching. (See integrations/garage.lua for the column list.)
--
--   ESX  -> owned_vehicles  (esx_garage / esx_advancedgarage / wasabi_advgarage
--                            / cgarage / loaf_garage / brutal_advancedgarage /
--                            ZSX_Garages)
--   QB   -> player_vehicles (qb-garages / jg-advancedgarages / okokGarage /
--                            cd_garage / qs-advancedgarages / ZSX_Garages)
--   QBox -> player_vehicles via qbx_vehicles:CreatePlayerVehicle when present,
--          otherwise the same direct insert as QB.
--
-- DefaultGarage just needs to be a garage name that exists in your garage
-- script's config (it's written to `parking`/`garage`). For ZSX_Garages a
-- freshly-bought car is left "garage_not_defined" so it shows up in whatever
-- garage the player opens until they park it somewhere specific - so even a
-- mismatched DefaultGarage still works on ZSX.
--
-- State: 1 = IN garage (stored / retrievable from the garage), 0 = OUT (handed
-- to the player). For ESX this maps to the `stored` column, for QB to `state`.
--
-- Cache-based garages: some garage scripts keep the player's vehicle list in
-- memory and only refresh on reconnect, so a just-financed car wouldn't appear
-- and a just-repossessed one wouldn't leave until rejoin. ZSX_Garages is
-- auto-detected and re-synced after every give/repo/sell (no config needed).
--
-- SyncZSXVehicleList: ZSX_Garages only LISTS vehicles whose model is in its
-- own catalogue (ZSX_Garages/shared/config_vehicles.lua) — a custom/addon car
-- missing from that file parks fine but never shows in the garage list. When
-- true (default), every model in the dealership catalog is mirrored into that
-- file automatically (appended between marker comments; ZSX's own entries are
-- never touched). Restart ZSX_Garages after the console says it synced.
--
-- OnRefresh (optional): if you run a DIFFERENT cache-based garage, wire its
-- refresh export here. Called with the player's server id after any
-- give/repo/sell. Example:
--   OnRefresh = function(src)
--       exports.your_garage:RefreshPlayer(src)
--   end
--
-- OnGiven (optional): extra callback fired only after a successful give
-- (purchase / finance). function(src, player, model, plate, ctx).
--
-- ExtraColumns (optional): { column = value } pairs forced into the insert
-- (and the post-insert routing update) on top of the auto-filled ones —
-- the escape hatch for a garage script whose routing column we don't know
-- about. Columns that don't exist on the table are ignored, and a column
-- that's also auto-filled takes YOUR value. Example for pinning cd_garage's
-- garage id (left at its DB default 'A' otherwise):
--   ExtraColumns = { garage_id = 'B' }
--
-- For non-standard schemas, override Config.GiveVehicleFn at the bottom.
-- ───────────────────────────────────────────────────────────────────────────
Config.Garage = {
    DefaultGarage = 'pillboxgarage',
    State         = 1,    -- 1 = IN garage (stored), 0 = OUT (with the player)
    OnRefresh     = nil,  -- optional function(src) — sync other cache-based garages
    OnGiven       = nil,  -- optional function(src, player, model, plate, ctx)
    ExtraColumns  = nil,  -- optional { column = value } forced into the vehicle row

    SyncZSXVehicleList = true,  -- mirror catalog models into ZSX_Garages'
                                -- config_vehicles.lua so custom cars show in
                                -- its garage list (see comment above)
}

-- ───────────────────────────────────────────────────────────────────────────
-- Test drive
-- ───────────────────────────────────────────────────────────────────────────
Config.TestDrive = {
    Time               = 120,    -- seconds the test lasts
    Cooldown           = 30,     -- seconds between consecutive tests
    DisableDamage      = true,   -- vehicle takes no damage
    DisableWantedLevel = true,   -- ignore wanted level during the drive
    ReturnPlayer       = true,   -- teleport player back to dealership ped at end
    ShowTimer          = true,   -- HUD countdown
    TimerPosition      = { x = 0.45, y = 0.02 },
    TempPlate          = 'TESTDRV',
    DespawnOnExit      = true,   -- delete the test vehicle when player exits
}

-- ───────────────────────────────────────────────────────────────────────────
-- Game-build gating (GTA Online DLC vehicles)
--
-- GTA Online vehicles only exist if the server's `sv_enforceGameBuild` is high
-- enough for the DLC they shipped in. On a lower build the model can't spawn,
-- so a player who buys it gets a broken car and reports "it doesn't work".
--
-- The model→build map lives in shared/vehicle_builds.lua (editable). The server
-- reads its own enforced build automatically and flags every catalog vehicle as
-- supported or not. This block controls what players see for the unsupported
-- ones. Per-vehicle overrides are set in /dealershipadmin.
-- ───────────────────────────────────────────────────────────────────────────
Config.GameBuild = {
    Enabled     = true,        -- master switch; false = ignore builds entirely
    -- How unsupported vehicles behave in the showroom:
    --   'block' : show greyed with a "Requires bXXXX" badge; Buy / Finance /
    --             Test Drive are disabled (server also refuses the purchase)
    --   'badge' : show the badge but still allow purchase (e.g. you're about to
    --             bump your build and want to pre-sell)
    --   'hide'  : filter unsupported vehicles out of the list completely
    Mode        = 'block',
    ShowBadge   = true,        -- show the "bXXXX" required-build badge on DLC cars
    BlockTestDrive = true,     -- also block test drive on unsupported vehicles

    -- Build detection. Auto-detect reads `sv_enforceGameBuild` from the server.
    -- Leave ServerBuild = nil to auto-detect; set a number to force a value
    -- (e.g. if you stream newer-DLC cars as addons so they work on a lower
    -- enforced build, set this to that DLC's build to mark them supported).
    ServerBuild = nil,         -- nil = auto-detect (falls back to 1604)
}

-- ───────────────────────────────────────────────────────────────────────────
-- Purchase rules
-- ───────────────────────────────────────────────────────────────────────────
Config.Purchase = {
    AllowCash      = true,
    AllowBank      = true,
    TaxPercent     = 0.0,        -- e.g. 5.5 means 5.5% added on top of the listed price
    SocietyPayout  = false,      -- if true, job-locked dealerships pay the price into the job's society account
    -- % of every sale paid directly to the dealership's DB-assigned owner
    -- (set via /dealershipadmin -> Set Owner). The remaining cut is what
    -- actually reaches the society / dealership-balance flow below. Set to
    -- 0 to disable the split entirely and send 100% to the business.
    OwnerSplitPercent = 30,
    DiscountByJob  = {           -- flat % off, applied if the player's current job is a key here
        -- mechanic = 10,
        -- police   = 5,
    },
    PlatePrefix    = '',         -- e.g. 'NEX' produces 'NEX12345'
    PlateLength    = 8,          -- total plate length (incl. prefix)
    UpperPlate     = true,       -- force upper-case
    AllowDuplicate = false,      -- if false, plate is regenerated until unique (max 5 attempts)
}

-- ───────────────────────────────────────────────────────────────────────────
-- Vehicle financing
--
-- When enabled, the purchase UI lets the player pick "Pay in Full" or
-- "Finance". A financed deal collects DownPaymentPercent up-front, hands
-- the keys over immediately, and then debits the configured payment from
-- the player's bank/cash on every interval until the loan is paid off.
--
-- Players run /financemenu to see active loans and pay early. Disable
-- the whole feature by setting Enabled = false (existing pay-in-full flow
-- stays unchanged).
--
-- NOTE: Financing requires a real player identifier, so it is auto-disabled
-- under Bridge.Framework == 'standalone'.
-- ───────────────────────────────────────────────────────────────────────────
Config.Financing = {
    Enabled            = true,
    AllowFullPay       = true,                  -- show "Pay in Full" button
    AllowFinance       = true,                  -- show "Finance" button
    DownPaymentPercent = 20,                    -- 0-100, taken upfront when financing
    InterestPercent    = 10,                    -- flat % added to the financed remainder
    Terms              = { 7, 14, 30, 60 },     -- payment-count options offered to the player
    DefaultTerm        = 14,
    MinDownPayment     = 0,                     -- floor in $; ignore percent if it produces a smaller number
    PayMethods         = { 'bank', 'cash' },    -- accounts the player can use to pay installments
    DefaultPayMethod   = 'bank',
    Interval = {
        Unit  = 'real_minutes',                 -- 'real_minutes' | 'real_hours' | 'real_days' | 'ingame_days'
        Value = 60,                             -- one payment every (Value Unit)s
    },
    GraceMinutes       = 15,                    -- buffer past Interval before a missed payment counts
    LatePolicy         = 'fee',                 -- 'accumulate' | 'fee' | 'repossess'
    LateFeePercent     = 5,                     -- if LatePolicy = 'fee', added to the missed installment
    RepoAfterMissed    = 3,                     -- if LatePolicy = 'repossess'
    RepoAction         = 'delete',              -- 'delete' (wipe from owned_vehicles) | 'relist' (delete + add back to dealership pool, if room)
    NotifyOnDue        = true,                  -- ping the player on the client when a payment fires
    NotifyOnSuccess    = true,
    NotifyOnInsufficient = true,                -- ping player when an auto-debit failed
    Command            = 'financemenu',         -- /financemenu (set to '' to disable command)
}

-- ───────────────────────────────────────────────────────────────────────────
-- Management dashboard (/dealershipmgmt)
--
-- Only dealerships that set `Owner = 'jobname'` in shared/locations.lua
-- show up here. Public lots are skipped automatically.
-- ───────────────────────────────────────────────────────────────────────────
Config.Management = {
    Enabled       = true,
    Command       = 'dealershipmgmt',
    AcePermission = 'nexdev_dealerships.manage',  -- admins always have access
    PageSize      = 25,
}

-- ───────────────────────────────────────────────────────────────────────────
-- Admin panel (/dealershipadmin) - server-wide vehicle catalog editor
--
-- Lets admins add / edit / delete vehicles in the catalog and import in
-- bulk from qb-core, qbox, or esx. Locked to the ace permission below.
--
-- Grant access in your server.cfg with:
--   add_ace identifier.steam:STEAMHEX nexdev_dealerships.admin allow
--   add_ace group.admin nexdev_dealerships.admin allow
-- ───────────────────────────────────────────────────────────────────────────
Config.AdminPanel = {
    Enabled       = true,
    Command       = 'dealershipadmin',
    AcePermission = 'nexdev_dealerships.admin',
    -- Defaults applied to imported vehicles that don't ship with the field
    Import = {
        DefaultPrice    = 25000,
        DefaultCategory = 'sedans',
    },
}

-- ───────────────────────────────────────────────────────────────────────────
-- Employees & commission
--
-- Per-dealership staff list (table: nexdev_dealership_employees). Owners and
-- managers can hire / fire / change roles via the management dashboard;
-- a configurable per-employee commission percentage is paid out of every
-- direct sale they handle.
--
-- The owner role is implicit (whoever holds the dealership's owner_id in
-- nexdev_dealership_settings is treated as 'owner' even without a row here).
-- ───────────────────────────────────────────────────────────────────────────
Config.Employees = {
    Enabled            = true,
    Roles              = { 'manager', 'employee' },     -- besides 'owner'
    DefaultCommission  = 5,                             -- % of sale, applied to new hires
    MaxCommission      = 50,
    -- Which roles can: HirEmployees / SetCommission / SeeBalance
    Permissions = {
        manager  = { hire = true,  setCommission = true,  seeBalance = true,  withdraw = false },
        employee = { hire = false, setCommission = false, seeBalance = false, withdraw = false },
    },
    -- When SyncFrameworkJob is true (default), hiring an employee also gives
    -- them the dealership's job in QB/QBX/ESX so they pass the job-gated
    -- selling checks. Firing reverts them to FiredJob (typically 'unemployed').
    -- The job name is resolved from each dealership's `Owner` config field
    -- (string job name, or {jobName, minGrade}); without an Owner field the
    -- dealership is treated as not job-gated and this sync is a no-op.
    --
    -- RoleGrades maps each role to the grade that gets set on the player.
    -- 'owner' covers the literal DB owner_identifier and the management ace
    -- holder, so they keep being the highest grade.
    SyncFrameworkJob = true,
    RoleGrades = {
        owner    = 4,
        manager  = 3,
        employee = 1,
    },
    FiredJob   = 'unemployed',
    FiredGrade = 0,
}

-- ───────────────────────────────────────────────────────────────────────────
-- Stock & restock orders
--
-- Owned dealerships sell from a stocked SKU pool (table:
-- nexdev_dealership_stock). Each model has on-hand quantity + an optional
-- per-dealership price override. Owners place restock orders that take
-- a configurable real-time delay before the stock lands (table:
-- nexdev_dealership_orders); cost is debited from the dealership's balance.
--
-- Self-service dealerships ignore stock entirely (unlimited inventory).
-- ───────────────────────────────────────────────────────────────────────────
Config.Stock = {
    Enabled         = true,
    EnforceOnOwned  = true,                 -- owned lots can't sell at zero stock
    EnforceOnPublic = false,                -- self-service lots ignore stock
    HideOutOfStock  = true,                 -- hide sold-out models from the browse menu (only enforced lots; non-enforced lots always show everything)
    StartingStock   = 0,                    -- initial qty for a fresh model
    LowStockWarn    = 3,                    -- show a "low stock" badge under this
    Restock = {
        CostPercent      = 60,              -- restock cost = listed price × this %
        MinDeliverySecs  = 300,             -- 5 min minimum
        MaxDeliverySecs  = 3600,            -- 1 hour cap
        SecsPerUnit      = 30,              -- delivery time = base + (qty × this)
        PaidFromBalance  = true,            -- debit dealership.bank_balance
    },
}

-- ───────────────────────────────────────────────────────────────────────────
-- Direct sales (employee-mediated purchases)
--
-- An employee selects a vehicle in the showroom UI, picks a customer
-- (online player nearby) and the customer is prompted to accept. On
-- acceptance the employee earns commission and the dealership balance
-- receives the rest. Lets owned dealerships function as roleplay
-- businesses without forcing customers through the self-service ped.
-- ───────────────────────────────────────────────────────────────────────────
Config.DirectSales = {
    Enabled             = true,
    PromptTimeoutSecs   = 30,               -- how long the customer has to accept
    MaxNearbyDistance   = 5.0,              -- metres; customer must be within this
    AllowFinancePath    = true,             -- direct sale can also be financed
}

-- ───────────────────────────────────────────────────────────────────────────
-- Sell vehicle (player → dealership)
--
-- Players can sell an owned vehicle back to a dealership for a percentage
-- of its current catalog price. The vehicle is removed from the player's
-- garage and the cash is paid into their account; the dealership's stock
-- of that model goes up by 1 (if Stock is enabled).
-- ───────────────────────────────────────────────────────────────────────────
Config.SellVehicle = {
    Enabled             = true,
    BuybackPercent      = 40,               -- player gets this % of catalog price
    BuybackAccount      = 'bank',           -- 'bank' | 'cash'
    OnlyOwnedDealership = false,            -- if true, only owned lots accept buybacks
    AddToStock          = true,             -- bump stock when buyback completes
}

-- ───────────────────────────────────────────────────────────────────────────
-- Showroom preview camera
-- ───────────────────────────────────────────────────────────────────────────
Config.Preview = {
    CameraDistance = 9.0,     -- metres from the vehicle
    CameraHeight   = 2.5,     -- metres above the ground
    FOV            = 50.0,
    AutoRotate     = true,    -- orbit the camera around the vehicle
    RotateSpeed    = 0.15,    -- degrees per frame
    HidePlayer     = true,    -- make the player ped invisible during preview
    LockEngine     = true,    -- engine on but vehicle frozen
    DirtLevel      = 0.0,     -- 0 = clean, 15 = filthy
}

-- ───────────────────────────────────────────────────────────────────────────
-- Discord webhook logging (optional)
-- ───────────────────────────────────────────────────────────────────────────
Config.Logs = {
    Enabled       = false,
    Webhook       = '',
    BotName       = 'NEX.dev Dealerships',
    Avatar        = '',
    LogPurchases  = true,
    LogTestDrives = false,
}

-- ───────────────────────────────────────────────────────────────────────────
-- Ground marker styling (used by lots that set `Interaction = 'marker'` in
-- shared/locations.lua instead of spawning a ped). The marker is drawn at
-- PedCoordinates and the player presses E within InteractDistance to open
-- the dealership.
--
-- Marker `Type` values are GTA marker IDs. Defaults to 2 (ThickChevronUp,
-- the iconic upward-pointing arrow). Other common picks: 0 = UpsideDownCone,
-- 1 = VerticalCylinder, 6 = VerticalCircle, 27 = HorizontalCircleSkinny.
-- ───────────────────────────────────────────────────────────────────────────
Config.Marker = {
    Type             = 2,                                       -- ThickChevronUp
    Scale            = { x = 0.6, y = 0.6, z = 0.8 },
    Colour           = { r = 255, g = 255, b = 255, a = 200 },
    BobUpAndDown     = true,
    Rotate           = true,
    FaceCamera       = false,
    Offset           = { x = 0.0, y = 0.0, z = 1.0 },           -- relative to PedCoordinates
    DrawDistance     = 25.0,                                    -- skip the DrawMarker call past this range
    InteractDistance = 2.0,                                     -- proximity at which the textui hint appears
}

-- ───────────────────────────────────────────────────────────────────────────
-- Default blip styling (each dealership's `Blip` table can override)
-- ───────────────────────────────────────────────────────────────────────────
Config.Blip = {
    DefaultSprite     = 225,
    DefaultColour     = 2,
    DefaultScale      = 0.6,
    DefaultShortRange = true,
}

-- ───────────────────────────────────────────────────────────────────────────
-- Optional function overrides. Set any of these to a function to bypass the
-- selectors above and use your own integration. Leave as nil to use the
-- System-based dispatch.
--
--   Config.NotifyFn(title, message, kind, duration)
--   Config.KeyFn(vehicle, plate, model)
--   Config.FuelFn(vehicle, level)
--   Config.PlateFn() -> 'PLATE123'  -- return a plate string
--   Config.CanPurchaseFn(source, dealershipKey, vehicle) -> true | false, 'reason'
--   Config.GiveVehicleFn(source, player, model, plate, ctx) -> true | false
--                          ctx = { garage, state, dealership }
--                          Return true to short-circuit the built-in DB insert.
-- ───────────────────────────────────────────────────────────────────────────
Config.NotifyFn      = nil
Config.KeyFn         = nil
Config.FuelFn        = nil
Config.PlateFn       = nil
Config.CanPurchaseFn = nil
Config.GiveVehicleFn = nil

-- Backwards-compatible aliases. Older versions of this script let users set a
-- top-level `Config.Notify = function(...)` and `Config.KeyExport = ...`.
-- Those will still work - the bridge unwraps them at runtime.
Config.NotifyLegacy = nil  -- set to a function to use it as Config.NotifyFn
Config.KeyExport    = nil  -- set to a function to use it as Config.KeyFn

-- ───────────────────────────────────────────────────────────────────────────
-- Dealerships
-- ───────────────────────────────────────────────────────────────────────────
-- Locations live in their own file: shared/locations.lua
-- That file populates Config.Dealerships and is also user-editable
-- (escrow_ignore'd in fxmanifest.lua) so you can move peds around without
-- re-uploading the asset.
-- ───────────────────────────────────────────────────────────────────────────
