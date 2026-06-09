Locale = 'en'

Locales = {
    ["en"] = {
        -- Header (used as a fallback when the dealership doesn't pass a name)
        ["main_title"]          = 'Vehicle Dealership',
        ["main_subtitle"]       = 'Browse the showroom and take your pick.',

        -- Section labels
        ["search"]              = 'Search by name',
        ["car_name"]            = 'Vehicle name',
        ["total_price"]         = 'Total price',
        ["specification"]       = 'Performance',
        ["specification_desc"]  = 'Live performance metrics for the selected vehicle.',
        ["colors"]              = 'Paint',
        ["colors_desc"]         = 'Pick a primary paint colour for the live preview.',

        -- Stat labels (generic; apply to cars, bikes, boats, aircraft alike)
        ["speed"]               = 'Top Speed',
        ["acceleration"]        = 'Acceleration',
        ["handling"]            = 'Handling',
        ["braking"]             = 'Braking',
        ["traction"]            = 'Traction',

        -- Buttons
        ["pay_card"]            = 'Pay by Card',
        ["pay_cash"]            = 'Pay by Cash',
        ["test_drive"]          = 'Test Drive',
        ["test_drive_air"]      = 'Test Flight',     -- planes / helicopters
        ["test_drive_water"]    = 'Take it Out',     -- boats
        ["test_drive_bike"]     = 'Test Ride',       -- bikes / cycles

        -- Toasts
        ["error"]               = 'Error',
        ["success"]             = 'Success',
        ["info"]                = 'Info',
        ["not_enough_money"]    = 'You do not have enough money to purchase this vehicle.',
        ["test_drive_cooldown"] = 'You must wait %s seconds before testing another vehicle.',
        ["test_drive_time"]     = 'You have %s seconds to test the vehicle.',
        ["test_drive_time_left"]= 'You have %s seconds remaining.',
        ["test_drive_exited"]   = 'Test drive ended — you left the vehicle.',

        -- Financing
        ["pay_full"]                = 'Pay in Full',
        ["finance"]                 = 'Finance',
        ["finance_menu_title"]      = 'My Vehicles',
        ["finance_menu_subtitle"]   = 'Select a vehicle to view its loan details.',
        ["finance_no_loans"]        = 'You do not have any active loans.',
        ["finance_pay_next"]        = 'Pay Next',
        ["finance_pay_off"]         = 'Pay Off',
        ["finance_term"]            = 'Term',
        ["finance_payments"]        = 'payments',
        ["finance_down_payment"]    = 'Down payment',
        ["finance_per_payment"]     = 'Per payment',
        ["finance_remaining"]       = 'Remaining',
        ["finance_next_due"]        = 'Next due',
        ["finance_financed"]        = 'Financed',
        ["finance_interest"]        = 'Interest',
        ["finance_total_cost"]      = 'Total cost',
        ["finance_late"]            = 'Late payments',
        ["finance_paid_off"]        = 'Loan paid off!',
        ["finance_payment_made"]    = 'Payment of $%s applied.',
        ["finance_payment_failed"]  = 'Payment failed - insufficient funds.',
        ["finance_late_fee"]        = 'Late fee of $%s added to your loan.',
        ["finance_repossessed"]     = 'Your %s has been repossessed for missed payments.',
        ["finance_disabled"]        = 'Vehicle financing is disabled on this server.',
        ["finance_unavailable"]     = 'Financing is not available for this account type.',

        -- Management dashboard
        ["mgmt_title"]               = 'Dealership Management',
        ["mgmt_no_access"]           = 'You are not authorised to manage any dealership.',
        ["mgmt_no_dealership"]       = 'Dealership not found.',
        ["mgmt_save_ok"]             = 'Saved.',
        ["mgmt_save_failed"]         = 'Save failed.',
        ["mgmt_tab_dashboard"]       = 'Dashboard',
        ["mgmt_tab_vehicles"]        = 'Vehicles',
        ["mgmt_tab_display"]         = 'Display Vehicles',
        ["mgmt_tab_orders"]          = 'Orders',
        ["mgmt_tab_sales"]           = 'Sales',
        ["mgmt_tab_settings"]        = 'Settings',

        -- Admin panel
        ["admin_title"]             = 'Vehicle Catalog Admin',
        ["admin_no_access"]         = 'You do not have permission to use the admin panel.',
        ["admin_tab_catalog"]       = 'Catalog',
        ["admin_tab_add"]           = 'Add Vehicle',
        ["admin_tab_import"]        = 'Import',
        ["admin_save_ok"]           = 'Vehicle saved.',
        ["admin_delete_ok"]         = 'Vehicle removed.',
        ["admin_import_done"]       = 'Imported %s new vehicles.',
        ["admin_import_none"]       = 'Nothing new to import.',
        ["admin_import_unsupported"]= 'Import is not supported for the active framework.',
    }
}

function _L(key)
    if Locales[Locale] == nil then
        return "Locale not found"
    end

    if Locales[Locale][key] == nil then
        return "Key not found"
    end

    return Locales[Locale][key]
end