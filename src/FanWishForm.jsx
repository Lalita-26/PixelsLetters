import { useEffect, useRef, useState } from 'react';
import Envelope from './Envelope.jsx';
import { colourLabels, palettes } from './content.js';
import { anonymousSender, deliverWish, newWishId } from './wish-delivery.js';

const NAME_LIMIT = 40;
const MESSAGE_LIMIT = 800;
const initialDraft = { name: '', message: '', colour: 'peach' };

export default function FanWishForm({ endpoint, onSent }) {
  const [draft, setDraft] = useState(initialDraft);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');
  const attempt = useRef(null);
  const busy = useRef(false);
  const messageField = useRef(null);
  const heading = useRef(null);
  const successHeading = useRef(null);

  useEffect(() => {
    if (!sent) {
      heading.current?.focus();
      return;
    }
    successHeading.current?.focus();
    const timer = setTimeout(() => onSent(sent), 2200);
    return () => clearTimeout(timer);
  }, [sent, onSent]);

  function update(event) {
    const { name, type, checked, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: type === 'checkbox' ? checked : value }));
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;

    const name = draft.name.trim();
    const message = draft.message.trim();
    if (!message) {
      setError('เขียนคำอวยพรให้ Pixels ก่อนส่งนะ');
      messageField.current?.focus();
      return;
    }

    busy.current = true;
    setSending(true);
    setError('');
    try {
      const wish = { ...draft, name, message };
      const signature = JSON.stringify(wish);
      const id = attempt.current?.signature === signature
        ? attempt.current.id
        : newWishId();
      attempt.current = { signature, id };
      await deliverWish(endpoint, { ...wish, id });
      setSent(id);
    } catch (failure) {
      setError(failure instanceof TypeError ? 'เชื่อมต่อไม่ได้ ลองส่งจดหมายอีกครั้งนะ' : failure.message);
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  if (sent) {
    return (
      <section className="scene-copy fan-success flex flex-1 flex-col items-center justify-center text-center" aria-labelledby="fan-success-title">
        <Envelope colour={draft.colour} />
        <h1 id="fan-success-title" ref={successHeading} tabIndex={-1}>ฝากจดหมายแล้ว</h1>
        <p>ซองของคุณกำลังเดินทางขึ้นท้องฟ้า</p>
        <button type="button" className="btn-main" onClick={() => onSent(sent)}>กลับไปดูซองจดหมาย</button>
      </section>
    );
  }

  const [paper, fold, ink] = palettes[draft.colour];

  return (
    <section className="fan-scene mx-auto w-full max-w-5xl px-4 pb-10 sm:px-8" aria-labelledby="fan-title">
      <div className="fan-heading">
        <h1 id="fan-title" ref={heading} tabIndex={-1}>เขียนจดหมายถึง Pixels</h1>
        <p>เลือกสีซองที่ชอบ แล้วฝากคำอวยพรไว้บนท้องฟ้า</p>
        {!sending && <a className="btn-quiet event-all-link" href="#wall">จดหมายอวยพรทั้งหมด</a>}
      </div>
      <div className="fan-layout grid gap-5 md:gap-7">
        <form className="fan-form" onSubmit={submit} aria-busy={sending}>
          <fieldset className="fan-fields" disabled={sending}>
            <label className="fan-field">
              <span>ชื่อเล่น <small>ไม่บังคับ</small></span>
              <input name="name" value={draft.name} maxLength={NAME_LIMIT} onChange={update} placeholder={anonymousSender} />
            </label>
            <div className="fan-field">
              <label htmlFor="fan-message">คำอวยพร</label>
              <textarea id="fan-message" ref={messageField} name="message" value={draft.message} onChange={update}
                maxLength={MESSAGE_LIMIT} rows={5} required placeholder="ถึง Pixels, ขอให้…"
                aria-describedby="wish-count" />
              <small className="fan-count" id="wish-count">{draft.message.length} / {MESSAGE_LIMIT} ตัวอักษร</small>
            </div>
            <fieldset className="fan-colours">
              <legend>สีซองจดหมาย</legend>
              <div className="fan-colour-grid">
                {Object.entries(colourLabels).map(([colour, label]) => (
                  <label className="fan-colour" key={colour}>
                    <input type="radio" name="colour" value={colour} checked={draft.colour === colour} onChange={update} />
                    <span className="fan-colour-label">
                      <span className="fan-swatch" style={{ background: palettes[colour][0] }} aria-hidden="true" />
                      {label}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </fieldset>
          {error && <p className="fan-error" role="alert">{error}</p>}
          <button className="btn-main fan-send" disabled={sending} type="submit">
            {sending ? 'กำลังฝากจดหมาย…' : 'ฝากจดหมายบนท้องฟ้า'}
          </button>
        </form>

        <aside className="fan-preview" aria-labelledby="fan-preview-title" style={{ '--preview-paper': paper, '--preview-fold': fold, '--preview-ink': ink }}>
          <h2 id="fan-preview-title">ตัวอย่างจดหมาย</h2>
          <div className="fan-preview-envelope"><Envelope colour={draft.colour} /></div>
          <div className="fan-preview-card">
            <p className="fan-preview-to">ถึง Pixels</p>
            <p className="fan-preview-message">{draft.message.trim() || 'คำอวยพรของคุณจะปรากฏตรงนี้'}</p>
            <p className="fan-preview-from">จาก {draft.name.trim() || anonymousSender}</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
