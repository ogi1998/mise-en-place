export type SlotGenerationParams = {
  date: string
  partySize: number
  restaurantId: string
  serviceAreaId: string
}

export type WidgetRestaurant = {
  id: string
  name: string
  slug: string
  available_languages: string[] | null
  phone: string | null
  email: string | null
  address: string | null
  postal_code: string | null
  city: string | null
}

export type WidgetServiceArea = {
  id: string
  name: string
}

export type GuestPayload = {
  first_name: string
  last_name: string
  email: string
  phone: string
}

export type WidgetEvent = {
  id: string
  name: string
  date: string
  time_start: string
  time_end: string
  capacity: number | null
  pictures: string[]
}