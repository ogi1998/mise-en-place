"use client";

import { useState } from "react";
import { X, Phone, Mail, AlertTriangle, Users } from "lucide-react";
import CapacityWarning from "@/components/manager/floor-plan/CapacityWarning";
import { useDisplay } from "@/components/manager/layout/Preferences";
import { actionLabel, type BookingChanges } from "@/hooks/manager/bookings/useBookingChanges";
import AreaWishSelect from "@/components/manager/ui/AreaWishSelect";
import { bookingActions, TABLE_NOTE_MAX, type AreaWish, type BookingAction } from "@/lib/bookings";
import { isFieldEnabled } from "@/lib/modules";
import { bookingGuestName } from "@/services/manager/bookings/guest-name";
import { packageMoney, packageName } from "@/services/manager/bookings/package";
import type { StaffBooking } from "@/services/manager/bookings/types";
import { STATUS_COLORS, STATUS_LABELS } from "@/services/manager/bookings/utils";
import type { FloorPlanTable } from "@/services/manager/floor-plan/types";
import { hasCapacityMismatch } from "@/services/manager/floor-plan/utils";

type BookingModalProps = {
  onClose: () => void;
  restaurantId: string;
  booking?: StaffBooking;
  /** The screen's, so Undo and its question still work when this window is closed. */
  changes: BookingChanges;
  table?: FloorPlanTable;
  unassignedBookings?: StaffBooking[];
  onAssigned?: () => void;
};

const LABEL = "mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-black/35";
const CONTROL = "w-full rounded-xl border border-black/8 bg-black/2 px-3 py-2.5 text-[13px] text-[#1a1a18] placeholder-black/25 outline-none focus:border-black/20 focus:bg-white";

export default function BookingModal({
  onClose,
  restaurantId,
  booking,
  changes: { act, save },
  table,
  unassignedBookings,
  onAssigned,
}: BookingModalProps) {
  const display = useDisplay()
  const isFloorPlanMode = !!table;
  const isOccupied = !!booking;

  const hasSpend = isFieldEnabled({ id: restaurantId }, "loyalty_and_spend");

  const [tableNote, setTableNote] = useState(booking?.table_note ?? "");
  const [areaWish, setAreaWish] = useState<AreaWish | null>(booking?.area_wish ?? null);
  const [notes, setNotes] = useState(booking?.notes ?? "");
  const [internalNotes, setInternalNotes] = useState(
    booking?.internal_notes ?? "",
  );
  const [isDelayed, setIsDelayed] = useState(booking?.is_delayed ?? false);
  const [spendAmount, setSpendAmount] = useState(
    booking?.spend_amount != null ? String(booking.spend_amount) : ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asksToDecline, setAsksToDecline] = useState(false);
  const [activeTab, setActiveTab] = useState<"details" | "notes">("details");
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);

  const guestName = booking ? bookingGuestName(booking) : "Walk-in";

  const bookingNumber = booking?.booking_number ?? "";

  const selectedUnassigned = unassignedBookings?.find(
    (b) => b.id === selectedBookingId,
  );
  const showCapacityWarning =
    selectedUnassigned &&
    table &&
    hasCapacityMismatch(selectedUnassigned, table);

  async function handleSave() {
    if (!booking) return;
    setIsSaving(true);
    const problem = await save(booking.id, {
      notes: notes || null,
      internal_notes: internalNotes || null,
      is_delayed: isDelayed,
      table_note: tableNote || null,
      area_wish: areaWish,
      ...(hasSpend && { spend_amount: spendAmount !== "" ? parseFloat(spendAmount) : null }),
    });
    setIsSaving(false);
    setError(problem);
    if (!problem) onClose();
  }

  /** Saved at once; notes being written stay as they are. Declining is final, so it asks first. */
  async function handleAction(action: BookingAction) {
    if (!booking) return;
    if (action === "decline" && !asksToDecline) return setAsksToDecline(true);
    setAsksToDecline(false);
    setIsSaving(true);
    await act(booking, action);
    setIsSaving(false);
  }

  async function handleAssign() {
    if (!selectedBookingId || !table) return;
    setIsAssigning(true);
    const problem = await save(selectedBookingId, { table_note: table.name.slice(0, TABLE_NOTE_MAX) });
    setIsAssigning(false);
    setError(problem);
    if (!problem) onAssigned?.();
  }

  function renderHeader() {
    if (isFloorPlanMode && table) {
      return (
        <div>
          <p className="font-serif text-[17px] text-[#1a1a18]">
            {table.name}
            {table.nickname && (
              <span className="ml-1.5 text-[13px] text-black/40">
                {table.nickname}
              </span>
            )}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-black/40">
            <Users className="h-3 w-3" />
            <span>Up to {table.max_seats} seats</span>
          </div>
        </div>
      );
    }
    return (
      <div>
        <div className="flex items-center gap-2">
          <p className="font-serif text-[17px] text-[#1a1a18]">{guestName}</p>
          <span className="font-mono text-[11px] text-black/30">
            {bookingNumber}
          </span>
        </div>
        {booking && (
          <p className="mt-0.5 text-[12px] text-black/40">
            {display.time(booking.start_time)} – {display.time(booking.end_time)} ·{" "}
            {booking.party_size} guests
          </p>
        )}
      </div>
    );
  }

  function renderAssignMode() {
    const bookings = unassignedBookings ?? [];
    return (
      <>
        <div className="px-5 py-4">
          {bookings.length === 0 ? (
            <p className="text-[13px] text-black/40">
              No unassigned bookings for today.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-black/35">
                Assign a booking
              </p>
              <div className="space-y-1.5">
                {bookings.map((b) => {
                  const name = bookingGuestName(b);
                  const time = display.time(b.start_time);
                  return (
                    <button
                      key={b.id}
                      onClick={() => setSelectedBookingId(b.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all ${
                        selectedBookingId === b.id
                          ? "border-[#1a1a18] bg-[#1a1a18]/4"
                          : "border-black/8 hover:border-black/15"
                      }`}
                    >
                      <p className="text-[13px] font-medium text-[#1a1a18]">
                        {name}
                      </p>
                      <p className="text-[11px] text-black/40">
                        {time} · {b.party_size} guests · {b.booking_number}
                      </p>
                    </button>
                  );
                })}
              </div>
              {showCapacityWarning && selectedUnassigned && (
                <CapacityWarning
                  partySize={selectedUnassigned.party_size}
                  maxSeats={table!.max_seats}
                />
              )}
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-black/6 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-[12px] text-black/40 transition-colors hover:bg-black/5 hover:text-black/70"
          >
            Cancel
          </button>
          {bookings.length > 0 && (
            <button
              onClick={handleAssign}
              disabled={!selectedBookingId || isAssigning}
              className="rounded-lg bg-[#1a1a18] px-4 py-2 text-[12px] font-medium text-[#faf9f6] transition-opacity hover:opacity-80 disabled:opacity-40"
            >
              {isAssigning ? "Assigning..." : "Assign to table"}
            </button>
          )}
        </div>
      </>
    );
  }

  function renderBookingContent() {
    return (
      <>
        <div className="flex border-b border-black/6 px-5">
          {(["details", "notes"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative py-2.5 pr-4 text-[12px] font-medium capitalize transition-colors ${
                activeTab === tab
                  ? "text-[#1a1a18]"
                  : "text-black/35 hover:text-black/60"
              }`}
            >
              {tab}
              {activeTab === tab && (
                <span className="absolute bottom-0 left-0 right-4 h-0.5 rounded-full bg-[#1a1a18]" />
              )}
            </button>
          ))}
        </div>

        <div className="px-5 py-4">
          {activeTab === "details" && (
            <div className="space-y-4">
              {isFloorPlanMode && booking && (
                <div>
                  <p className="text-[13px] font-medium text-[#1a1a18]">
                    {guestName}
                  </p>
                  <p className="text-[12px] text-black/40">
                    {booking.party_size} guests · {bookingNumber}
                  </p>
                </div>
              )}

              {booking && (
                <div>
                  <p className={LABEL}>Status</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`mr-1 rounded-full border px-3 py-1 text-[11px] font-medium ${STATUS_COLORS[booking.status]}`}>
                      {STATUS_LABELS[booking.status]}
                    </span>
                    {bookingActions(booking).map((action) => (
                      <button
                        key={action}
                        type="button"
                        onClick={() => handleAction(action)}
                        disabled={isSaving}
                        className={`rounded-full border border-black/10 px-3 py-1 text-[11px] font-medium transition-colors hover:bg-black/5 disabled:opacity-40 ${
                          action === "decline" || action === "cancel" ? "text-red-600" : "text-[#1a1a18]"
                        }`}
                      >
                        {action === "decline" && asksToDecline ? "Yes, decline" : actionLabel(action, booking)}
                      </button>
                    ))}
                  </div>
                  {booking.over_limit && <p className="mt-1.5 text-[11px] font-medium text-amber-700">Added over the guest limit</p>}
                  {asksToDecline && <p role="status" className="mt-1.5 text-[11px] text-black/50">Declining can’t be undone.</p>}
                </div>
              )}

              {booking && packageName(booking) && (
                <div>
                  <p className={LABEL}>Package</p>
                  <div className="rounded-xl border border-black/6 px-3 py-2.5 text-[12px]">
                    <p className="font-medium break-words text-[#1a1a18]">{packageName(booking)}</p>
                    <p className="mt-0.5 text-black/50">{packageMoney(booking, (value) => display.date(value))}</p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label>
                  <span className={LABEL}>Table</span>
                  <input
                    value={tableNote}
                    onChange={(e) => setTableNote(e.target.value)}
                    maxLength={TABLE_NOTE_MAX}
                    placeholder="e.g. T4"
                    className={CONTROL}
                  />
                </label>
                <label>
                  <span className={LABEL}>Area wish</span>
                  <AreaWishSelect restaurantId={restaurantId} value={areaWish} onChange={setAreaWish} className={CONTROL} />
                </label>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-black/6 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${isDelayed ? "text-red-500" : "text-black/25"}`}
                  />
                  <p className="text-[12px] text-black/60">Mark as delayed</p>
                </div>
                <button
                  onClick={() => setIsDelayed(!isDelayed)}
                  className={`relative h-5 w-9 rounded-full transition-colors ${
                    isDelayed ? "bg-red-500" : "bg-black/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                      isDelayed ? "translate-x-0" : "-translate-x-4"
                    }`}
                  />
                </button>
              </div>

              {hasSpend && (
                <label className="block">
                  <span className={LABEL}>Spend</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={spendAmount}
                    onChange={(e) => setSpendAmount(e.target.value)}
                    className={CONTROL}
                  />
                </label>
              )}

              {booking?.guests && (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-black/35">
                    Guest
                  </p>
                  <div className="space-y-1.5 rounded-xl border border-black/6 px-3 py-2.5">
                    {booking.guests.phone && (
                      <a
                        href={`tel:${booking.guests.phone}`}
                        className="flex items-center gap-2 text-[12px] text-black/60 hover:text-black/90"
                      >
                        <Phone className="h-3 w-3 shrink-0 text-black/30" />
                        {booking.guests.phone}
                      </a>
                    )}
                    {booking.guests.email && (
                      <a
                        href={`mailto:${booking.guests.email}`}
                        className="flex items-center gap-2 text-[12px] text-black/60 hover:text-black/90"
                      >
                        <Mail className="h-3 w-3 shrink-0 text-black/30" />
                        {booking.guests.email}
                      </a>
                    )}
                  </div>
                </div>
              )}

              {booking && (booking.allergens?.length ?? 0) > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-black/35">
                      Allergens
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(booking.allergens ?? []).map(
                        (allergen: string) => (
                          <span
                            key={allergen}
                            className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] text-amber-700"
                          >
                            {allergen}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {/* Typed by staff since #76; the details panel of #77 replaces this window. */}
              {booking && (booking.allergy_note || booking.occasion) && (
                <dl className="space-y-1.5 text-[13px]">
                  {booking.allergy_note && <div><dt className="text-[11px] font-medium uppercase tracking-wider text-black/35">Allergies</dt><dd className="text-amber-700">{booking.allergy_note}</dd></div>}
                  {booking.occasion && <div><dt className="text-[11px] font-medium uppercase tracking-wider text-black/35">Occasion</dt><dd>{booking.occasion}</dd></div>}
                </dl>
              )}
            </div>
          )}

          {activeTab === "notes" && (
            <div className="space-y-3">
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-black/35">
                  Guest notes
                </p>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder="Notes from guest..."
                  className="w-full resize-none rounded-xl border border-black/8 bg-black/2 px-3 py-2.5 text-[13px] text-[#1a1a18] placeholder-black/25 outline-none focus:border-black/20 focus:bg-white"
                />
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-black/35">
                  Internal notes
                </p>
                <textarea
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  rows={3}
                  maxLength={5000}
                  placeholder="Internal notes (not visible to guest)..."
                  className="w-full resize-none rounded-xl border border-black/8 bg-black/2 px-3 py-2.5 text-[13px] text-[#1a1a18] placeholder-black/25 outline-none focus:border-black/20 focus:bg-white"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-black/6 px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-[12px] text-black/40 transition-colors hover:bg-black/5 hover:text-black/70"
          >
            Close
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="rounded-lg bg-[#1a1a18] px-4 py-2 text-[12px] font-medium text-[#faf9f6] transition-opacity hover:opacity-80 disabled:opacity-40"
          >
            {isSaving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="fixed left-1/2 top-1/2 z-50 w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-black/8 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-black/6 px-5 py-4">
          {renderHeader()}
          <button
            onClick={onClose}
            className="rounded-md p-1 text-black/30 transition-colors hover:bg-black/5 hover:text-black/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {isFloorPlanMode && !isOccupied
          ? renderAssignMode()
          : renderBookingContent()}
        {error && <p role="alert" className="px-5 pb-3 text-[12px] text-red-600">{error}</p>}
      </div>
    </>
  );
}
