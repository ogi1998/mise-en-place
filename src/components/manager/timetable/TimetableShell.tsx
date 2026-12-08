"use client";

import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type {
  TimetableArea,
  TimetableTable,
  TimetableBooking,
  DaySchedule,
} from "@/services/manager/timetable/types";
import {
  getTimetableBookings,
  getTimetableTables,
  getDaySchedule,
} from "@/services/manager/timetable/queries";
import { getEventsForDate } from "@/services/manager/events/queries";
import type { Event } from "@/services/manager/events/types";

import { FALLBACK_SCHEDULE } from "@/services/manager/timetable/types";
import { bookingRows, ZOOM_LEVELS, DEFAULT_ZOOM_INDEX } from "@/services/manager/timetable/utils";
import { useDisplay } from '@/components/manager/layout/Preferences'
import TimetableHeader from "@/components/manager/timetable/TimetableHeader";
import AreaTabs from "@/components/manager/ui/AreaTabs";
import TimetableGrid from "@/components/manager/timetable/TimetableGrid";
import BookingModal from "@/components/manager/ui/BookingModal";
import BookingContextMenu, { type MenuAction } from "@/components/manager/timetable/BookingContextMenu";
import { useToast } from "@/components/ui/Toast";
import { useBookingChanges } from "@/hooks/manager/bookings/useBookingChanges";
import { guestsOf } from "@/lib/bookings";
import { formatTime } from "@/lib/dates";
import { getGuestLimit, type DayLimit } from "@/services/bookings/guest-limit";
import { useSaveLimits } from "@/hooks/manager/settings/useSaveLimits";
import type { BookingChange } from "@/services/manager/bookings/types";
import NewBookingModal from "@/components/manager/timetable/NewBookingModal";

export type AreaData = {
  area: TimetableArea;
  tables: TimetableTable[];
  schedule: DaySchedule;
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
    areaId: string;
    startTime: string;
  } | null>(null);

  const fetchData = useCallback(
    async (newDate: string, areaIds: string[]) => {
      setIsLoading(true);
      try {
        const [newBookings, newEvents, newLimit, ...areaResults] = await Promise.all([
          getTimetableBookings(supabase, restaurantId, newDate),
          getEventsForDate(supabase, restaurantId, newDate),
          getGuestLimit(supabase, restaurantId, newDate),
          ...areaIds.map((areaId) =>
            Promise.all([
              getTimetableTables(supabase, restaurantId, areaId),
              getDaySchedule(supabase, restaurantId, areaId, newDate),
            ]),
          ),
        ]);

        setBookings(newBookings as TimetableBooking[]);
        setDayEvents(newEvents as Event[]);
        setLimit(newLimit);
        setAreaData(
          areaIds.map((areaId, i) => {
            const [tables, schedule] = areaResults[i] as [
              TimetableTable[],
              DaySchedule,
            ];
            return {
              area: initialAreas.find((a) => a.id === areaId)!,
              tables,
              schedule: schedule ?? FALLBACK_SCHEDULE,
            };
          }),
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
    if (action !== 'duplicate') return changes.act(booking.id, action);

    const copy = await changes.add({
      date,
      start: formatTime(booking.start_time),
      minutes: (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000,
      party_size: booking.party_size,
      table_note: booking.table_note,
      area_wish: booking.area_wish,
      area_id: booking.service_area_id,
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
  const rows = bookingRows(bookings, visibleAreaData, initialAreas.map((a) => a.id));

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <TimetableHeader
        date={date}
        onDateChange={handleDateChange}
        guests={guestsOf(bookings)}
        limit={limit}
        onLimitChange={handleLimitChange}
        specialDayLabel={areaData[0]?.schedule.special_day_label}
        isClosed={areaData[0]?.schedule.is_closed}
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
        {visibleAreaData.map(({ area, tables, schedule }) => {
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
              onNewBooking={(table, areaId, startTime) =>
                setNewBooking({ table, areaId, startTime })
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
          areaId={newBooking.areaId}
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
