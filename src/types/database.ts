export type UserRole = 'manager' | 'superadmin'

export interface Restaurant {
  id: string
  name: string
  slug: string
  timezone: string
  locale: string
  phone: string | null
  email: string | null
  address: string | null
  postal_code: string | null
  city: string | null
  country: string
  logo_url: string | null
  cover_url: string | null
  is_active: boolean
  available_languages: string[] | null
  created_at: string
  updated_at: string
}

export interface Profile {
  id: string
  restaurant_id: string
  role: UserRole
  first_name: string | null
  last_name: string | null
  email: string
  avatar_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type ProfileWithRestaurant = {
  first_name: string
  last_name: string
  restaurant: { name: string } | null
}

export type BookingStatus = 'requested' | 'awaiting_payment' | 'confirmed' | 'seated' | 'no_show' | 'cancelled' | 'declined'
export type BookingSource = 'online' | 'walk_in' | 'phone' | 'email' | 'manual'

export interface Guest {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string | null
  allergens: string[] | null
  auth_user_id: string | null
  created_at: string
  updated_at: string
}
