import { describe, expect, it } from "vitest";
import { businessDateTimeToUtc } from "@/lib/business-time";
import {
  calculateTechnicianCapacityHours,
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
