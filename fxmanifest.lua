fx_version 'cerulean'
game 'gta5'
lua54 'yes'

author 'NEX Development | Donk'
description 'nex_dealerships - Multi-framework vehicle dealership (ESX / QBCore / Qbox) with React + Tailwind UI'
version '1.0.0'

ui_page 'web/build/index.html'

shared_scripts {
    '@ox_lib/init.lua',
    'shared/locale.lua',
    'shared/bridge.lua',
    'shared/config.lua',
    'shared/locations.lua',     -- dealership coordinates (must load AFTER config.lua)
    'shared/vehicles.lua',
    'integrations/notify.lua',  -- shared so server can dispatch via NexNotify too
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
}

files {
    'web/build/index.html',
    'web/build/**/*'
}

escrow_ignore {
    'shared/config.lua',
    'shared/locations.lua',
    'shared/locale.lua',
    'shared/vehicles.lua',
    'integrations/notify.lua',
    'integrations/target.lua',
    'integrations/textui.lua',
    'integrations/keys.lua',
    'integrations/fuel.lua',
    'integrations/garage.lua',
}