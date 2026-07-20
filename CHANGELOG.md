# Changelog

All notable changes to **nexdev_dealerships** are documented here. The top entry is
what gets published to the GitHub release and the Discord announcement, so keep it
curated. Format follows [Keep a Changelog](https://keepachangelog.com/) and this
project adheres to [Semantic Versioning](https://semver.org/).

> How releases work: bump `version` in `fxmanifest.lua`, add a matching
> `## vX.Y.Z` section at the top of this file, then push to `main`. The release
> workflow tags the version, pulls these notes via `detect-version-bump.mjs`
> (`curatedNotes()`), and posts them to Discord. With no matching section it falls
> back to auto-generated notes parsed from commit messages.

## v1.1.2

Full localization support — the inline English-only locale table is gone.

### Added
- JSON locale system: `locales/en.json` + `locales/es.json` (521 strings) with automatic English fallback for missing keys
- Complete Spanish translation out of the box
- The entire showroom, finance, sell, management, and admin UI is now translatable (previously only ~30 strings went through the old locale table)

### Changed
- **Config migration:** the `Locales = { ... }` table in `shared/locale.lua` was replaced by the JSON loader — if you customized any text there, move your wording into `locales/en.json`. The language is selected via `Config.Locale` in `shared/config.lua`
- Every notification, TextUI prompt, test-drive HUD message, and command help text now comes from the locale files

## v1.1.1

Baseline changelog entry for the current shipped release.
Multi-framework vehicle dealership (ESX / QBCore / Qbox) with a React + Tailwind UI.

_Curated, per-version notes are tracked here from this release onward — add a new
`## vX.Y.Z` section above this one on each version bump._
