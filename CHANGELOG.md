# Changelog

All notable changes to **nexdev_dealerships** are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/) and this project
adheres to [Semantic Versioning](https://semver.org/).

> How releases work: bump `version` in `fxmanifest.lua`, add a matching
> `## vX.Y.Z` section at the top of this file, then push to `main`. The release
> workflow tags the version, pulls these notes straight from this file, and posts
> them to Discord.
>
> Use `### Added`, `### Changed`, `### Fixed`, `### Removed` and `### Notes`
> subheadings — those map to the sections of the Discord announcement. Anything
> written outside them still gets posted, it just lands under Notes.

## v1.1.0 — 2026-07-26

### Added
- Performance spec sheet on the buy menu — top speed, acceleration, handling, braking and traction for the selected vehicle, with an overall rating.
- Search now shows a live match count and a clear button.
- Category chips show how many vehicles sit in each category.
- Short descriptions under the headings on the management and admin screens, so it is clearer what each one does.

### Changed
- Full visual pass over every menu: buy, finance, sell, management, admin and the display-vehicle placement HUD. Bigger panels, clearer separation between sections, and consistent buttons, inputs, tabs and status pills throughout.
- Management tabs now spread across the full width of the bar instead of bunching on the left.
- Menus no longer dim the game behind them.
- Empty states (no vehicles, no sales, no employees) now read as proper placeholders instead of a stray line of text.

### Fixed
- Dialogs no longer show the screen behind them. Editing a vehicle in the catalog, and any dialog opened from inside another one, now appears on its own.
- Long dealership and vehicle names no longer get cut off in menu headings.
- Headings and their descriptions no longer overlap or run into the close button.
- The paint picker's RGB label displayed as "Rgb".

### Notes
- Menus are considerably lighter on performance. They now use no CPU at all while sitting open, large catalogs open roughly twice as fast, and searching a big category is about twice as responsive. Servers running large vehicle lists should notice the difference most.
- Vehicle images are now loaded only as they scroll into view, so opening a big category no longer fires a request for every vehicle at once.
- No configuration changes are required. Existing `shared/config.lua` and `shared/locations.lua` settings carry over untouched.

### Changed Files
Replace the whole resource and restart it.

## v1.0.0 — 2026-07-26

### Notes
- Baseline entry. Changes from this version onward are tracked here.
