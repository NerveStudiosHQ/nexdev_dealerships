/**
 * Vehicle category -> domain helpers. Lets every component speak the right
 * noun (vehicle / car / boat / aircraft / bike) and pick the right verb for
 * the test-drive button.
 */
import type { Locales } from '@/types';

export type VehicleDomain = 'car' | 'bike' | 'boat' | 'air' | 'generic';

export function domainFor(category?: string | null): VehicleDomain {
  switch (category) {
    case 'boats':
      return 'boat';
    case 'helicopters':
    case 'planes':
      return 'air';
    case 'motorcycles':
    case 'cycles':
      return 'bike';
    case 'compacts':
    case 'sedans':
    case 'suvs':
    case 'coupes':
    case 'muscle':
    case 'sportsclassics':
    case 'sports':
    case 'super':
    case 'offroad':
    case 'industrial':
    case 'utility':
    case 'vans':
    case 'service':
    case 'emergency':
    case 'military':
    case 'commercial':
    case 'openwheel':
      return 'car';
    default:
      return 'generic';
  }
}

// Singular noun used in headlines / placeholder text
export function nounFor(domain: VehicleDomain): string {
  return ({
    car:     'Vehicle',
    bike:    'Bike',
    boat:    'Boat',
    air:     'Aircraft',
    generic: 'Vehicle',
  } as const)[domain];
}

// Plural for headers ("3 BOATS AVAILABLE")
export function pluralFor(domain: VehicleDomain): string {
  return ({
    car:     'Vehicles',
    bike:    'Bikes',
    boat:    'Boats',
    air:     'Aircraft',
    generic: 'Vehicles',
  } as const)[domain];
}

// Pick the right test-drive verb. Falls through to the generic "Test Drive"
// locale string when the category-specific one isn't translated.
export function testDriveLabel(domain: VehicleDomain, locales: Locales): string {
  const generic = locales.test_drive || 'Test Drive';
  switch (domain) {
    case 'air':  return locales.test_drive_air   || 'Test Flight';
    case 'boat': return locales.test_drive_water || 'Take it Out';
    case 'bike': return locales.test_drive_bike  || 'Test Ride';
    default:     return generic;
  }
}
