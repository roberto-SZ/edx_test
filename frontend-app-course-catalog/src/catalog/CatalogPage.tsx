import { useState } from 'react';
import {
  Container, Card, Button, Alert, Spinner,
} from '@openedx/paragon';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchCatalog, enrollFree, startCheckout, verifiedMode, isFreeCourse, CourseSummary,
} from './api';

const CourseCard = ({ course }: { course: CourseSummary }) => {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const free = isFreeCourse(course.modes);
  const paidMode = verifiedMode(course.modes);

  const enrollMutation = useMutation({
    mutationFn: () => enrollFree(course.courseId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalog'] }),
    onError: () => setError('Could not enroll. Please try again.'),
  });

  const checkoutMutation = useMutation({
    mutationFn: () => startCheckout(course.courseId),
    onSuccess: (checkoutUrl: string) => {
      window.location.href = checkoutUrl;
    },
    onError: () => setError('Could not start checkout. Please try again.'),
  });

  return (
    <Card className="mb-3">
      <Card.Body>
        <Card.Section>
          <h3>{course.name}</h3>
          <p className="text-muted">{course.org}</p>
          {free ? (
            <p>Free</p>
          ) : (
            <p>
              {paidMode?.currency?.toUpperCase()}
              {' '}
              {paidMode?.min_price}
            </p>
          )}
          {error && <Alert variant="danger">{error}</Alert>}
          {free ? (
            <Button
              variant="primary"
              onClick={() => enrollMutation.mutate()}
              disabled={enrollMutation.isPending}
            >
              {enrollMutation.isPending ? 'Enrolling…' : 'Enroll for free'}
            </Button>
          ) : (
            <Button
              variant="primary"
              onClick={() => checkoutMutation.mutate()}
              disabled={checkoutMutation.isPending}
            >
              {checkoutMutation.isPending ? 'Redirecting…' : 'Buy course'}
            </Button>
          )}
        </Card.Section>
      </Card.Body>
    </Card>
  );
};

const CatalogPage = () => {
  const { data: courses, isLoading, isError } = useQuery({
    queryKey: ['catalog'],
    queryFn: fetchCatalog,
  });

  return (
    <main>
      <Container className="py-5">
        <h1>Course Catalog</h1>
        {isLoading && <Spinner animation="border" screenReaderText="Loading courses" />}
        {isError && <Alert variant="danger">Could not load the course catalog.</Alert>}
        {courses?.map((course) => (
          <CourseCard key={course.courseId} course={course} />
        ))}
        {courses?.length === 0 && <p>No courses available yet.</p>}
      </Container>
    </main>
  );
};

export default CatalogPage;
