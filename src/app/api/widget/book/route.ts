import { NextRequest, NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase-admin";
import { getWidgetUser } from "@/lib/widget-auth";
import {
  createGuest,
  createBooking,
  getBookingRules,
  getTablesForArea,
  getExistingBookings,
} from "@/services/widget/queries";
import { bookingRequestSchema } from "@/schemas/guest/booking";
import { getAvailableSlots } from "@/services/widget/availability";
import { enabledLanguages, pickLanguage } from "@/lib/i18n/languages";
import { sendBookingReceived } from "@/lib/resend";
import {
  getBookingWindows,
  isTableFree,
  timeToMinutes,
} from "@/services/widget/utils";
import { instantAtMinutes } from "@/lib/dates";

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
    .select("id, restaurants!inner(is_active)")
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

  const rules = await getBookingRules(supabase, service_area_id);
  if (!rules)
    return NextResponse.json({ error: "Rules not found" }, { status: 400 });

  const startMin = timeToMinutes(slot_time);
  const startISO = instantAtMinutes(booking_date, startMin).toISOString();
  const endISO = instantAtMinutes(
    booking_date,
    startMin + rules.booking_duration,
  ).toISOString();

  const tables = await getTablesForArea(supabase, service_area_id, party_size);
  if (tables.length === 0) {
    return NextResponse.json(
      { error: "No tables available for this party size" },
      { status: 409 },
    );
  }

  const existingBookings = await getExistingBookings(
    supabase,
    service_area_id,
    booking_date,
  );
  const bookingsByTable: Record<
    string,
    { startMin: number; endMin: number }[]
  > = {};
  for (const booking of existingBookings) {
    const windows = getBookingWindows([booking], rules.buffer_time);
    for (const bt of booking.booking_tables) {
      if (!bookingsByTable[bt.table_id]) bookingsByTable[bt.table_id] = [];
      bookingsByTable[bt.table_id].push(...windows);
    }
  }

  const slotEndMin = startMin + rules.booking_duration;
  const freeTable = tables.find((t) =>
    isTableFree(t.id, startMin, slotEndMin, bookingsByTable),
  );
  if (!freeTable) {
    return NextResponse.json(
      { error: "Slot no longer available" },
      { status: 409 },
    );
  }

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
    .select("name, available_languages")
    .eq("id", restaurant_id)
    .single();
  const language = pickLanguage(
    enabledLanguages(restaurant?.available_languages),
    requestedLanguage,
  );

  const booking = await createBooking(supabase, {
    restaurant_id,
    service_area_id,
    guest_id: guest.id,
    party_size,
    booking_date,
    start_time: startISO,
    end_time: endISO,
    notes,
    allergens,
    status: "pending",
    source: "online",
    language,
  });

  if (!booking)
    return NextResponse.json(
      { error: "Failed to create booking" },
      { status: 500 },
    );

  await supabase.from("booking_tables").insert({
    booking_id: booking.id,
    table_id: freeTable.id,
    restaurant_id,
  });

  // Fire and forget: the booking is saved, an email error must not fail it.
  sendBookingReceived({
    language,
    to: email,
    firstName: first_name,
    restaurantName: restaurant?.name ?? "",
    date: booking_date,
    slot: slot_time,
    partySize: party_size,
    bookingNumber: booking.booking_number,
  }).catch(err => console.error('[sendBookingReceived]', err));

  return NextResponse.json({ success: true, bookingId: booking.id });
}
