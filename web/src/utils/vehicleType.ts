/**
 * Vehicle category -> domain helpers. Lets every component speak the right
 * noun (vehicle / car / boat / aircraft / bike) and pick the right verb for
 * the test-drive button.
 */
import { t } from '@/locale';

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
  return t(`noun.${domain}`);
}

// Plural for headers ("3 BOATS AVAILABLE")
export function pluralFor(domain: VehicleDomain): string {
  return t(`noun_plural.${domain}`);
}

// Pick the right test-drive verb. Falls through to the generic "Test Drive"
// locale string when the category-specific one isn't translated.
export function testDriveLabel(domain: VehicleDomain): string {
  switch (domain) {
    case 'air':  return t('buttons.test_drive_air');
    case 'boat': return t('buttons.test_drive_water');
    case 'bike': return t('buttons.test_drive_bike');
    default:     return t('buttons.test_drive');
  }
}
