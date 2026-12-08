'use client';

import { bookingGuestName } from '@/services/manager/bookings/guest-name';
import { actionLabel } from '@/hooks/manager/bookings/useBookingChanges';
import { bookingActions, type BookingAction } from '@/lib/bookings';
import { useEffect, useRef, useState } from 'react';
import type { TimetableBooking } from '@/services/manager/timetable/types';

export type MenuAction = 'edit' | 'duplicate' | 'clear_table' | BookingAction;

const ITEM = 'w-full text-left px-3 py-1.5 text-[12px] hover:bg-[#faf9f6] transition-colors';

type Props = {
	x: number;
	y: number;
	booking: TimetableBooking;
	onAction: (action: MenuAction) => void;
	onClose: () => void;
};

export default function BookingContextMenu({ x, y, booking, onAction, onClose }: Props) {
	const menuRef = useRef<HTMLDivElement>(null);
	const [asksToDecline, setAsksToDecline] = useState(false);

	const clampedX = Math.min(x, window.innerWidth - 180);
	const clampedY = Math.min(y, window.innerHeight - 330);

	useEffect(() => {
		function handleClick(e: MouseEvent) {
			if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
				onClose();
			}
		}
		document.addEventListener('mousedown', handleClick);
		return () => document.removeEventListener('mousedown', handleClick);
	}, [onClose]);

	function handleAction(action: MenuAction) {
		if (action === 'decline' && !asksToDecline) return setAsksToDecline(true); // final, so it asks first
		onAction(action);
		onClose();
	}

	const guestName = bookingGuestName(booking);

	return (
		<div
			ref={menuRef}
			className='fixed z-[9999] shadow-lg border border-[#e8e4dc] rounded-xl bg-white overflow-hidden'
			style={{ left: clampedX, top: clampedY, width: 168 }}>
			<div className='px-3 py-2 border-b border-[#e8e4dc]'>
				<p className='text-[11px] font-semibold text-[#1a1a18] truncate'>{guestName}</p>
				<p className='text-[10px] text-[#a09880]'>{booking.booking_number} · {booking.party_size}p</p>
			</div>

			<div className='py-1'>
				<button
					className={`${ITEM} text-[#1a1a18]`}
					onClick={() => handleAction('edit')}>
					Edit booking
				</button>
				<button
					className={`${ITEM} text-[#1a1a18]`}
					onClick={() => handleAction('duplicate')}>
					Duplicate
				</button>
			</div>

			<div className='border-t border-[#e8e4dc] py-1'>
				{bookingActions(booking).map((action) => (
					<button
						key={action}
						className={`${ITEM} ${['decline', 'no_show', 'cancel'].includes(action) ? 'text-red-600' : 'text-[#1a1a18]'}`}
						onClick={() => handleAction(action)}>
						{action === 'decline' && asksToDecline ? 'Yes, decline' : actionLabel(action, booking)}
					</button>
				))}
			</div>

			{booking.table_note && (
				<div className='border-t border-[#e8e4dc] py-1'>
					<button className={`${ITEM} text-[#7a7060]`} onClick={() => handleAction('clear_table')}>
						Remove table
					</button>
				</div>
			)}
		</div>
	);
}
