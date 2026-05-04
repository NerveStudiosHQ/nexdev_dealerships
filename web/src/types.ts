// nex_dealerships - shared types between the React UI and the Lua backend.

export interface Vehicle {
  name: string;
  brand: string;
  model: string;
  price: number;
  category: string;
  hash?: number;
}

export interface VehicleStats {
  speed: number;
  acceleration: number;
  handling: number;
  braking: number;
  traction: number;
}

export interface Locales {
  main_title?: string;
  main_subtitle?: string;
  search?: string;
  car_name?: string;
  total_price?: string;
  pay_card?: string;
  pay_cash?: string;
  test_drive?: string;
  test_drive_air?: string;
  test_drive_water?: string;
  test_drive_bike?: string;
  specification?: string;
  specification_desc?: string;
  colors?: string;
  colors_desc?: string;
  speed?: string;
  acceleration?: string;
  handling?: string;
  braking?: string;
  traction?: string;
  [key: string]: string | undefined;
}

export type PaymentType = 'cash' | 'bank';
