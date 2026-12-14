import { notFound, redirect } from "next/navigation";
import { JournalDemo } from "@/components/journal-demo";
export default async function DemoPage({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { section } = await params;
  if (!section) redirect("/demo/photos");
  const route = section.join("/");
  if (!["journal", "photos", "photos/calendar"].includes(route)) notFound();
  return (
    <JournalDemo
      view={route === "journal" ? "journal" : "photos"}
      mode={route === "photos/calendar" ? "calendar" : "all"}
    />
  );
}
