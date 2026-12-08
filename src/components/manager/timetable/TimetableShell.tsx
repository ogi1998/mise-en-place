"use client";

import { useState, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import type {
  TimetableArea,
  TimetableTable,
  TimetableBooking,
} from "@/services/manager/timetable/types";
import {
  getTimetableBookings,
  getTimetableTables,
} from "@/services/manager/timetable/queries";
import { getEventsForDate } from "@/services/manager/events/queries";
import type { Event } from "@/services/manager/events/types";

import { getDayHours } from "@/services/opening-hours";
import type { DayHours } from "@/lib/opening-hours";
import { bookingRows, gridHours, ZOOM_LEVELS, DEFAULT_ZOOM_INDEX } from "@/services/manager/timetable/utils";
import { useDisplay } from '@/components/manager/layout/Preferences'
import TimetableHeader from "@/components/manager/timetable/TimetableHeader";
import AreaTabs from "@/components/manager/ui/AreaTabs";
import EventGuests from "@/components/manager/timetable/EventGuests";
import TimetableGrid from "@/components/manager/timetable/TimetableGrid";
import BookingModal from "@/components/manager/ui/BookingModal";
import BookingContextMenu, { type MenuAction } from "@/components/manager/timetable/BookingContextMenu";
import { useToast } from "@/components/ui/Toast";
import { useBookingChanges } from "@/hooks/manager/bookings/useBookingChanges";
import { guestsOf } from "@/lib/bookings";
import { formatTime } from "@/lib/dates";
import { eventGuests, getEventGuests, getGuestLimit, type DayLimit, type EventOfDay } from "@/services/bookings/guest-limit";
import { useSaveLimits } from "@/hooks/manager/settings/useSaveLimits";
import type { BookingChange } from "@/services/manager/bookings/types";
import NewBookingModal from "@/components/manager/timetable/NewBookingModal";

export type AreaData = {
  area: TimetableArea;
  tables: TimetableTable[];
};

type TimetableShellProps = {
  restaurantId: string;
  initialDate: string;
  initialAreas: TimetableArea[];
  initialAreaData: AreaData[];
  initialBookings: TimetableBooking[];
  initialEvents: Event[];
  /** null = couldn't be loaded */
  initialLimit: DayLimit | null;
  /** null = couldn't be loaded */
  initialHours: DayHours | null;
  /** Restaurant events with their guests; null = couldn't be loaded */
  initialEventGuests: EventOfDay[] | null;
  openId: string | null;
};

export default function TimetableShell({
  restaurantId,
  initialDate,
  initialAreas,
  initialAreaData,
  initialBookings,
  initialEvents,
  initialLimit,
  initialHours,
  initialEventGuests,
  openId,
}: TimetableShellProps) {
  const display = useDisplay()
  const toast = useToast()
  const [date, setDate] = useState(initialDate);
  const [zoomIndex, setZoomIndex] = useState(DEFAULT_ZOOM_INDEX);
  const [activeAreaIds, setActiveAreaIds] = useState<string[]>(
    initialAreas.map((a) => a.id),
  );
  const [areaData, setAreaData] = useState<AreaData[]>(initialAreaData);
  const [bookings, setBookings] = useState(initialBookings);
  const [dayEvents, setDayEvents] = useState<Event[]>(initialEvents);
  const [limit, setLimit] = useState(initialLimit);
  const [hours, setHours] = useState(initialHours);
  const [eventsOfDay, setEventsOfDay] = useState(initialEventGuests);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(openId);
  const selectedBooking = bookings.find((b) => b.id === selectedId);
  const [contextMenu, setContextMenu] = useState<{
    booking: TimetableBooking;
    x: number;
    y: number;
  } | null>(null);
  const [newBooking, setNewBooking] = useState<{
    table: TimetableTable;
    startTime: string;
  } | null>(null);

  const fetchData = useCallback(
    async (newDate: string, areaIds: string[]) => {
      setIsLoading(true);
      try {
        const [newBookings, newEvents, newLimit, newHours, newEventGuests, ...areaTables] = await Promise.all([
          getTimetableBookings(supabase, restaurantId, newDate),
          getEventsForDate(supabase, restaurantId, newDate),
          getGuestLimit(supabase, restaurantId, newDate),
          getDayHours(supabase, restaurantId, newDate),
          getEventGuests(supabase, restaurantId, newDate),
          ...areaIds.map((areaId) => getTimetableTables(supabase, restaurantId, areaId)),
        ]);

        setBookings(newBookings as TimetableBooking[]);
        setDayEvents(newEvents as Event[]);
        setLimit(newLimit);
        setHours(newHours);
        setEventsOfDay(newEventGuests);
        setAreaData(
          areaIds.map((areaId, i) => ({ area: initialAreas.find((a) => a.id === areaId)!, tables: areaTables[i] })),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [restaurantId, initialAreas],
  );

  const handleDateChange = useCallback(
    (newDate: string) => {
      setDate(newDate);
      fetchData(newDate, activeAreaIds);
    },
    [activeAreaIds, fetchData],
  );

  const handleAreaChange = useCallback(
    (newAreaIds: string[]) => {
      setActiveAreaIds(newAreaIds);
      fetchData(date, newAreaIds);
    },
    [date, fetchData],
  );

  const handleBookingChange = useCallback((change: BookingChange) => {
    setBookings((prev) => prev.map((b) => (b.id === change.id ? { ...b, ...change } : b)));
  }, []);
  const changes = useBookingChanges(handleBookingChange);

  const { saveDay } = useSaveLimits(restaurantId);
  function handleLimitChange({ date: day, own: previous }: DayLimit, own: number | null) {
    saveDay(day, previous, own, (shown) => setLimit((current) => (current?.date === day ? { ...current, own: shown } : current)));
  }

  async function handleContextMenuAction(action: MenuAction, booking: TimetableBooking) {
    setContextMenu(null);
    if (action === 'edit') return setSelectedId(booking.id);
    if (action === 'clear_table') {
      const error = await changes.save(booking.id, { table_note: null });
      return toast({ message: error ?? 'Table removed.' });
    }
    if (action !== 'duplicate') return changes.act(booking, action);

    const copy = await changes.add({
      date,
      start: formatTime(booking.start_time),
      minutes: (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000,
      party_size: booking.party_size,
      table_note: booking.table_note,
      area_wish: booking.area_wish,
      guest_id: booking.guest_id,
      notes: booking.notes,
    });
    if (!copy) return;
    toast({ message: copy.error ?? `Copied as ${copy.booking_number}.` });
    if (copy.error === undefined) fetchData(date, activeAreaIds);
  }

  const visibleAreaData = areaData.filter((ad) =>
    activeAreaIds.includes(ad.area.id),
  );
  const schedule = useMemo(() => gridHours(hours?.services ?? [], bookings), [hours, bookings]);
  const rows = bookingRows(bookings, visibleAreaData, initialAreas);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TimetableHeader
        date={date}
        onDateChange={handleDateChange}
        guests={guestsOf(bookings) + eventGuests(eventsOfDay ?? [])}
        limit={limit}
        onLimitChange={handleLimitChange}
        hours={hours}
        eventNames={dayEvents.map((e) => {
          return `${e.name}${e.time_start && e.time_end ? ` · ${display.time(e.time_start)}–${display.time(e.time_end)}` : ''}`
        })}
      />
      <AreaTabs
        areas={initialAreas}
        activeAreaIds={activeAreaIds}
        onAreaChange={handleAreaChange}
      />
      <div className="relative flex-1 overflow-y-auto overflow-x-hidden">
        {isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#faf9f6]/60">
            <p className="text-[13px] text-black/40">Loading...</p>
          </div>
        )}
        <EventGuests events={eventsOfDay} />
        {visibleAreaData.map(({ area, tables }) => {
          const { labelInterval } = ZOOM_LEVELS[zoomIndex];
          const zoomLabel = labelInterval < 60 ? `${labelInterval} min` : `${labelInterval / 60} hr`;
          return (
          <div key={area.id}>
            {visibleAreaData.length > 1 && (
              <div className="flex items-center px-4 py-2 bg-[#f0ede6] border-b border-black/6">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-black/40">
                  {area.name}
                </span>
                <span className="ml-auto text-[10px] tabular-nums text-black/30">
                  {zoomLabel}
                </span>
              </div>
            )}
            <TimetableGrid
              tables={tables}
              rows={rows}
              schedule={schedule}
              date={date}
              areaId={area.id}
              zoomIndex={zoomIndex}
              onZoomChange={(updater) => setZoomIndex(updater)}
              onBookingClick={(booking) => setSelectedId(booking.id)}
              onBookingContextMenu={(booking, x, y) =>
                setContextMenu({ booking, x, y })
              }
              onNewBooking={(table, startTime) =>
                setNewBooking({ table, startTime })
              }
            />
          </div>
        );
        })}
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

      {contextMenu && (
        <BookingContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          booking={contextMenu.booking}
          onAction={(action) => handleContextMenuAction(action, contextMenu.booking)}
          onClose={() => setContextMenu(null)}
        />
      )}

      {newBooking && (
        <NewBookingModal
          table={newBooking.table}
          restaurantId={restaurantId}
          date={date}
          startTime={newBooking.startTime}
          onClose={() => setNewBooking(null)}
          add={changes.add}
          onCreated={() => fetchData(date, activeAreaIds)}
        />
      )}
    </div>
  );
}
