import { ManageShell } from "~/app/_components/manage/ManageShell";
import { RouteMessages } from "~/i18n/RouteMessages";

// `/courses/[slug]/manage` (ui-overhaul 16): the owner's course-management
// route, replacing the Editions & sharing dialog. Owner-only server-side: every
// query the shell mounts refuses a non-owner; the route itself only needs the
// (app) auth gate.
export default async function ManageCoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <RouteMessages ns={["CourseSettings", "ManageDashboard", "ManageTranslators", "Publish"]}>
      <ManageShell slug={slug} />
    </RouteMessages>
  );
}
