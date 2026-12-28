import { describe, expect, it } from "vitest";
import { previewSchedule } from "@/lib/preview-schedule";

describe("scheduler preview", () => {
  it("preserves local time across the spring transition", () => {
    const rows = previewSchedule("2026-03-07", "09:00", "America/New_York");
    expect(rows).toHaveLength(7);
    expect(rows[0].utc).toEqual(["2026-03-07T14:00:00.000Z"]);
    expect(rows[1].utc).toEqual(["2026-03-08T13:00:00.000Z"]);
  });
  it("shows both possible times in autumn and no time for a spring gap", () => {
    expect(previewSchedule("2026-11-01", "01:30", "America/New_York")[0].utc).toHaveLength(2);
    expect(previewSchedule("2026-03-08", "02:30", "America/New_York")[0].utc).toEqual([]);
  });
  it("handles half-hour offsets, date rollover and cleared fields", () => {
    expect(previewSchedule("2027-01-01", "04:00", "Asia/Kolkata")[0].utc).toEqual(["2026-12-31T22:30:00.000Z"]);
    expect(previewSchedule("", "04:00", "Asia/Kolkata")).toEqual([]);
  });
})
