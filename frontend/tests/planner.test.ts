import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/plan/route";

const code = "private-test-access-code";
const request = (token: string, goal: string) => new Request("https://example.test/api/plan", {
  method: "POST", headers: { Authorization: "Bearer " + token }, body: JSON.stringify({ goal }),
});

describe("private planner", () => {
  beforeEach(() => {
    vi.stubEnv("PLANNER_ACCESS_CODE", code);
    vi.stubEnv("GEMINI_API_KEY", "test-only");
    vi.stubGlobal("fetch", vi.fn());
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("blocks unauthorized requests before using quota", async () => {
    expect((await POST(request("invalid", "test"))).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects blank goals", async () => {
    expect((await POST(request(code, "   "))).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("reports timeouts without exposing the upstream request", async () => {
    vi.mocked(fetch).mockRejectedValue(Object.assign(new Error("private upstream details"), { name: "TimeoutError" }));
    const res = await POST(request(code, "Merge feeds"));
    expect(res.status).toBe(504);
    expect(await res.text()).not.toContain("private upstream details");
  });
  it("sends only the goal to Gemini and returns the plan", async () => {
    vi.mocked(fetch).mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text: "Review the results" }] } }] }));
    const res = await POST(request(code, "Merge feeds"));
    expect(await res.json()).toEqual({ plan: "Review the results" });
    expect(JSON.stringify(vi.mocked(fetch).mock.calls)).not.toContain(code);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});
