import { businessDateTimeToUtc, businessWeekday } from "@/lib/business-time";

export type TechnicianScheduleRow = {
  technician_id: string;
  weekday: number;
  is_working_day: boolean;
  starts_at: string | null;
  ends_at: string | null;
  break_starts_at: string | null;
  break_ends_at: string | null;
};

export type TechnicianAbsenceInterval = {
  technician_id: string;
  starts_at: string;
  ends_at: string;
};

function addBusinessDays(date: string, offset: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

function toBusinessTimestamp(date: string, time: string) {
  try {
    return businessDateTimeToUtc(date, time.slice(0, 5)).getTime();
  } catch {
    return null;
  }
}

/**
 * Returns null when the technician does not have a complete seven-day schedule.
 * Capacity is measured in Europe/Paris local time, with breaks and absences removed.
 */
export function calculateTechnicianCapacityHours(input: {
  technicianId: string;
  schedules: TechnicianScheduleRow[];
  absences: TechnicianAbsenceInterval[];
  startDate: string;
  now: number;
  horizon: number;
}) {
  const scheduleByWeekday = new Map(
    input.schedules
      .filter((row) => row.technician_id === input.technicianId)
      .map((row) => [row.weekday, row]),
  );
  const technicianAbsences = input.absences.filter(
    (absence) => absence.technician_id === input.technicianId,
  );
  let complete = true;
  let capacityMilliseconds = 0;

  for (let offset = 0; offset < 7; offset += 1) {
    const date = addBusinessDays(input.startDate, offset);
    const schedule = scheduleByWeekday.get(businessWeekday(date));
    if (!schedule) {
      complete = false;
      continue;
    }
    if (!schedule.is_working_day) continue;
    if (!schedule.starts_at || !schedule.ends_at) {
      complete = false;
      continue;
    }

    const start = toBusinessTimestamp(date, schedule.starts_at);
    const end = toBusinessTimestamp(date, schedule.ends_at);
    if (start === null || end === null || end <= start) {
      complete = false;
      continue;
    }

    const hasBreakStart = Boolean(schedule.break_starts_at);
    const hasBreakEnd = Boolean(schedule.break_ends_at);
    if (hasBreakStart !== hasBreakEnd) {
      complete = false;
      continue;
    }

    let segments: Array<[number, number]> = [[start, end]];
    if (hasBreakStart && hasBreakEnd) {
      const breakStart = toBusinessTimestamp(date, schedule.break_starts_at!);
      const breakEnd = toBusinessTimestamp(date, schedule.break_ends_at!);
      if (
        breakStart === null
        || breakEnd === null
        || breakStart < start
        || breakEnd <= breakStart
        || breakEnd > end
      ) {
        complete = false;
        continue;
      }
      segments = [[start, breakStart], [breakEnd, end]];
    }

    for (const [segmentStart, segmentEnd] of segments) {
      const clippedStart = Math.max(segmentStart, input.now);
      const clippedEnd = Math.min(segmentEnd, input.horizon);
      if (clippedEnd <= clippedStart) continue;

      let available = clippedEnd - clippedStart;
      for (const absence of technicianAbsences) {
        const absenceStart = new Date(absence.starts_at).getTime();
        const absenceEnd = new Date(absence.ends_at).getTime();
        const overlap = Math.max(
          0,
          Math.min(clippedEnd, absenceEnd) - Math.max(clippedStart, absenceStart),
        );
        available -= overlap;
      }
      capacityMilliseconds += Math.max(0, available);
    }
  }

  return complete ? capacityMilliseconds / 3_600_000 : null;
}
