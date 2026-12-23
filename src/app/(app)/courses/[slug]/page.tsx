import { CoursePane } from "~/app/_components/CoursePanes";

// `/courses/[slug]`: forwards to the Lesson the learner is up to.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <CoursePane slug={(await params).slug} />;
}
