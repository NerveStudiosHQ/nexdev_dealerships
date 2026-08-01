-- ════════════════════════════════════════════════════════════════════════════
--   NEX.dev Dealerships — Localization
-- ════════════════════════════════════════════════════════════════════════════
--   Loads locales/<Config.Locale>.json and exposes:
--     * the global `Locale` table (the decoded JSON; `Locale.ui` is shipped to
--       the NUI via the setLocales message), and
--     * a global L(key, ...) accessor used throughout the resource.
--   English (en) is always loaded as the fallback so any key missing from a
--   translation still resolves to readable text.
--
--   Add a language by dropping a new locales/<code>.json next to en.json and
--   pointing Config.Locale (shared/config.lua) at its code.
-- ════════════════════════════════════════════════════════════════════════════

local Locale_Active   = {}
local Locale_Fallback = {}

local function LoadLocale(code)
    if not code or code == "" then return nil end
    local raw = LoadResourceFile(GetCurrentResourceName(), ("locales/%s.json"):format(code))
    if not raw then return nil end
    local ok, decoded = pcall(json.decode, raw)
    if not ok or type(decoded) ~= "table" then
        print(("^1[nexdev_dealerships]^7 locales/%s.json is not valid JSON."):format(tostring(code)))
        return nil
    end
    return decoded
end

Locale_Fallback = LoadLocale("en") or {}

local requested = (Config and Config.Locale) or "en"
Locale_Active   = LoadLocale(requested)
if not Locale_Active then
    if requested ~= "en" then
        print(("^1[nexdev_dealerships]^7 Locale '%s' not found in locales/ — falling back to 'en'."):format(tostring(requested)))
    end
    Locale_Active = Locale_Fallback
end

if not next(Locale_Active) then
    print("^1[nexdev_dealerships]^7 WARNING: no locale loaded — check that locales/en.json exists and is valid JSON.")
end

-- The active locale table. `Locale.ui` is the subtree the NUI receives.
Locale = Locale_Active

-- Resolve a dot-separated key ("finance.paid_off") against a decoded table.
local function Lookup(tbl, key)
    local node = tbl
    for part in string.gmatch(key, "[^.]+") do
        if type(node) ~= "table" then return nil end
        node = node[part]
    end
    return node
end

-- Global translation accessor.
--   L("notify.error")             → "Error"
--   L("test_drive.cooldown", 30)  → "You must wait 30 seconds..." (string.format)
--   L("finance.units")            → { real_minutes = "minutes", ... } (raw passthrough)
-- Missing keys fall back to English, then to the key string itself so nothing
-- ever renders as nil.
function L(key, ...)
    local val = Lookup(Locale_Active, key)
    if val == nil then val = Lookup(Locale_Fallback, key) end
    if val == nil then return key end
    if type(val) == "string" and select("#", ...) > 0 then
        local ok, formatted = pcall(string.format, val, ...)
        if ok then return formatted end
    end
    return val
end
