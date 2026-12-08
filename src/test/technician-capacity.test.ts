import { describe, expect, it } from "vitest";
import { businessDateTimeToUtc } from "@/lib/business-time";
import {
  calculateTechnicianCapacityHours,
  calculateTechnicianFreeSlots,
  type TechnicianAbsenceInterval,
  type TechnicianScheduleRow,
} from "@/lib/technician-capacity";

const technicianId = "tech-1";

function weekdaySchedules(): TechnicianScheduleRow[] {
  return Array.from({ length: 7 }, (_, index) => ({
    technician_id: technicianId,
    weekday: index + 1,
    is_working_day: index < 5,
    starts_at: index < 5 ? "08:00:00" : null,
    ends_at: index < 5 ? "17:00:00" : null,
    break_starts_at: index < 5 ? "12:00:00" : null,
    break_ends_at: index < 5 ? "13:00:00" : null,
  }));
}

const window = {
  startDate: "2026-12-07",
  now: businessDateTimeToUtc("2026-12-07", "00:00").getTime(),
  horizon: businessDateTimeToUtc("2026-12-14", "00:00").getTime(),
};

describe("technician capacity", () => {
  it("calculates a complete weekly schedule and deducts daily breaks", () => {
    expect(calculateTechnicianCapacityHours({
      technicianId,
      schedules: weekdaySchedules(),
      absences: [],
      ...window,
    })).toBe(40);
  });

  it("deducts only the portion of an absence overlapping working time", () => {
    const absences: TechnicianAbsenceInterval[] = [
      {
        technician_id: technicianId,
        starts_at: businessDateTimeToUtc("2026-12-08", "09:00").toISOString(),
        ends_at: businessDateTimeToUtc("2026-12-08", "12:00").toISOString(),
      },
      {
        technician_id: technicianId,
        starts_at: businessDateTimeToUtc("2026-12-09", "18:00").toISOString(),
        ends_at: businessDateTimeToUtc("2026-12-09", "19:00").toISOString(),
      },
    ];
    expect(calculateTechnicianCapacityHours({
      technicianId,
      schedules: weekdaySchedules(),
      absences,
      ...window,
    })).toBe(37);
  });

  it("returns unknown capacity when one of the seven days is not configured", () => {
    expect(calculateTechnicianCapacityHours({
      technicianId,
      schedules: weekdaySchedules().filter((row) => row.weekday !== 7),
      absences: [],
      ...window,
    })).toBeNull();
  });

  it("returns unknown capacity when a configured time does not exist at the DST transition", () => {
    const schedules = weekdaySchedules().map((row) =>
      row.weekday === 7
        ? { ...row, is_working_day: true, starts_at: "02:00:00", ends_at: "04:00:00", break_starts_at: null, break_ends_at: null }
        : row
    );
    expect(calculateTechnicianCapacityHours({
      technicianId,
      schedules,
      absences: [],
      startDate: "2027-03-22",
      now: businessDateTimeToUtc("2027-03-22", "00:00").getTime(),
      horizon: businessDateTimeToUtc("2027-03-29", "00:00").getTime(),
    })).toBeNull();
  });
});


describe("technician free slots", () => {
  const mondaySchedule: TechnicianScheduleRow = {
    technician_id: technicianId,
    weekday: 1,
    is_working_day: true,
    starts_at: "08:00:00",
    ends_at: "17:00:00",
    break_starts_at: "12:00:00",
    break_ends_at: "13:00:00",
  };

  it("returns the working windows after removing the daily break", () => {
    const result = calculateTechnicianFreeSlots({
      technicianId,
      date: "2026-12-07",
      schedule: mondaySchedule,
      absences: [],
      interventions: [],
      now: businessDateTimeToUtc("2026-12-07", "00:00").getTime(),
    });
    expect(result.state).toBe("available");
    expect(result.slots.map((slot) => [
      new Date(slot.startsAt).toISOString(),
      new Date(slot.endsAt).toISOString(),
    ])).toEqual([
      [
        businessDateTimeToUtc("2026-12-07", "08:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "12:00").toISOString(),
      ],
      [
        businessDateTimeToUtc("2026-12-07", "13:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "17:00").toISOString(),
      ],
    ]);
  });

  it("merges overlapping absences and active interventions before finding free time", () => {
    const result = calculateTechnicianFreeSlots({
      technicianId,
      date: "2026-12-07",
      schedule: mondaySchedule,
      absences: [{
        technician_id: technicianId,
        starts_at: businessDateTimeToUtc("2026-12-07", "09:00").toISOString(),
        ends_at: businessDateTimeToUtc("2026-12-07", "10:00").toISOString(),
      }],
      interventions: [{
        technician_id: technicianId,
        starts_at: businessDateTimeToUtc("2026-12-07", "09:30").toISOString(),
        ends_at: businessDateTimeToUtc("2026-12-07", "11:00").toISOString(),
      }],
      now: businessDateTimeToUtc("2026-12-07", "00:00").getTime(),
    });
    expect(result.state).toBe("available");
    expect(result.slots.map((slot) => [
      new Date(slot.startsAt).toISOString(),
      new Date(slot.endsAt).toISOString(),
    ])).toEqual([
      [
        businessDateTimeToUtc("2026-12-07", "08:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "09:00").toISOString(),
      ],
      [
        businessDateTimeToUtc("2026-12-07", "11:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "12:00").toISOString(),
      ],
      [
        businessDateTimeToUtc("2026-12-07", "13:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "17:00").toISOString(),
      ],
    ]);
  });

  it("does not return working time that has already elapsed", () => {
    const result = calculateTechnicianFreeSlots({
      technicianId,
      date: "2026-12-07",
      schedule: mondaySchedule,
      absences: [],
      interventions: [],
      now: businessDateTimeToUtc("2026-12-07", "10:00").getTime(),
    });
    expect(result.state).toBe("available");
    expect(result.slots.map((slot) => [
      new Date(slot.startsAt).toISOString(),
      new Date(slot.endsAt).toISOString(),
    ])).toEqual([
      [
        businessDateTimeToUtc("2026-12-07", "10:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "12:00").toISOString(),
      ],
      [
        businessDateTimeToUtc("2026-12-07", "13:00").toISOString(),
        businessDateTimeToUtc("2026-12-07", "17:00").toISOString(),
      ],
    ]);
  });

  it("does not expose time slots when the day is not configured as a working day", () => {
    const result = calculateTechnicianFreeSlots({
      technicianId,
      date: "2026-12-07",
      schedule: { ...mondaySchedule, is_working_day: false },
      absences: [],
      interventions: [],
    });
    expect(result).toEqual({ state: "off", slots: [] });
  });

  it("returns an explicit invalid-time state for a nonexistent Paris DST time", () => {
    const result = calculateTechnicianFreeSlots({
      technicianId,
      date: "2027-03-28",
      schedule: { ...mondaySchedule, starts_at: "02:00:00", ends_at: "04:00:00", break_starts_at: null, break_ends_at: null },
      absences: [],
      interventions: [],
    });
    expect(result).toEqual({ state: "invalid-local-time", slots: [] });
  });
});
