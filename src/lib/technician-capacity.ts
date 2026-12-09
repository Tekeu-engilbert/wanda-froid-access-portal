import { businessDateTimeToUtc, businessWeekday, formatBusinessDateTimeLocal, getBusinessTimeZone } from "@/lib/business-time";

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
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

function toBusinessTimestamp(date: string, time: string, timeZone = getBusinessTimeZone()) {
  try {
    return businessDateTimeToUtc(date, time.slice(0, 5), timeZone).getTime();
  } catch {
    return null;
  }
}

/**
 * Returns null when the technician does not have a complete seven-day schedule.
 * Capacity is measured in the configured company timezone, with breaks and absences removed.
 */
export function calculateTechnicianCapacityHours(input: {
  technicianId: string;
  schedules: TechnicianScheduleRow[];
  absences: TechnicianAbsenceInterval[];
  startDate: string;
  now: number;
  horizon: number;
  timeZone?: string;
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

    const start = toBusinessTimestamp(date, schedule.starts_at, input.timeZone);
    const end = toBusinessTimestamp(date, schedule.ends_at, input.timeZone);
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
      const breakStart = toBusinessTimestamp(date, schedule.break_starts_at!, input.timeZone);
      const breakEnd = toBusinessTimestamp(date, schedule.break_ends_at!, input.timeZone);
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

/** Calculates free working intervals for one technician on one company-local date. */
export function calculateTechnicianFreeSlots(input: {
  technicianId: string;
  date: string;
  schedule?: TechnicianScheduleRow | undefined;
  absences: TechnicianBusyInterval[];
  interventions: TechnicianBusyInterval[];
  /** Current instant in milliseconds; defaults to the browser clock. */
  now?: number;
  timeZone?: string;
}): TechnicianFreeSlotResult {
  const { technicianId, date, schedule } = input;
  const now = input.now ?? Date.now();
  if (!schedule || schedule.technician_id !== technicianId) {
    return { state: "missing", slots: [] };
  }
  if (!schedule.is_working_day || !schedule.starts_at || !schedule.ends_at) {
    return { state: "off", slots: [] };
  }

  const start = toBusinessTimestamp(date, schedule.starts_at, input.timeZone);
  const end = toBusinessTimestamp(date, schedule.ends_at, input.timeZone);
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
    const breakStart = toBusinessTimestamp(date, schedule.break_starts_at!, input.timeZone);
    const breakEnd = toBusinessTimestamp(date, schedule.break_ends_at!, input.timeZone);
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


export type TechnicianAssignmentAvailability = {
  state: "available" | "missing" | "off" | "invalid-local-time" | "outside-hours" | "break" | "absence" | "intervention" | "past" | "multi-day";
  reason: string;
};

/** Explains whether one technician can take the exact intervention interval. */
export function evaluateTechnicianAssignment(input: {
  technicianId: string;
  plannedStart: string;
  plannedEnd: string;
  schedule?: TechnicianScheduleRow | undefined;
  absences: TechnicianBusyInterval[];
  interventions: TechnicianBusyInterval[];
  now?: number;
  timeZone?: string;
}): TechnicianAssignmentAvailability {
  const start = new Date(input.plannedStart).getTime();
  const end = new Date(input.plannedEnd).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return { state: "invalid-local-time", reason: "Le créneau de l'intervention est invalide." };
  }
  const localStart = formatBusinessDateTimeLocal(new Date(start), input.timeZone).date;
  const localEnd = formatBusinessDateTimeLocal(new Date(end - 1), input.timeZone).date;
  if (localStart !== localEnd) {
    return { state: "multi-day", reason: "Intervention sur plusieurs jours : vérification détaillée requise." };
  }
  if (start < (input.now ?? Date.now())) {
    return { state: "past", reason: "Le début du créneau est déjà passé." };
  }
  const schedule = input.schedule;
  if (!schedule || schedule.technician_id !== input.technicianId) {
    return { state: "missing", reason: "Horaires non configurés pour ce jour." };
  }
  if (!schedule.is_working_day || !schedule.starts_at || !schedule.ends_at) {
    return { state: "off", reason: "Jour non travaillé ou horaires incomplets." };
  }
  const localTime = (timestamp: number) => new Intl.DateTimeFormat("fr-FR", {
    timeZone: input.timeZone ?? getBusinessTimeZone(), hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(timestamp));
  const startTime = localTime(start);
  const endTime = localTime(end);
  const dayStart = toBusinessTimestamp(localStart, schedule.starts_at, input.timeZone);
  const dayEnd = toBusinessTimestamp(localStart, schedule.ends_at, input.timeZone);
  if (dayStart === null || dayEnd === null || dayEnd <= dayStart) {
    return { state: "invalid-local-time", reason: "Les horaires habituels sont invalides." };
  }
  if (start < dayStart || end > dayEnd) {
    return { state: "outside-hours", reason: `En dehors des horaires habituels (${schedule.starts_at.slice(0, 5)}–${schedule.ends_at.slice(0, 5)}).` };
  }
  if (schedule.break_starts_at && schedule.break_ends_at) {
    const breakStart = toBusinessTimestamp(localStart, schedule.break_starts_at, input.timeZone);
    const breakEnd = toBusinessTimestamp(localStart, schedule.break_ends_at, input.timeZone);
    if (breakStart === null || breakEnd === null || breakEnd <= breakStart) {
      return { state: "invalid-local-time", reason: "La pause configurée est invalide." };
    }
    if (start < breakEnd && end > breakStart) {
      return { state: "break", reason: `Chevauche la pause (${schedule.break_starts_at.slice(0, 5)}–${schedule.break_ends_at.slice(0, 5)}).` };
    }
  }
  const overlaps = (interval: TechnicianBusyInterval) =>
    interval.technician_id === input.technicianId
    && new Date(interval.starts_at).getTime() < end
    && new Date(interval.ends_at).getTime() > start;
  if (input.absences.some(overlaps)) {
    return { state: "absence", reason: "Absence enregistrée sur ce créneau." };
  }
  if (input.interventions.some(overlaps)) {
    return { state: "intervention", reason: "Une autre intervention est déjà planifiée sur ce créneau." };
  }
  return { state: "available", reason: `Disponible de ${startTime} à ${endTime}.` };
}
