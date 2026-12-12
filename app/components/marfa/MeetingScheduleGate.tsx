import MeetingsSchedule from './MeetingsSchedule';

/** Access is computed on the server (lib/payments/meetingAccess). Rows of unpaid units show a register link instead of files. */
export default function MeetingScheduleGate({ full, units }: { full: boolean; units: number[] }) {
  return <MeetingsSchedule unlocked={full ? 'all' : units} />;
}
