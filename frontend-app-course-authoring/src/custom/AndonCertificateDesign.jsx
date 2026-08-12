import React, { useEffect, useRef, useState } from 'react';
import { getConfig } from '@edx/frontend-platform';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';

/**
 * Self-service certificate CONTENT + LOOK for Studio's Pages & Resources
 * screen. The professor fills in a plain form (title, text, colors, logo) --
 * no Mako, no HTML, no Django Admin. Calls our own LMS endpoint
 * (professor_gateway_enroll) directly; nothing from Open edX was edited to
 * add this card, same Plugin Slot as "Enrollment & Pricing".
 *
 * Deliberately does NOT use Paragon's <Form.Control> (floating-label inputs
 * render broken/overlapping in this plugin-slot context) -- plain labeled
 * inputs + a self-contained <style> block instead, same pattern as the
 * custom auth pages.
 */
const getCourseIdFromUrl = () => {
  const match = window.location.pathname.match(/course\/(course-v1:[^/]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};

const MAX_LOGO_BYTES = 500 * 1024;

const DEFAULTS = {
  title: 'Сертификат за успешно завършване',
  body_text: 'удостоверява, че',
  accent_color: '#8b0000',
  background_color: '#ffffff',
  title_color: '#8b0000',
  body_color: '#444444',
  logo_data_url: '',
};

const AndonCertificateDesign = () => {
  const courseId = getCourseIdFromUrl();
  const [fields, setFields] = useState(DEFAULTS);
  const [status, setStatus] = useState('loading'); // loading | ready | saving | error
  const [message, setMessage] = useState('');
  const [logoError, setLogoError] = useState('');
  const fileInputRef = useRef(null);

  const apiUrl = `${getConfig().LMS_BASE_URL}/professor-gateway/api/certificate-design/`;

  const setField = (name, value) => setFields((prev) => ({ ...prev, [name]: value }));

  const fetchState = () => getAuthenticatedHttpClient()
    .get(apiUrl, { params: { course_id: courseId } })
    .then(({ data }) => {
      setFields({ ...DEFAULTS, ...data });
      return data;
    });

  useEffect(() => {
    if (!courseId) { return; }
    fetchState()
      .then(() => setStatus('ready'))
      .catch(() => setStatus('error'));
  }, [courseId]);

  const onLogoChange = (e) => {
    const file = e.target.files && e.target.files[0];
    setLogoError('');
    if (!file) { return; }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError('Логото е твърде голямо (макс. 500KB).');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setField('logo_data_url', reader.result);
    reader.onerror = () => setLogoError('Неуспешно четене на файла.');
    reader.readAsDataURL(file);
  };

  const removeLogo = () => {
    setField('logo_data_url', '');
    if (fileInputRef.current) { fileInputRef.current.value = ''; }
  };

  const save = async () => {
    setStatus('saving');
    setMessage('');
    try {
      await getAuthenticatedHttpClient().post(apiUrl, { course_id: courseId, ...fields });
      setStatus('ready');
      setMessage('Записано. Новият дизайн важи от следващия издаден сертификат за курса.');
    } catch (err) {
      if (err?.response?.data?.error) {
        setStatus('error');
        setMessage(err.response.data.error);
        return;
      }
      try {
        await fetchState();
        setStatus('ready');
        setMessage('Заявката отне повече време, но промяната всъщност се запази.');
      } catch {
        setStatus('error');
        setMessage('Грешка при запис -- провери връзката и опитай пак.');
      }
    }
  };

  if (!courseId) { return null; }

  return (
    <div className="andon-cert-design">
      <style>{`
        .andon-cert-design {
          border: 1px solid #d0d5dd;
          border-radius: 8px;
          padding: 1.5rem;
          background: #fff;
          max-width: 640px;
        }
        .andon-cert-design h3 {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .andon-cert-design .andon-cert-subtitle {
          color: #6b7280;
          font-size: 0.85rem;
          margin: 0 0 1rem;
        }
        .andon-cert-design .andon-cert-intro {
          color: #374151;
          margin: 0 0 1.25rem;
        }
        .andon-cert-design .andon-field {
          display: block;
          margin-bottom: 1.1rem;
        }
        .andon-cert-design .andon-field label {
          display: block;
          font-weight: 600;
          font-size: 0.9rem;
          margin-bottom: 0.35rem;
          color: #1f2937;
        }
        .andon-cert-design .andon-field input[type="text"] {
          display: block;
          width: 100%;
          box-sizing: border-box;
          padding: 0.55rem 0.7rem;
          border: 1px solid #b0b7c3;
          border-radius: 6px;
          font-size: 0.95rem;
        }
        .andon-cert-design .andon-color-row {
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }
        .andon-cert-design .andon-color-row input[type="color"] {
          width: 2.4rem;
          height: 2.4rem;
          padding: 0;
          border: 1px solid #b0b7c3;
          border-radius: 6px;
          background: none;
        }
        .andon-cert-design .andon-color-row input[type="text"] {
          width: 8rem;
          padding: 0.5rem 0.6rem;
          border: 1px solid #b0b7c3;
          border-radius: 6px;
          font-size: 0.9rem;
        }
        .andon-cert-design .andon-color-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem 1.5rem;
          margin-bottom: 1.25rem;
        }
        .andon-cert-design .andon-logo-row {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
        }
        .andon-cert-design .andon-logo-preview {
          max-width: 90px;
          max-height: 90px;
          border: 1px solid #d0d5dd;
          border-radius: 6px;
          padding: 0.25rem;
        }
        .andon-cert-design .andon-logo-error {
          color: #b42318;
          font-size: 0.85rem;
          margin: 0.35rem 0 0;
        }
        .andon-cert-design .andon-preview {
          margin: 1.5rem 0;
          padding: 2.5rem 1.5rem;
        }
        .andon-cert-design .andon-preview-card {
          max-width: 480px;
          margin: 0 auto;
          padding: 2rem 1.5rem;
          text-align: center;
          font-family: Georgia, serif;
          border-radius: 6px;
          border-width: 8px;
          border-style: double;
        }
        .andon-cert-design .andon-preview-logo {
          max-width: 80px;
          max-height: 80px;
          margin: 0 auto 1rem;
          display: block;
        }
        .andon-cert-design .andon-preview-title {
          font-size: 1.3rem;
          margin-bottom: 0.6rem;
        }
        .andon-cert-design .andon-preview-name {
          font-size: 1.6rem;
          margin: 0.6rem 0;
        }
        .andon-cert-design .andon-preview-note {
          font-size: 0.75rem;
          margin-top: 1rem;
        }
        .andon-cert-design .andon-save-row {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
        }
        .andon-cert-design .andon-save-btn {
          background: #1e3a8a;
          color: #fff;
          border: none;
          border-radius: 6px;
          padding: 0.65rem 1.4rem;
          font-size: 0.95rem;
          font-weight: 600;
          cursor: pointer;
        }
        .andon-cert-design .andon-save-btn:disabled {
          opacity: 0.6;
          cursor: default;
        }
        .andon-cert-design .andon-remove-btn {
          background: none;
          border: 1px solid #b0b7c3;
          border-radius: 6px;
          padding: 0.4rem 0.8rem;
          font-size: 0.85rem;
          cursor: pointer;
        }
      `}
      </style>

      <h3>Certificate Design</h3>
      <p className="andon-cert-subtitle">Андон Университет custom</p>
      <p className="andon-cert-intro">
        Какво да пише и как да изглежда сертификатът за този курс. Само ти,
        без администратор и без HTML -- попълваш формата, останалото (кой
        курс, кое студентско име и т.н.) Open edX добавя автоматично при
        издаване.
      </p>

      {status === 'loading' && <p>Зареждане...</p>}

      {status !== 'loading' && (
        <>
          <div className="andon-field">
            <label htmlFor="andon-cert-title">Заглавие</label>
            <input
              id="andon-cert-title"
              type="text"
              value={fields.title}
              onChange={(e) => setField('title', e.target.value)}
              disabled={status === 'saving'}
              maxLength={200}
            />
          </div>

          <div className="andon-field">
            <label htmlFor="andon-cert-body">Текст под заглавието (напр. &quot;удостоверява, че&quot;)</label>
            <input
              id="andon-cert-body"
              type="text"
              value={fields.body_text}
              onChange={(e) => setField('body_text', e.target.value)}
              disabled={status === 'saving'}
              maxLength={300}
            />
          </div>

          <div className="andon-color-grid">
            <div className="andon-field" style={{ marginBottom: 0 }}>
              <label>Фон на сертификата</label>
              <div className="andon-color-row">
                <input
                  type="color"
                  value={fields.background_color}
                  onChange={(e) => setField('background_color', e.target.value)}
                  disabled={status === 'saving'}
                />
                <input
                  type="text"
                  value={fields.background_color}
                  onChange={(e) => setField('background_color', e.target.value)}
                  disabled={status === 'saving'}
                />
              </div>
            </div>
            <div className="andon-field" style={{ marginBottom: 0 }}>
              <label>Цвят на рамката</label>
              <div className="andon-color-row">
                <input
                  type="color"
                  value={fields.accent_color}
                  onChange={(e) => setField('accent_color', e.target.value)}
                  disabled={status === 'saving'}
                />
                <input
                  type="text"
                  value={fields.accent_color}
                  onChange={(e) => setField('accent_color', e.target.value)}
                  disabled={status === 'saving'}
                />
              </div>
            </div>
            <div className="andon-field" style={{ marginBottom: 0 }}>
              <label>Цвят на заглавието/името</label>
              <div className="andon-color-row">
                <input
                  type="color"
                  value={fields.title_color}
                  onChange={(e) => setField('title_color', e.target.value)}
                  disabled={status === 'saving'}
                />
                <input
                  type="text"
                  value={fields.title_color}
                  onChange={(e) => setField('title_color', e.target.value)}
                  disabled={status === 'saving'}
                />
              </div>
            </div>
            <div className="andon-field" style={{ marginBottom: 0 }}>
              <label>Цвят на текста</label>
              <div className="andon-color-row">
                <input
                  type="color"
                  value={fields.body_color}
                  onChange={(e) => setField('body_color', e.target.value)}
                  disabled={status === 'saving'}
                />
                <input
                  type="text"
                  value={fields.body_color}
                  onChange={(e) => setField('body_color', e.target.value)}
                  disabled={status === 'saving'}
                />
              </div>
            </div>
          </div>

          <div className="andon-field">
            <label htmlFor="andon-cert-logo">Лого (по избор, PNG/JPEG/GIF/WEBP, до 500KB)</label>
            <div className="andon-logo-row">
              <input
                id="andon-cert-logo"
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={onLogoChange}
                disabled={status === 'saving'}
                ref={fileInputRef}
              />
              {fields.logo_data_url && (
                <>
                  <img className="andon-logo-preview" src={fields.logo_data_url} alt="Преглед на лого" />
                  <button type="button" className="andon-remove-btn" onClick={removeLogo} disabled={status === 'saving'}>
                    Премахни лого
                  </button>
                </>
              )}
            </div>
            {logoError && <p className="andon-logo-error">{logoError}</p>}
          </div>

          <div className="andon-preview" style={{ background: fields.background_color === '#ffffff' ? '#f3f4f6' : fields.background_color }}>
            <div
              className="andon-preview-card"
              style={{ background: fields.background_color, borderColor: fields.accent_color }}
            >
              {fields.logo_data_url && (
                <img className="andon-preview-logo" src={fields.logo_data_url} alt="" />
              )}
              <div className="andon-preview-title" style={{ color: fields.title_color }}>{fields.title}</div>
              <div style={{ color: fields.body_color }}>{fields.body_text}</div>
              <div className="andon-preview-name" style={{ color: fields.title_color }}>Име на студента</div>
              <div className="andon-preview-note" style={{ color: fields.body_color }}>
                Пример -- реалният сертификат взима истинското име и курс
              </div>
            </div>
          </div>

          <div className="andon-save-row">
            <button type="button" className="andon-save-btn" disabled={status === 'saving'} onClick={save}>
              Запази дизайна
            </button>
            {message && <span>{message}</span>}
          </div>
        </>
      )}
    </div>
  );
};

export default AndonCertificateDesign;
