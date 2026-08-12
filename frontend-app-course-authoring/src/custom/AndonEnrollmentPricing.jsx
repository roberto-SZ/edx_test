import React, { useEffect, useState } from 'react';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

/**
 * Self-service "Enrollment & Pricing" card for Studio's Pages & Resources
 * screen. Lets the course's own Instructor/Staff enable a paid verified
 * track + price (a prerequisite for certificates) without Django Admin.
 * Calls our own LMS endpoint (professor_gateway_enroll) directly -- this
 * card is the only "new" thing here, nothing from Open edX was edited.
 *
 * Deliberately does NOT use Paragon's <Card>/<Form.Control> -- they render
 * collapsed/overlapping in this plugin-slot context. Plain markup + a
 * self-contained <style> block instead, same pattern as the custom auth
 * pages and AndonCertificateDesign.
 */
const getCourseIdFromUrl = () => {
  const match = window.location.pathname.match(/course\/(course-v1:[^/]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};

const AndonEnrollmentPricing = () => {
  const courseId = getCourseIdFromUrl();
  const [enabled, setEnabled] = useState(false);
  const [price, setPrice] = useState(10);
  const [status, setStatus] = useState('loading'); // loading | ready | saving | error
  const [message, setMessage] = useState('');

  const apiUrl = `${getConfig().LMS_BASE_URL}/professor-gateway/api/enrollment-track/`;

  const fetchState = () => getAuthenticatedHttpClient()
    .get(apiUrl, { params: { course_id: courseId } })
    .then(({ data }) => {
      setEnabled(data.enabled);
      if (data.price) { setPrice(data.price); }
      return data;
    });

  useEffect(() => {
    if (!courseId) { return; }
    fetchState()
      .then(() => setStatus('ready'))
      .catch(() => setStatus('error'));
  }, [courseId]);

  const save = async (nextEnabled) => {
    setStatus('saving');
    setMessage('');
    try {
      const { data } = await getAuthenticatedHttpClient().post(apiUrl, {
        course_id: courseId,
        enabled: nextEnabled,
        price,
      });
      setEnabled(data.enabled);
      setStatus('ready');
      setMessage(data.enabled ? 'Сертификатен (verified) track е активен.' : 'Изключен.');
    } catch (err) {
      if (err?.response?.data?.error) {
        // A real error came back from the server (validation, permissions) --
        // nothing was saved, so the message is accurate as-is.
        setStatus('error');
        setMessage(err.response.data.error);
        return;
      }
      // No structured error body usually means the request/response was lost
      // in transit (timeout, dropped connection) rather than rejected by
      // Django -- the write may well have gone through before the response
      // got lost. Re-fetch the real state from the server instead of
      // trusting the client-side failure, so the UI never lies about what's
      // actually saved.
      try {
        const data = await fetchState();
        setStatus('ready');
        setMessage(
          data.price === price
            ? 'Заявката отне повече време, но промяната всъщност се запази.'
            : 'Връзката прекъсна по средата на записа -- моля, провери цената и опитай пак.',
        );
      } catch {
        setStatus('error');
        setMessage('Грешка при запис -- провери връзката и опитай пак.');
      }
    }
  };

  if (!courseId) { return null; }

  return (
    <div className="andon-enroll-pricing">
      <style>{`
        .andon-enroll-pricing {
          border: 1px solid #d0d5dd;
          border-radius: 8px;
          padding: 1.5rem;
          background: #fff;
          max-width: 640px;
        }
        .andon-enroll-pricing h3 {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .andon-enroll-pricing .andon-ep-subtitle {
          color: #6b7280;
          font-size: 0.85rem;
          margin: 0 0 1rem;
        }
        .andon-enroll-pricing .andon-ep-intro {
          color: #374151;
          margin: 0 0 1.25rem;
        }
        .andon-enroll-pricing .andon-field {
          display: block;
          margin-bottom: 1.1rem;
        }
        .andon-enroll-pricing .andon-field label {
          display: block;
          font-weight: 600;
          font-size: 0.9rem;
          margin-bottom: 0.35rem;
          color: #1f2937;
        }
        .andon-enroll-pricing .andon-field input[type="number"] {
          display: block;
          width: 100%;
          box-sizing: border-box;
          padding: 0.55rem 0.7rem;
          border: 1px solid #b0b7c3;
          border-radius: 6px;
          font-size: 0.95rem;
        }
        .andon-enroll-pricing .andon-ep-actions {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .andon-enroll-pricing .andon-ep-btn {
          border: none;
          border-radius: 6px;
          padding: 0.65rem 1.4rem;
          font-size: 0.95rem;
          font-weight: 600;
          cursor: pointer;
        }
        .andon-enroll-pricing .andon-ep-btn-primary {
          background: #1e3a8a;
          color: #fff;
        }
        .andon-enroll-pricing .andon-ep-btn-danger {
          background: #fff;
          color: #b42318;
          border: 1px solid #b42318;
        }
        .andon-enroll-pricing .andon-ep-btn:disabled {
          opacity: 0.6;
          cursor: default;
        }
      `}
      </style>

      <h3>Enrollment &amp; Pricing</h3>
      <p className="andon-ep-subtitle">Андон Университет custom</p>
      <p className="andon-ep-intro">
        Активирай платен (verified) enrollment track, за да можеш да издаваш
        сертификати за този курс. Без администратор — само ти.
      </p>

      {status === 'loading' && <p>Зареждане...</p>}
      {status !== 'loading' && (
        <>
          <div className="andon-field">
            <label htmlFor="andon-ep-price">Цена (USD, цяло число, минимум 1)</label>
            <input
              id="andon-ep-price"
              type="number"
              min={1}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={status === 'saving'}
            />
          </div>
          {message && <p>{message}</p>}
          <div className="andon-ep-actions">
            <button
              type="button"
              className="andon-ep-btn andon-ep-btn-primary"
              disabled={status === 'saving'}
              onClick={() => save(true)}
            >
              {enabled ? 'Обнови цената' : 'Активирай verified track'}
            </button>
            {enabled && (
              <button
                type="button"
                className="andon-ep-btn andon-ep-btn-danger"
                disabled={status === 'saving'}
                onClick={() => save(false)}
              >
                Деактивирай
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AndonEnrollmentPricing;
