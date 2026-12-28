import { timingSafeEqual } from "node:crypto";
import { BodyError, readBoundedJson } from "@/lib/server-request";

export const maxDuration = 90;

const endpoint = "https://generativelanguage.googleapis.com/v1beta/models";

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY;
  const code = process.env.PLANNER_ACCESS_CODE;
  if (!key || !code || code.length < 20) return error("Planner unavailable.", 503);
  const expected = Buffer.from("Bearer " + code);
  const supplied = Buffer.from(request.headers.get("authorization") || "");
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied))
    return error("Check your planner access code.", 401);

  try {
    const data = await readBoundedJson(request, 8192) as { goal?: unknown } | null;
    const goal = typeof data?.goal === "string" ? data.goal.trim() : "";
    if (!goal || goal.length > 1200) return error("Enter a goal of up to 1,200 characters.", 400);
    const headers = { "x-goog-api-key": key, "Content-Type": "application/json" };
    const signal = AbortSignal.timeout(75000);
    const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
    if (!/^gemini-[a-z0-9.-]+$/.test(model)) return error("Invalid model configuration.", 503);
    const res = await fetch(endpoint + "/" + model + ":generateContent", {
      method: "POST", headers, signal, redirect: "error", cache: "no-store",
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "Draft a short numbered workflow for the user's goal. Specify required inputs, approvals, and a check of the outcome. Plain text only. Never claim you performed the work." }] },
        contents: [{ role: "user", parts: [{ text: goal }] }],
        generationConfig: {
          maxOutputTokens: 1500,
          ...(model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: "low" } } : {}),
        },
      }),
    });
    if (res.status === 429) return error("Gemini quota reached. Try again later.", 429);
    if (res.status === 404) return error("The configured Gemini model is unavailable.", 502);
    if (res.status === 403 || res.status === 401) return error("Gemini refused access. Check the server key and its permissions.", 502);
    if (!res.ok) return error("Gemini could not process the goal. Check the server settings.", 502);
    const result = await res.json();
    const plan = result.candidates?.[0]?.content?.parts
      ?.filter((p: { thought?: boolean }) => !p.thought)
      .map((p: { text?: string }) => p.text).join("").trim();
    if (!plan) return error("No plan returned. Try another goal.", 502);
    return Response.json({ plan }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof BodyError) return error(e.message, e.status);
    if (e instanceof Error && e.name === "TimeoutError") return error("Gemini took too long. Please try again later.", 504);
    return error("Gemini is unavailable. Please try again later.", 503);
  }
}
