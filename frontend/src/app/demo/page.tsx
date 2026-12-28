"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import Link from "next/link";
import PublicNavbar from "@/components/PublicNavbar";
import { previewSchedule, zones } from "@/lib/preview-schedule";

export default function SchedulerDemo() {
  const [zone, setZone] = useState<keyof typeof zones>("America/New_York");
  const [date, setDate] = useState("2026-03-07");
  const [time, setTime] = useState("09:00");
  const rows = previewSchedule(date, time, zone);
  const file = "data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(rows, null, 2));

  return <>
    <PublicNavbar />
    <main className="scheduler">
      <div className="draft-eyebrow"><span className="draft-dot" /> Interactive demo</div>
      <h1>Schedule a daily run</h1>
      <p>Choose a local time and see the next seven days in UTC. Try New York on March 7 and 8, 2026 to see the clock change.</p>
      <section className="schedule-grid">
        <div className="schedule-inputs">
          <label>Time zone
            <select className="input" value={zone} onChange={e => setZone(e.target.value as keyof typeof zones)}>
              {Object.entries(zones).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>Start date
            <input className="input" type="date" min="2000-01-01" max="2099-12-24" value={date} onChange={e => setDate(e.target.validity.valid ? e.target.value : "")} />
          </label>
          <label>Local time
            <input className="input" type="time" value={time} onChange={e => setTime(e.target.value)} />
          </label>
          <p>This preview runs in your browser. It creates no jobs and sends no data to an AI provider.</p>
        </div>
        <div className="schedule-output">
          {rows.length ? <>
            <table aria-label="Daily run times">
              <thead><tr><th>Local date</th><th>Local time</th><th>UTC</th></tr></thead>
              <tbody>{rows.map(row => (
                <tr key={row.date}>
                  <td>{row.date}</td><td>{row.time}</td>
                  <td>{row.utc.length ? row.utc.map(iso => (
                    <div key={iso}>{iso.slice(11, 16)}{iso.slice(0, 10) !== row.date && <small> ({iso.slice(5, 10)})</small>}</div>
                  )) : "Skipped"}</td>
                </tr>
              ))}</tbody>
            </table>
            {rows.some(row => row.utc.length !== 1) && <p>A clock change skips or repeats this local time. All matching UTC times are shown.</p>}
            <a className="btn btn-primary" href={file} download="sandtable-schedule.json"><Download size={16} aria-hidden="true" /> Download JSON</a>
          </> : <p role="status">Choose a start date and time to preview your schedule.</p>}
        </div>
      </section>
      <p className="mt-6"><Link className="underline" href="/planner">Open private Gemini planner</Link> · Owner access required</p>
    </main>
  </>;
}
