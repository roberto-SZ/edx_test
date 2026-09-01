import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Container, Card, Form, Button, Alert,
} from '@openedx/paragon';
import { getConfig } from '@edx/frontend-platform';

// Deliberately outside AppProvider / not behind requireAuthenticatedUser --
// whoever lands here doesn't have a working password yet, that's the whole
// point of an invite link. Talks to the backend with a plain fetch(), not
// getAuthenticatedHttpClient(), since there's no session/JWT to attach.
// Identity is proven by the uid+token pair alone, exactly like Open edX's
// own password-reset-confirm page.
const AcceptInvite = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!uid || !token) {
    return (
      <Container className="py-5" style={{ maxWidth: 480 }}>
        <Alert variant="danger">Невалиден или непълен линк за покана.</Alert>
      </Container>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Паролата трябва да е поне 8 символа.'); return; }
    if (password !== confirm) { setError('Паролите не съвпадат.'); return; }

    setBusy(true);
    try {
      const res = await fetch(`${getConfig().LMS_BASE_URL}/professor-gateway-admin/api/accept-invite/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Неуспешно приемане на поканата.');
        return;
      }
      setDone(true);
    } catch (e) {
      setError('Неуспешно, опитай пак.');
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Container className="py-5" style={{ maxWidth: 480 }}>
        <Alert variant="success">Паролата е зададена — вече си admin.</Alert>
        <a href={getConfig().LOGIN_URL}>Влез в платформата</a>
      </Container>
    );
  }

  return (
    <Container className="py-5" style={{ maxWidth: 480 }}>
      <Card>
        <Card.Header><h1 className="h4 mb-0">Приеми поканата за admin</h1></Card.Header>
        <Card.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>Нова парола</Form.Label>
              <Form.Control
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Потвърди паролата</Form.Label>
              <Form.Control
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </Form.Group>
            <Button type="submit" disabled={busy}>Задай парола и стани admin</Button>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default AcceptInvite;
