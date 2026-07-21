import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

export interface CourseMode {
  slug: string;
  name: string;
  min_price: number;
  currency: string;
}

export interface CourseSummary {
  courseId: string;
  name: string;
  org: string;
  modes: CourseMode[];
}

interface CourseListResult {
  course_id: string;
  name: string;
  org: string;
}

// Course catalog listing: Open edX's own public Course API, no custom backend needed.
export async function fetchCourseList(): Promise<CourseListResult[]> {
  const { data } = await getAuthenticatedHttpClient().get(
    `${getConfig().LMS_BASE_URL}/api/courses/v1/courses/`,
  );
  return data.results ?? [];
}

// Per-course pricing/mode data: also native to Open edX (CourseMode via the
// Enrollment API) -- no custom backend needed for this either.
export async function fetchCourseModes(courseId: string): Promise<CourseMode[]> {
  const { data } = await getAuthenticatedHttpClient().get(
    `${getConfig().LMS_BASE_URL}/api/enrollment/v1/course/${courseId}`,
  );
  return (data?.course_modes ?? []).map((m: any) => ({
    slug: m.slug,
    name: m.name,
    min_price: m.min_price,
    currency: m.currency,
  }));
}

export async function fetchCatalog(): Promise<CourseSummary[]> {
  const courses = await fetchCourseList();
  const withModes = await Promise.all(
    courses.map(async (course) => ({
      courseId: course.course_id,
      name: course.name,
      org: course.org,
      modes: await fetchCourseModes(course.course_id),
    })),
  );
  return withModes;
}

// Free-course self-enrollment: Open edX's own public Enrollment API, called
// directly for the logged-in user's own account -- no custom backend needed.
export async function enrollFree(courseId: string): Promise<void> {
  await getAuthenticatedHttpClient().post(
    `${getConfig().LMS_BASE_URL}/api/enrollment/v1/enrollment`,
    { course_details: { course_id: courseId } },
  );
}

// Paid-course checkout: the one genuinely custom endpoint in the whole
// system, since Stripe has no native Open edX equivalent.
export async function startCheckout(courseId: string): Promise<string> {
  const { data } = await getAuthenticatedHttpClient().post(
    `${getConfig().LMS_BASE_URL}/professor-gateway/api/checkout/`,
    { course_id: courseId },
  );
  return data.checkout_url;
}

export function verifiedMode(modes: CourseMode[]): CourseMode | undefined {
  return modes.find((m) => m.slug === 'verified' && m.min_price > 0);
}

export function isFreeCourse(modes: CourseMode[]): boolean {
  return !verifiedMode(modes);
}
