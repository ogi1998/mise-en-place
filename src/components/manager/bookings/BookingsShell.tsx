"use client";

import { useState } from "react";
import { useBookings } from "@/hooks/manager/bookings/useBookings";
import TimetableHeader from "@/components/manager/timetable/TimetableHeader";
import BookingRow from "./BookingRow";
import BookingsViews from "./BookingsViews";
import BookingModal from "@/components/manager/ui/BookingModal";
import { useBookingChanges } from "@/hooks/manager/bookings/useBookingChanges";
import { holdsPlace } from "@/lib/bookings";
import type { BookingListItem } from "@/services/manager/bookings/types";

type Props = {
  restaurantId: string;
  initialDate: string;
  initialBookings: BookingListItem[];
  openId: string | null;
};

export default function BookingsShell({
  restaurantId,
  initialDate,
  initialBookings,
  openId,
}: Props) {
  const { date, bookings, loading, handleDateChange, handleBookingChange } =
    useBookings(restaurantId, initialDate, initialBookings);
  const changes = useBookingChanges(handleBookingChange);
  const [selectedId, setSelectedId] = useState(openId);
  const selectedBooking = bookings.find((b) => b.id === selectedId);

  const activeBookings = bookings.filter((b) => holdsPlace(b.status));
  const otherBookings = bookings.filter((b) => !holdsPlace(b.status));

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <BookingsViews view="days" />
      <TimetableHeader date={date} onDateChange={handleDateChange} />

      <div className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-black/40">Loading...</p>
          </div>
        )}

        {!loading && bookings.length === 0 && (
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-[#a09880]">No bookings for this date.</p>
          </div>
        )}

        {!loading && bookings.length > 0 && (
          <div className="p-6 space-y-6 max-w-4xl">
            {/* Active bookings */}
            {activeBookings.length > 0 && (
              <div>
                <div className="overflow-hidden rounded-xl border border-[#e8e4dc] bg-white">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-[#e8e4dc] bg-[#faf9f6]">
                        <th className="px-4 py-3 text-left text-xs font-medium text-[#a09880]">
                          #
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-[#a09880]">
                          Guest
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-[#a09880]">
                          Time
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-[#a09880]">
                          Guests
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-[#a09880]">
                          Area
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-[#a09880]">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeBookings.map((booking) => (
                        <BookingRow
                          key={booking.id}
                          booking={booking}
                          onClick={() => setSelectedId(booking.id)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Without a place */}
            {otherBookings.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-[#a09880] mb-3">
                  Cancelled, declined & no-shows
                </p>
                <div className="overflow-hidden rounded-xl border border-[#e8e4dc] bg-white opacity-60">
                  <table className="w-full">
                    <tbody>
                      {otherBookings.map((booking) => (
                        <BookingRow
                          key={booking.id}
                          booking={booking}
                          onClick={() => setSelectedId(booking.id)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {changes.dialog}
      {selectedBooking && (
        <BookingModal
          key={selectedBooking.id}
          booking={selectedBooking}
          onClose={() => setSelectedId(null)}
          changes={changes}
          restaurantId={restaurantId}
        />
      )}
    </div>
  );
}
