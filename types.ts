
export type UserRole = 'Owner' | 'Agent';

export interface User {
  user_id: string;
  full_name: string;
  role: UserRole;
}

export interface Category {
  category_id: string;
  name: string; // The UI expects 'name'
}

export interface Location {
  location_id: string; // The UI expects 'location_id'
  name: string; // The UI expects 'name'
  country: string;
}

export interface InventoryItem {
  item_id: string;
  name: string;
  category_id: string;
  location_id: string;
  quantity: number;
  expiry_date?: string;
  notes?: string;
  updated_by: string; // user_id
  updated_at: string;
  created_at: string;

  // These are often populated by joins in Supabase, 
  // we'll emulate them for the UI in the store
  categories?: { name: string };
  locations?: { name: string };
  users?: { full_name: string };
}

export interface TransferLog {
  transfer_id: string;
  item_id: string;
  item_name: string;
  from_location_id: string;
  to_location_id: string;
  quantity_moved: number;
  performed_by: string; // full_name of user
  transferred_at: string;
}

export interface AppState {
  currentUser: User | null;
  users: User[];
  items: InventoryItem[];
  transferLogs: TransferLog[];
  locations: Location[];
  categories: Category[];
  error: string | null;
}
