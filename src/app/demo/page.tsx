import { notFound } from "next/navigation";
import { loadDemo } from "@/lib/demo-data";
import { DemoExplorer } from "./explorer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Synthetic example | EasyHealth", robots: { index: false } };

export default async function DemoPage() {
  if (process.env.INTERACTIVE_DEMO_ENABLED !== "true") notFound();
  const data = await loadDemo();
  if (!data) return <main className="p-8">Synthetic example unavailable.</main>;
  return <DemoExplorer data={data} />;
}
