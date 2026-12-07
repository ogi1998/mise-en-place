import { after, NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase-admin";
import { getWidgetUser } from "@/lib/widget-auth";
import { createGuest, createBooking } from "@/services/widget/queries";
import { bookingRequestSchema } from "@/schemas/guest/booking";
import { getAvailableSlots } from "@/services/widget/availability";
import { enabledLanguages, pickLanguage } from "@/lib/i18n/languages";
import { notifyNewBooking } from "@/lib/messages/notify";
import { timeToMinutes } from "@/services/widget/utils";
import { bookingTimes, STANDARD_MINUTES } from "@/lib/bookings";

export async function POST(req: NextRequest) {
  const parsed = bookingRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid booking data" }, { status: 400 });
  }
  const {
    restaurant_id,
    service_area_id,
    party_size,
    booking_date,
    slot_time,
    first_name,
    last_name,
    phone,
    notes,
    allergens,
    language: requestedLanguage,
  } = parsed.data;

  // Verify the guest's login. The email used below is the one Supabase verified
  // (OTP code or Google), never an email sent in the request body.
  const user = await getWidgetUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  const email = user.email;

  // Service-role client bypasses RLS, so this route must do its own checks.
  const supabase = createAdminSupabaseClient();

  // The restaurant must be active, and the service area must belong to it and be active
  // (same areas the widget lists in getActiveServiceAreas).
  const { data: area } = await supabase
    .from("service_areas")
    .select("id, is_indoor, restaurants!inner(is_active)")
    .eq("id", service_area_id)
    .eq("restaurant_id", restaurant_id)
    .eq("is_active", true)
    .eq("restaurants.is_active", true)
    .maybeSingle();
  if (!area) {
    return NextResponse.json({ error: "Area not available" }, { status: 400 });
  }

  // Only a time the page offers: not in the past, not outside opening hours, not on a closed day.
  const { slots } = await getAvailableSlots(supabase, {
    restaurantId: restaurant_id,
    serviceAreaId: service_area_id,
    date: booking_date,
    partySize: party_size,
  });
  if (!slots.includes(slot_time)) {
    return NextResponse.json({ error: "Slot not available" }, { status: 409 });
  }

  const times = bookingTimes(booking_date, timeToMinutes(slot_time), STANDARD_MINUTES);
  if (!times) return NextResponse.json({ error: "Slot not available" }, { status: 409 });

  const guest = await createGuest(supabase, {
    first_name,
    last_name,
    email,
    phone,
    allergens,
    auth_user_id: user.id,
  });
  if (!guest)
    return NextResponse.json(
      { error: "Failed to create guest" },
      { status: 500 },
    );

  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("available_languages")
    .eq("id", restaurant_id)
    .single();
  const language = pickLanguage(
    enabledLanguages(restaurant?.available_languages),
    requestedLanguage,
  );

  const { data: booking, isFull } = await createBooking(supabase, {
    restaurant_id,
    service_area_id,
    guest_id: guest.id,
    party_size,
    booking_date,
    ...times,
    notes,
    allergens,
    status: "requested",
    // Until guests are asked (#66), the area they picked is their wish.
    area_wish: area.is_indoor ? "inside" : "terrace",
    source: "online",
    language,
  });

  // Someone else took the last places since the check above.
  if (isFull) return NextResponse.json({ error: "Day is full" }, { status: 409 });
  if (!booking)
    return NextResponse.json(
      { error: "Failed to create booking" },
      { status: 500 },
    );

  after(() => notifyNewBooking(booking.id));

  return NextResponse.json({ success: true, bookingId: booking.id });
}
