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