--[[
    nexdev_dealerships - shared/vehicle_builds.lua

    GTA Online DLC vehicle → minimum game-build map.

    PROBLEM THIS SOLVES
    -------------------
    GTA Online vehicles ship with DLC title updates. A vehicle only exists if
    the server's `sv_enforceGameBuild` is at least the build that DLC shipped
    in. On a lower build the model can't spawn, so a player who buys it gets a
    broken/invisible car and reports "this vehicle doesn't work".

    This file maps each DLC vehicle's spawn name to the minimum build it needs.
    The server reads its own enforced build (see NexBuilds.ServerBuild) and
    marks every catalog vehicle `supported` / not. The UI badges the required
    build and (depending on Config.GameBuild.Mode) blocks or hides the ones the
    current build can't run.

    EDITING
    -------
    This file is escrow_ignore'd — edit it freely. Two ways to override:
      * add/correct an entry here (applies server-wide), or
      * set a per-vehicle "Minimum build" in /dealershipadmin (DB override,
        wins over this map). Use the DB override for one-offs, this file for
        bulk/permanent corrections.

    A model NOT listed here is treated as build 0 = base game / always
    available. That is the safe default: it also means streamed *addon*
    vehicles (which aren't DLC-gated) are never falsely hidden. Only list
    genuine stock GTA Online DLC vehicles.
]]

NexBuilds = NexBuilds or {}

-- ───────────────────────────────────────────────────────────────────────────
-- Reference: the FiveM enforced builds and the DLC each one unlocked.
-- Drives the admin "Minimum build" dropdown and the boot-time console summary.
-- ───────────────────────────────────────────────────────────────────────────
NexBuilds.KnownBuilds = {
    { build = 1604, label = 'Base game / legacy' },
    { build = 2060, label = 'Los Santos Summer Special' },
    { build = 2189, label = 'The Cayo Perico Heist' },
    { build = 2372, label = 'Los Santos Tuners' },
    { build = 2545, label = 'The Contract' },
    { build = 2612, label = 'Next-gen exclusives (Expanded & Enhanced)' },
    { build = 2699, label = 'The Criminal Enterprises' },
    { build = 2802, label = 'Los Santos Drug Wars' },
    { build = 2944, label = 'San Andreas Mercenaries' },
    { build = 3095, label = 'The Chop Shop' },
    { build = 3258, label = 'Bottom Dollar Bounties' },
    { build = 3407, label = 'Agents of Sabotage' },
    { build = 3570, label = 'Money Fronts' },
    { build = 3751, label = 'A Safehouse in the Hills' },
}

-- ───────────────────────────────────────────────────────────────────────────
-- DATA: spawn name (lowercase) → minimum sv_enforceGameBuild
--
-- Source: DurtyFree gta-v-data-dumps (vehicles.json `DlcName`), cross-checked
-- against the cfx.re DLC announcement threads + FiveM gamebuild docs (2026-06).
-- ~254 vehicles, builds 2060–3751. Base-game / pre-2060 vehicles are omitted
-- (they spawn on every build). Safe to extend — keep keys lowercase.
-- ───────────────────────────────────────────────────────────────────────────
NexBuilds.Map = {
    -- 2060 — Los Santos Summer Special
    ['club'] = 2060, ['coquette4'] = 2060, ['dukes3'] = 2060, ['gauntlet5'] = 2060,
    ['glendale2'] = 2060, ['landstalker2'] = 2060, ['manana2'] = 2060, ['openwheel1'] = 2060,
    ['openwheel2'] = 2060, ['penumbra2'] = 2060, ['peyote3'] = 2060, ['seminole2'] = 2060,
    ['tigon'] = 2060, ['yosemite3'] = 2060, ['youga3'] = 2060,

    -- 2189 — The Cayo Perico Heist
    ['alkonost'] = 2189, ['annihilator2'] = 2189, ['avisa'] = 2189, ['brioso2'] = 2189,
    ['dinghy5'] = 2189, ['italirsx'] = 2189, ['kosatka'] = 2189, ['longfin'] = 2189,
    ['manchez2'] = 2189, ['patrolboat'] = 2189, ['seasparrow2'] = 2189, ['seasparrow3'] = 2189,
    ['slamtruck'] = 2189, ['squaddie'] = 2189, ['toreador'] = 2189, ['verus'] = 2189,
    ['vetir'] = 2189, ['veto'] = 2189, ['veto2'] = 2189, ['weevil'] = 2189, ['winky'] = 2189,

    -- 2372 — Los Santos Tuners
    ['calico'] = 2372, ['comet6'] = 2372, ['cypher'] = 2372, ['dominator7'] = 2372,
    ['dominator8'] = 2372, ['euros'] = 2372, ['freightcar2'] = 2372, ['futo2'] = 2372,
    ['growler'] = 2372, ['jester4'] = 2372, ['previon'] = 2372, ['remus'] = 2372,
    ['rt3000'] = 2372, ['sultan3'] = 2372, ['tailgater2'] = 2372, ['vectre'] = 2372,
    ['warrener2'] = 2372, ['zr350'] = 2372,

    -- 2545 — The Contract
    ['astron'] = 2545, ['baller7'] = 2545, ['buffalo4'] = 2545, ['champion'] = 2545,
    ['cinquemila'] = 2545, ['comet7'] = 2545, ['deity'] = 2545, ['granger2'] = 2545,
    ['ignus'] = 2545, ['iwagen'] = 2545, ['jubilee'] = 2545, ['mule5'] = 2545,
    ['patriot3'] = 2545, ['reever'] = 2545, ['shinobi'] = 2545, ['youga4'] = 2545, ['zeno'] = 2545,

    -- 2612 — Next-gen "Expanded & Enhanced" exclusives (mpg9ec)
    ['arbitergt'] = 2612, ['astron2'] = 2612, ['cyclone2'] = 2612, ['ignus2'] = 2612, ['s95'] = 2612,

    -- 2699 — The Criminal Enterprises
    ['brioso3'] = 2699, ['conada'] = 2699, ['corsita'] = 2699, ['draugur'] = 2699,
    ['greenwood'] = 2699, ['kanjosj'] = 2699, ['lm87'] = 2699, ['omnisegt'] = 2699,
    ['postlude'] = 2699, ['rhinehart'] = 2699, ['ruiner4'] = 2699, ['sentinel4'] = 2699,
    ['sm722'] = 2699, ['tenf'] = 2699, ['tenf2'] = 2699, ['torero2'] = 2699,
    ['vigero2'] = 2699, ['weevil2'] = 2699,

    -- 2802 — Los Santos Drug Wars
    ['boor'] = 2802, ['brickade2'] = 2802, ['broadway'] = 2802, ['cargoplane2'] = 2802,
    ['entity3'] = 2802, ['eudora'] = 2802, ['everon2'] = 2802, ['issi8'] = 2802,
    ['journey2'] = 2802, ['manchez3'] = 2802, ['panthere'] = 2802, ['powersurge'] = 2802,
    ['r300'] = 2802, ['surfer3'] = 2802, ['tahoma'] = 2802, ['tulip2'] = 2802, ['virtue'] = 2802,

    -- 2944 — San Andreas Mercenaries
    ['avenger3'] = 2944, ['avenger4'] = 2944, ['brigham'] = 2944, ['buffalo5'] = 2944,
    ['clique2'] = 2944, ['conada2'] = 2944, ['coureur'] = 2944, ['gauntlet6'] = 2944,
    ['inductor'] = 2944, ['inductor2'] = 2944, ['l35'] = 2944, ['monstrociti'] = 2944,
    ['raiju'] = 2944, ['ratel'] = 2944, ['speedo5'] = 2944, ['stingertt'] = 2944, ['streamer216'] = 2944,

    -- 3095 — The Chop Shop
    ['aleutian'] = 3095, ['asterope2'] = 3095, ['baller8'] = 3095, ['benson2'] = 3095,
    ['boattrailer2'] = 3095, ['boattrailer3'] = 3095, ['boxville6'] = 3095, ['cavalcade3'] = 3095,
    ['dominator9'] = 3095, ['dorado'] = 3095, ['drifteuros'] = 3095, ['driftfr36'] = 3095,
    ['driftfuto'] = 3095, ['driftjester'] = 3095, ['driftremus'] = 3095, ['drifttampa'] = 3095,
    ['driftyosemite'] = 3095, ['driftzr350'] = 3095, ['fr36'] = 3095, ['freight2'] = 3095,
    ['impaler5'] = 3095, ['impaler6'] = 3095, ['phantom4'] = 3095, ['polgauntlet'] = 3095,
    ['police5'] = 3095, ['terminus'] = 3095, ['towtruck3'] = 3095, ['towtruck4'] = 3095,
    ['trailers5'] = 3095, ['turismo3'] = 3095, ['tvtrailer2'] = 3095, ['vigero3'] = 3095, ['vivanite'] = 3095,

    -- 3258 — Bottom Dollar Bounties
    ['castigator'] = 3258, ['coquette5'] = 3258, ['dominator10'] = 3258, ['driftcypher'] = 3258,
    ['driftnebula'] = 3258, ['driftsentinel'] = 3258, ['driftvorschlag'] = 3258, ['envisage'] = 3258,
    ['eurosx32'] = 3258, ['niobe'] = 3258, ['paragon3'] = 3258, ['pipistrello'] = 3258,
    ['pizzaboy'] = 3258, ['poldominator10'] = 3258, ['poldorado'] = 3258, ['polgreenwood'] = 3258,
    ['policet3'] = 3258, ['polimpaler5'] = 3258, ['polimpaler6'] = 3258, ['vorschlaghammer'] = 3258,
    ['yosemite1500'] = 3258,

    -- 3407 — Agents of Sabotage
    ['banshee3'] = 3407, ['cargobob5'] = 3407, ['chavosv6'] = 3407, ['coquette6'] = 3407,
    ['driftcheburek'] = 3407, ['driftfuto2'] = 3407, ['driftjester3'] = 3407, ['duster2'] = 3407,
    ['firebolt'] = 3407, ['freightcar3'] = 3407, ['jester5'] = 3407, ['polcaracara'] = 3407,
    ['polcoquette4'] = 3407, ['polfaction2'] = 3407, ['polterminus'] = 3407, ['titan2'] = 3407,
    ['uranus'] = 3407, ['youga5'] = 3407,

    -- 3570 — Money Fronts
    ['cheetah3'] = 3570, ['driftchavosv6'] = 3570, ['driftdominator10'] = 3570, ['driftgauntlet4'] = 3570,
    ['drifthardy'] = 3570, ['driftl352'] = 3570, ['everon3'] = 3570, ['flatbed2'] = 3570,
    ['hardy'] = 3570, ['l352'] = 3570, ['maverick2'] = 3570, ['minimus'] = 3570,
    ['policeb2'] = 3570, ['rapidgt4'] = 3570, ['sentinel5'] = 3570, ['stockade4'] = 3570,
    ['suzume'] = 3570, ['tampa4'] = 3570, ['woodlander'] = 3570,

    -- 3751 — A Safehouse in the Hills
    ['astrale'] = 3751, ['driftdominator9'] = 3751, ['driftkeitora'] = 3751, ['driftrt3000'] = 3751,
    ['driftsentinel2'] = 3751, ['fmj2'] = 3751, ['gt750'] = 3751, ['itali2'] = 3751,
    ['keitora'] = 3751, ['luiva'] = 3751, ['polbuffalo'] = 3751, ['polbuffalo6'] = 3751,
    ['sentinel6'] = 3751, ['vivanite2'] = 3751, ['xtreme'] = 3751,
}

-- ───────────────────────────────────────────────────────────────────────────
-- Lookups
-- ───────────────────────────────────────────────────────────────────────────

-- Built-in (map-derived) minimum build for a model. 0 = base game/always on.
function NexBuilds.MapBuild(model)
    if type(model) ~= 'string' then return 0 end
    return NexBuilds.Map[model:lower()] or 0
end

-- Effective minimum build given an optional per-vehicle admin override.
-- A positive override wins; otherwise fall back to the built-in map; else 0.
function NexBuilds.Effective(model, override)
    override = tonumber(override) or 0
    if override > 0 then return override end
    return NexBuilds.MapBuild(model)
end

-- Server's enforced build. Order: explicit Config override → sv_enforceGameBuild
-- convar → 1604 (FiveM's effective floor when nothing is enforced).
-- Safe to call on the client too, but the convar is only meaningful server-side,
-- so `supported` is always computed on the server and shipped to clients.
function NexBuilds.ServerBuild()
    local gb = (Config and Config.GameBuild) or {}
    local override = tonumber(gb.ServerBuild)
    if override and override > 0 then return override end
    local enforced = GetConvarInt('sv_enforceGameBuild', 0)
    if enforced and enforced > 0 then return enforced end
    return 1604
end

-- Is `model` runnable on `serverBuild`? `override` is the per-vehicle DB value.
function NexBuilds.IsSupported(model, override, serverBuild)
    local min = NexBuilds.Effective(model, override)
    if min <= 0 then return true end
    serverBuild = tonumber(serverBuild) or NexBuilds.ServerBuild()
    return serverBuild >= min
end
