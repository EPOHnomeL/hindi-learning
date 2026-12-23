import { CoursePane } from "~/app/_components/CoursePanes";

// `/courses/[slug]/references/[key]`: one Reference, identified by its `key`, which
// `CoursePane` reads from the URL.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <CoursePane slug={(await params).slug} />;
}
