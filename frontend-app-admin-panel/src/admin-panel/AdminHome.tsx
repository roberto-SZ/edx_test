import { useEffect, useState } from 'react';
import { Container, Card, Spinner } from '@openedx/paragon';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

interface MeResponse {
  is_admin: boolean;
  is_primary: boolean;
  status: string | null;
}

const apiBase = `${getConfig().LMS_BASE_URL}/professor-gateway-admin/api`;

// Shared landing page -- every approved admin (primary or sub) sees this
// one. Roster management (who's admin) lives on the separate, primary-only
// "Admin Management" page instead -- this page is meant to grow into the
// shared work surface: course pricing overview, certificate design
// oversight, and the other ADM-* items from the Role Ledger. Placeholder
// for now -- next build.
const AdminHome = () => {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAuthenticatedHttpClient()
      .get(`${apiBase}/me/`)
      .then((res) => setMe(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" screenReaderText="Зареждане" />
      </Container>
    );
  }

  if (!me?.is_admin) {
    return (
      <Container className="py-5" style={{ maxWidth: 640 }}>
        <p>Нямаш достъп до admin панела.</p>
      </Container>
    );
  }

  return (
    <Container className="py-5" style={{ maxWidth: 760 }}>
      <h1 className="mb-1">Admin Panel</h1>
      <p className="text-muted mb-4">
        {me.is_primary ? 'Ти си главният admin.' : 'Ти си одобрен admin.'}
      </p>
      <Card>
        <Card.Body>
          <p className="mb-0 text-muted">
            Тук ще живеят споделените admin инструменти — преглед на цените по курсове, надзор на
            дизайна на сертификатите и т.н. Все още е празно, следваща стъпка.
          </p>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default AdminHome;
