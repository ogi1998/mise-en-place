import type { TimetableTable, TimetableBooking, DaySchedule } from '@/services/manager/timetable/types';
import { bookingToStyle, ROW_HEIGHT, stackBookings, timeToMinutes } from '@/services/manager/timetable/utils';
import BookingBlock from '@/components/manager/timetable/BookingBlock';

type TableRowProps = {
	table: TimetableTable;
	bookings: TimetableBooking[];
	schedule: DaySchedule;
	totalWidth: number;
	colWidth: number;
	areaId: string;
	date: string;
	onBookingClick: (booking: TimetableBooking) => void;
	onBookingContextMenu: (booking: TimetableBooking, x: number, y: number) => void;
	onNewBooking: (table: TimetableTable, areaId: string, startTimeHHMM: string) => void;
};

export default function TableRow({
	table,
	bookings,
	schedule,
	totalWidth,
	colWidth,
	areaId,
	date,
	onBookingClick,
	onBookingContextMenu,
	onNewBooking,
}: TableRowProps) {
	function handleDoubleClick(e: React.MouseEvent<HTMLDivElement>) {
		const originMinutes = timeToMinutes(schedule.open_time)
		const minutesFromStart = Math.floor(e.nativeEvent.offsetX / colWidth) * 15
		// The cell after the closing time may already be the next day.
		const totalMinutes = Math.min(originMinutes + minutesFromStart, 23 * 60 + 15)
		const h = Math.floor(totalMinutes / 60).toString().padStart(2, '0')
		const m = (totalMinutes % 60).toString().padStart(2, '0')
		onNewBooking(table, areaId, `${h}:${m}`)
	}

	const { lines, count } = stackBookings(bookings);

	return (
		<div
			style={{ height: count * ROW_HEIGHT, width: totalWidth }}
			className='relative border-b border-black/4 last:border-0'
			onDoubleClick={handleDoubleClick}>
			{/* Background grid lines every 30min */}
			<div className='absolute inset-0 flex pointer-events-none'>
				{Array.from({ length: Math.floor(totalWidth / (colWidth * 2)) }).map((_, i) => (
					<div key={i} className='h-full border-r border-black/4' style={{ width: colWidth * 2 }} />
				))}
			</div>

			{/* Booking blocks */}
			{bookings.map((booking) => {
				const { left, width } = bookingToStyle(booking.start_time, booking.end_time, schedule, colWidth);
				return (
					<BookingBlock
						key={booking.id}
						booking={booking}
						line={lines.get(booking.id) ?? 0}
						left={left}
						width={width}
						colWidth={colWidth}
						onClick={() => onBookingClick(booking)}
						onContextMenu={(e) => {
							e.preventDefault()
							onBookingContextMenu(booking, e.clientX, e.clientY)
						}}
					/>
				);
			})}
		</div>
	);
}
