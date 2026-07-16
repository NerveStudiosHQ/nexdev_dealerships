fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'nex_dealerships'
author 'NEX.dev (donk & wreckz)'
description 'Multi-framework vehicle dealership (ESX / QBCore / Qbox) with React + Tailwind UI'
version '1.1.2'

ui_page 'web/build/index.html'

shared_scripts {
    '@ox_lib/init.lua',
    'shared/bridge.lua',
    'shared/config.lua',
    'shared/locale.lua',
    'shared/locations.lua',
    'shared/vehicle_builds.lua',
    'shared/vehicles.lua',
    'integrations/notify.lua',
}

client_scripts {
    'integrations/target.lua',
    'integrations/textui.lua',
    'integrations/keys.lua',
    'integrations/fuel.lua',
    'client/utils.lua',
    'client/dealership.lua',
    'client/client.lua',
    'client/events.lua',
    'client/func.lua',
    'client/nui.lua',
    'client/testdrive.lua',
    'client/financing.lua',
    'client/management.lua',
    'client/displayplacement.lua',
    'client/admin.lua',
    'client/employees.lua',
    'client/stock.lua',
    'client/sellvehicle.lua',
    'client/directsales.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'integrations/garage.lua',
    'integrations/zsx_vehicles.lua',
    'server/utils.lua',
    'server/financing.lua',
    'server/management.lua',
    'server/admin.lua',
    'server/employees.lua',
    'server/stock.lua',
    'server/sellvehicle.lua',
    'server/directsales.lua',
    'server/server.lua',
    'server/schema.lua',
    'server/version_check.lua',
}

files {
    'web/build/index.html',
    'web/build/**/*',
    'locales/*.json',
}

escrow_ignore {
    'shared/config.lua',
    'shared/locations.lua',
    'shared/locale.lua',
    'shared/vehicle_builds.lua',
    'shared/vehicles.lua',
    'integrations/notify.lua',
    'integrations/target.lua',
    'integrations/textui.lua',
    'integrations/keys.lua',
    'integrations/fuel.lua',
    'integrations/garage.lua',
    'integrations/zsx_vehicles.lua',
}