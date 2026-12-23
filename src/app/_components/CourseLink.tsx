"use client";

import Link from "next/link";
import { type ComponentProps, createContext, useContext } from "react";
import { inCourseTarget } from "./readerDerive";

// Moving between the Lessons and References of an open course (2026-12-23).
//
// The pages behind these URLs carry no data: the browser already has the code and
// asks Convex for the content. Going through the Next server for each one made
// every first click wait a round trip for nothing, so inside a course the URL
// changes in place (Next keeps usePathname in step with pushState) and `CoursePane`
// draws whatever the URL now names. Opening such a URL directly is unchanged.
//
// `CourseShell` provides this. Without it, as in the Guest reader, a CourseLink is
// a plain Link.
export type CourseMoves = {
  // Start loading a target the learner is reaching for.
  warm: (href: string) => void;
  // On the manage page a move still goes through the Next server, so its links keep
  // Next's own prefetch.
  viaServer: boolean;
};
export const CourseMovesContext = createContext<CourseMoves | null>(null);

let toTop = false;

/** True once after a move that should start at the top of the page. */
export function takeToTop(): boolean {
  const top = toTop;
  toTop = false;
  return top;
}

/** Shows `href` in place if it belongs to the course already open; false if not. */
export function moveInCourse(href: string, how: "push" | "replace" = "push"): boolean {
  const to = inCourseTarget(window.location.href, href);
  if (!to) return false;
  toTop = true;
  if (how === "push") window.history.pushState(null, "", to);
  else window.history.replaceState(null, "", to);
  return true;
}

export function CourseLink({ href, ...rest }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const moves = useContext(CourseMovesContext);
  if (!moves) return <Link href={href} {...rest} />;
  return (
    <Link
      href={href}
      {...rest}
      prefetch={moves.viaServer ? null : false}
      onMouseEnter={() => moves.warm(href)}
      onTouchStart={() => moves.warm(href)}
      onFocus={() => moves.warm(href)}
      onNavigate={(e) => {
        if (moveInCourse(href)) e.preventDefault();
      }}
    />
  );
}
