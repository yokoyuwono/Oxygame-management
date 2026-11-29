export type Role = 'Admin' | 'Staff';
export type UnitStatus = 'Kosong' | 'Sedang Bermain' | 'Maintenance';
export type ConsoleType = 'PS3' | 'PS4';

export interface UserProfile {
  id: string;
  name: string;
  email: string; // Used as username
  role: Role;
  isActive: boolean;
  createdAt: number;
}

export interface Unit {
  id: string;
  name: string;
  type: ConsoleType;
  status: UnitStatus;
  createdAt: number;
}

export interface Settings {
  id: string;
  ps3Rate: number; // legacy
  ps4Rate: number; // legacy
  ps3RateDay?: number;
  ps3RateNight?: number;
  ps4RateDay?: number;
  ps4RateNight?: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  costPrice?: number;
  isActive: boolean;
  createdAt: number;
}

export interface SessionItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}

export type SessionStatus = 'Active' | 'Completed' | 'Cancelled';

export interface RentalSession {
  id: string;
  unitId: string;
  unitName: string;
  unitType: ConsoleType;
  startTime: number;
  endTime?: number;
  durationMins?: number;
  rentalCost?: number;
  items: SessionItem[];
  staffId: string;
  staffName: string;
  checkoutStaffId?: string;
  checkoutStaffName?: string;
  status: SessionStatus;
  cancelReason?: string;
  totalCost?: number;
  paymentMethod?: 'QRIS' | 'Tunai' | 'Split';
  splitTunai?: number;
  splitQris?: number;
}

export interface Expense {
  id: string;
  date: number;
  category: string;
  amount: number;
  description: string;
  staffId: string;
  staffName: string;
}

export interface AppLog {
  id: string;
  staffId: string;
  staffName: string;
  action: string;
  timestamp: number;
  details: string;
}
