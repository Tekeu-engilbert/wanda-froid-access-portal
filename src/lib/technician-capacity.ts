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


export type TechnicianBusyInterval = {
  technician_id: string;
  starts_at: string;
  ends_at: string;
};

export type TechnicianFreeSlotResult = {
  state: "missing" | "off" | "invalid-local-time" | "busy" | "available";
  slots: Array<{ startsAt: string; endsAt: string }>;
};

/** Calculates free working intervals for one technician on one Paris-local date. */
export function calculateTechnicianFreeSlots(input: {
  technicianId: string;
  date: string;
  schedule?: TechnicianScheduleRow;
  absences: TechnicianBusyInterval[];
  interventions: TechnicianBusyInterval[];
  /** Current instant in milliseconds; defaults to the browser clock. */
  now?: number;
}): TechnicianFreeSlotResult {
  const { technicianId, date, schedule } = input;
  const now = input.now ?? Date.now();
  if (!schedule || schedule.technician_id !== technicianId) {
    return { state: "missing", slots: [] };
  }
  if (!schedule.is_working_day || !schedule.starts_at || !schedule.ends_at) {
    return { state: "off", slots: [] };
  }

  const start = toBusinessTimestamp(date, schedule.starts_at);
  const end = toBusinessTimestamp(date, schedule.ends_at);
  if (start === null || end === null || end <= start) {
    return { state: "invalid-local-time", slots: [] };
  }

  const hasBreakStart = Boolean(schedule.break_starts_at);
  const hasBreakEnd = Boolean(schedule.break_ends_at);
  if (hasBreakStart !== hasBreakEnd) {
    return { state: "invalid-local-time", slots: [] };
  }

  const busy: Array<[number, number]> = [
    ...input.absences,
    ...input.interventions,
  ]
    .filter((interval) => interval.technician_id === technicianId)
    .map((interval) => [
      new Date(interval.starts_at).getTime(),
      new Date(interval.ends_at).getTime(),
    ] as [number, number])
    .filter(([busyStart, busyEnd]) => Number.isFinite(busyStart)
      && Number.isFinite(busyEnd) && busyEnd > busyStart);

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
      return { state: "invalid-local-time", slots: [] };
    }
    busy.push([breakStart, breakEnd]);
  }

  // Past portions of a working day must never be advertised as bookable.
  const effectiveStart = Math.max(start, now);
  if (effectiveStart >= end) return { state: "busy", slots: [] };

  const clipped = busy
    .map(([busyStart, busyEnd]) => [
      Math.max(effectiveStart, busyStart),
      Math.min(end, busyEnd),
    ] as [number, number])
    .filter(([busyStart, busyEnd]) => busyEnd > busyStart)
    .sort((a, b) => a[0] - b[0]);

  const merged: Array<[number, number]> = [];
  for (const interval of clipped) {
    const previous = merged[merged.length - 1];
    if (previous && interval[0] <= previous[1]) {
      previous[1] = Math.max(previous[1], interval[1]);
    } else {
      merged.push([...interval]);
    }
  }

  const free: Array<[number, number]> = [];
  let cursor = effectiveStart;
  for (const [busyStart, busyEnd] of merged) {
    if (busyStart > cursor) free.push([cursor, busyStart]);
    cursor = Math.max(cursor, busyEnd);
  }
  if (cursor < end) free.push([cursor, end]);

  const slots = free
    .filter(([freeStart, freeEnd]) => freeEnd - freeStart >= 15 * 60_000)
    .map(([freeStart, freeEnd]) => ({
      startsAt: new Date(freeStart).toISOString(),
      endsAt: new Date(freeEnd).toISOString(),
    }));

  return { state: slots.length ? "available" : "busy", slots };
}
