# nexdev_dealerships

A multi-framework vehicle dealership for FiveM with a modern React + Tailwind UI.
Sells cars, bikes, boats, helicopters and planes — the UI adapts its labels
automatically based on what's in stock.

---

## Frameworks

Works on **ESX**, **QBCore**, and **Qbox** out of the box. Auto-detects the
running framework — no flag to flip.

## Dependencies

- [`ox_lib`](https://github.com/overextended/ox_lib)
- [`oxmysql`](https://github.com/overextended/oxmysql)

## Optional integrations (auto-detected)

| Type | Supported scripts |
|---|---|
| Target | `ox_target`, `qb-target`, `qtarget` |
| TextUI | `ox_lib`, `qb-core`, `esx` |
| Notify | `ox_lib`, `qb-core`, `esx`, `okok` |
| Keys | `qbx_vehiclekeys`, `qb-vehiclekeys`, `wasabi_carlock`, `qs-vehiclekeys`, `Renewed-Vehiclekeys`, `MrNewbVehicleKeys`, `mk_vehiclekeys`, `t1ger_keys`, jaksam's `vehicles_keys`, `F_RealCarKeysSystem`, `cd_garage` built-in keys — test drives get temporary keys (revoked at the end), purchases get owned keys |
| Fuel | `ox_fuel`, `LegacyFuel`, `cdn-fuel`, `ps-fuel`, `lj-fuel`, `rcore_fuel` |
| Garages | Any garage reading `owned_vehicles` (ESX) / `player_vehicles` (QB / Qbox) — incl. `esx_advancedgarage`, `esx_garage`, `wasabi_advgarage`, `loaf_garage`, `cgarage`, `brutal`, `qb-garages`, `jg-advancedgarages`, `cd_garage`, `okokGarage`, `qs-advancedgarages`, `ZSX_Garages` (every routing column the table has — `parking`/`stored`, `garage`/`state`, `in_garage`, `parked_state`… — is filled automatically; `Config.Garage.ExtraColumns` covers anything exotic). ZSX_Garages only *lists* models present in its own `shared/config_vehicles.lua`, so the dealership catalog is mirrored into that file automatically — restart `ZSX_Garages` when the console says it synced (disable via `Config.Garage.SyncZSXVehicleList = false`) |

If yours isn't on the list, every integration has a `Config.*Fn` hook so you
can plug it in without touching the core.

## Installation

1. Drop the `nexdev_dealerships` folder into your `resources/` directory.
2. Add `ensure nexdev_dealerships` to your `server.cfg`.
3. Make sure `ox_lib` and `oxmysql` start **before** `nexdev_dealerships`.
4. Restart the server.

That's it — the three default dealerships will appear on the map.

## Configuration

Everything you'll want to change lives in two folders. Both stay editable
even if you escrow the resource.

| File | What it controls |
|---|---|
| `shared/config.lua` | Framework selector, target/textui/notify/keys/fuel/garage system, test-drive timing, taxes, discounts, plate prefix, preview camera, Discord webhook |
| `shared/locations.lua` | Dealership locations, ped-vs-marker interaction, blips, allowed vehicle categories, job restrictions |
| `shared/vehicles.lua` | The vehicle catalog — name, brand, price, category |
| `shared/locale.lua` | Translatable strings (English included, add your own language) |
| `integrations/*.lua` | Adapter files for each external system. Edit one if your script's API differs from the defaults |

## Adding a dealership

Open `shared/locations.lua`, copy one of the existing entries, change the
coords, ped, blip, and tick the categories you want to sell. Save. Restart.

Prefer a marker over a salesperson? Add `Interaction = 'marker'` to the
entry — the resource will draw a chevron-up ground marker at
`PedCoordinates` and players press **E** to browse. Tweak the marker
style (type, scale, colour, range) in `Config.Marker`.

## Support

Open a ticket on your support channel of choice. Include your server's
artifact version, your framework, and a screenshot of the issue.
