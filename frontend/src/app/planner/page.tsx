import PublicNavbar from "@/components/PublicNavbar";
import PlanForm from "./PlanForm";

export const metadata = { title: "Private planner", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function Planner() {
  const enabled = Boolean(process.env.GEMINI_API_KEY && process.env.PLANNER_ACCESS_CODE);
  return <>
    <PublicNavbar />
    <main className="scheduler">
      <div className="draft-eyebrow">Private planner</div>
      <h1>Draft a workflow</h1>
      <p>Gemini will turn your goal into a plan for review. No tools will run. Leave passwords and personal data out of the goal.</p>
      {enabled ? <PlanForm /> : <p className="mt-6">The owner has not enabled planning on this deployment.</p>}
    </main>
  </>;
}
