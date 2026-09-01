import { useCallback, useEffect, useState } from 'react';
import {
  Container, Card, Form, Button, Alert, Badge, Spinner,
} from '@openedx/paragon';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

interface AdminRow {
  id: number;
  username: string;
  email: string;
  status: string;
  is_primary: boolean;
  approved_by: string | null;
  created: string;
}

interface MeResponse {
  is_admin: boolean;
  is_primary: boolean;
  status: string | null;
}

const apiBase = `${getConfig().LMS_BASE_URL}/professor-gateway-admin/api`;

const statusVariant = (status: string) => {
  if (status === 'approved') { return 'success'; }
  if (status === 'revoked') { return 'danger'; }
  return 'light';
};

const statusLabel = (status: string) => {
  if (status === 'approved') { return 'одобрен'; }
  if (status === 'revoked') { return 'анулиран'; }
  return 'изчаква покана';
};

// "Admin Management" -- reachable only through the nav link the primary
// admin sees. This page-level check is the real gate: an approved sub-admin
// technically CAN still call GET /admins/ directly (that endpoint answers
// "who else administers this platform", not a primary-only question), but
// this whole PAGE -- the one that adds/revokes admins -- only ever renders
// for the primary. That distinction is deliberate, see views.py.
const AdminManagement = () => {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [roster, setRoster] = useState<AdminRow[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const meRes = await getAuthenticatedHttpClient().get(`${apiBase}/me/`);
      setMe(meRes.data);
      if (meRes.data.is_primary) {
        const rosterRes = await getAuthenticatedHttpClient().get(`${apiBase}/admins/`);
        setRoster(rosterRes.data.admins);
      }
    } catch (e) {
      setError('Неуспешно зареждане на данните.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await getAuthenticatedHttpClient().post(`${apiBase}/admins/invite/`, { email: inviteEmail });
      setInviteEmail('');
      if (res.data.email_warning) {
        setError(`Поканата е записана, но имейлът не се изпрати (${res.data.email_warning}).`);
      } else {
        setNotice(`Покана изпратена на ${inviteEmail}.`);
      }
      await loadAll();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Неуспешно добавяне на admin.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (id: number, username: string) => {
    // eslint-disable-next-line no-alert
    if (!window.confirm(`Анулирай admin достъпа на "${username}"?`)) { return; }
    setBusy(true);
    setError('');
    try {
      await getAuthenticatedHttpClient().post(`${apiBase}/admins/${id}/revoke/`);
      await loadAll();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Неуспешно анулиране.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" screenReaderText="Зареждане" />
      </Container>
    );
  }

  if (!me?.is_primary) {
    return (
      <Container className="py-5" style={{ maxWidth: 640 }}>
        <Alert variant="danger">Тази страница е само за главния admin.</Alert>
      </Container>
    );
  }

  return (
    <Container className="py-5" style={{ maxWidth: 760 }}>
      <h1 className="mb-1">Admin Management</h1>
      <p className="text-muted mb-4">
        Ти си главният admin — можеш да поканиш нови и да анулираш съществуващи администратори.
      </p>

      {notice && <Alert variant="success" dismissible onClose={() => setNotice('')}>{notice}</Alert>}
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}

      <Card className="mb-4">
        <Card.Header><h2 className="h5 mb-0">Admin ростер</h2></Card.Header>
        <Card.Body className="p-0">
          <table className="w-100" style={{ borderCollapse: 'collapse' }}>
            <thead>
              <tr className="border-bottom">
                <th className="p-3 text-left">Потребител</th>
                <th className="p-3 text-left">Имейл</th>
                <th className="p-3 text-left">Роля</th>
                <th className="p-3 text-left">Статус</th>
                <th className="p-3 text-left">Поканен от</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {roster.map((row) => (
                <tr key={row.id} className="border-bottom">
                  <td className="p-3">{row.username}</td>
                  <td className="p-3">{row.email}</td>
                  <td className="p-3">{row.is_primary ? 'Главен' : 'Подадмин'}</td>
                  <td className="p-3"><Badge variant={statusVariant(row.status)}>{statusLabel(row.status)}</Badge></td>
                  <td className="p-3">{row.approved_by || '—'}</td>
                  <td className="p-3">
                    {!row.is_primary && row.status !== 'revoked' && (
                      <Button
                        size="sm"
                        variant="outline-danger"
                        disabled={busy}
                        onClick={() => handleRevoke(row.id, row.username)}
                      >
                        Анулирай
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header><h2 className="h5 mb-0">Покани admin</h2></Card.Header>
        <Card.Body>
          <Form onSubmit={handleInvite} className="d-flex align-items-end" style={{ gap: '.75rem' }}>
            <Form.Group className="flex-grow-1 mb-0">
              <Form.Label>Имейл на регистриран потребител</Form.Label>
              <Form.Control
                type="email"
                placeholder="example@softzen.co"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
            </Form.Group>
            <Button type="submit" disabled={busy}>Изпрати покана</Button>
          </Form>
          <Form.Text>
            Потребителят трябва вече да има акаунт. Ще получи имейл — приема поканата, като си зададе своя парола.
          </Form.Text>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default AdminManagement;
