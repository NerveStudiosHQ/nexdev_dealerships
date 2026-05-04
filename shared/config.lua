--[[
    nex_dealerships
    NEX Development | DONK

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
Config.Locale    = 'en'     -- key into shared/locale.lua
Config.Debug     = false    -- prints framework detection + key actions

-- ───────────────────────────────────────────────────────────────────────────
-- Target system - how the player interacts with the dealership ped
-- ───────────────────────────────────────────────────────────────────────────
Config.Target = {
    System   = 'auto',      -- 'auto' | 'ox_target' | 'qb-target' | 'qtarget' | 'textui'
    Distance = 2.5,         -- max distance to interact
    Icon     = 'fa-solid fa-car',
    Label    = 'Browse Vehicles',
}

-- ───────────────────────────────────────────────────────────────────────────
-- TextUI - hint shown when no target system is available, or when
-- Config.Target.System is set to 'textui'
-- ───────────────────────────────────────────────────────────────────────────
Config.TextUI = {
    System   = 'auto',      -- 'auto' | 'ox_lib' | 'qb' | 'esx' | 'native'
    Key      = 38,          -- E
    KeyLabel = '[E]',
    Distance = 2.0,         -- proximity to show the hint
    Position = 'top-center' -- ox_lib only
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
--   'auto'             pick the first installed integration
--   'qb-vehiclekeys'   qb-core stock; fires vehiclekeys:client:SetOwner
--   'wasabi_carlock'   server export GiveKey(source, plate)
--   'qs-vehiclekeys'   Quasar; server event qs-vehiclekeys:server:GiveKeys
--   'mk_vehiclekeys'   server event mk_vehiclekeys:server:RegisterKey
--   't1ger_keys'       T1GER; server event t1ger_keys:addNew
--   'jaksam'           jaksam vehicles_keys; client event vehicles_keys:setOwner
--   'none'             do nothing (e.g. paid script handles it via DB triggers)
--   'custom'           use Config.KeyFn(vehicle, plate, model)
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
-- expects, so any garage script that reads from that table picks the vehicle
-- up automatically. There is no per-garage API to call.
--
--   ESX  -> owned_vehicles  (esx_garage / esx_advancedgarage / wasabi_advgarage
--                            / cgarage / loaf_garage / brutal_advancedgarage)
--   QB   -> player_vehicles (qb-garages / jg-advancedgarages / okokGarage /
--                            cd_garage / qs-advancedgarages)
--   QBox -> player_vehicles via qbx_vehicles:CreatePlayerVehicle when present,
--          otherwise the same direct insert as QB.
--
-- DefaultGarage just needs to be a garage name that exists in your garage
-- script's config. State 1 = parked at garage (vehicle in storage), state 0
-- = OUT (in the player's pocket). For ESX this maps to the `stored` column.
--
-- For non-standard schemas, override Config.GiveVehicleFn at the bottom.
-- ───────────────────────────────────────────────────────────────────────────
Config.Garage = {
    DefaultGarage = 'pillboxgarage',
    State         = 1,   -- 1 = OUT (with the player), 0 = IN (parked at garage)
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
-- Purchase rules
-- ───────────────────────────────────────────────────────────────────────────
Config.Purchase = {
    AllowCash      = true,
    AllowBank      = true,
    TaxPercent     = 0.0,        -- e.g. 5.5 means 5.5% added on top of the listed price
    SocietyPayout  = false,      -- if true, job-locked dealerships pay the price into the job's society account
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
-- Showroom preview camera
-- ───────────────────────────────────────────────────────────────────────────
Config.Preview = {
    CameraDistance = 5.5,     -- metres from the vehicle
    CameraHeight   = 1.5,     -- metres above the ground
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
    BotName       = 'NEX Dealerships',
    Avatar        = '',
    LogPurchases  = true,
    LogTestDrives = false,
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
