import { useEffect, useEffectEvent, useState } from 'react';
import QRCode from 'qrcode';
import { palettes } from './content.js';
import Envelope from './Envelope.jsx';

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('th') : null;

function excerpt(text) {
  const clean = text.replace(/\s+/g, ' ');
  const characters = segmenter ? Array.from(segmenter.segment(clean), item => item.segment) : [...clean];
  return characters.length > 170 ? characters.slice(0, 170).join('').trimEnd() + '…' : clean;
}

export default function ProjectorSky({ endpoint }) {
  const [feed, setFeed] = useState({ envelopes: [], highlights: [] });
  const [status, setStatus] = useState('loading');
  const [selected, setSelected] = useState(null);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [notice, setNotice] = useState('');
  const [qr, setQr] = useState('');
  const [writeUrl] = useState(() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = 'write';
    return url.href;
  });

  const current = feed.highlights.find(wish => wish.id === selected) ?? feed.highlights[0];
  const count = feed.highlights.length;
  const position = feed.highlights.findIndex(wish => wish.id === current?.id);
  const canRotate = !hidden && count > 1;

  function next() {
    setSelected(feed.highlights[(position + 1) % count]?.id);
  }

  const rotate = useEffectEvent(() => next());
  useEffect(() => {
    if (!canRotate || paused) return;
    const timeout = window.setTimeout(rotate, 12000);
    return () => window.clearTimeout(timeout);
  }, [canRotate, current?.id, paused]);

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(writeUrl, { width: 480, margin: 4 }).then(value => {
      if (mounted) setQr(value);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [writeUrl]);

  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    const url = new URL(endpoint, window.location.href);
    url.searchParams.set('view', 'screen');

    async function refresh() {
      if (busy || controller.signal.aborted) return;
      busy = true;
      try {
        const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!response.ok || !Array.isArray(data.envelopes) || !Array.isArray(data.highlights)) throw new Error();
        if (controller.signal.aborted) return;
        setFeed(data);
        setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      } finally {
        busy = false;
      }
    }
    void refresh();
    const poll = window.setInterval(refresh, 10000);
    return () => {
      controller.abort();
      window.clearInterval(poll);
    };
  }, [endpoint]);

  async function fullscreen() {
    setNotice('');
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setNotice('เบราว์เซอร์เปิดเต็มจอไม่ได้');
    }
  }

  const shown = !hidden && current;
  const palette = palettes[current?.colour] ?? palettes.cream;

  return (
    <section className="event-screen stage-screen mx-auto grid w-full max-w-7xl flex-1 gap-6 px-4 py-7 sm:px-8" aria-labelledby="screen-title">
      <header className="stage-header">
        <div>
          <h1 id="screen-title">จดหมายใต้แสงดาว</h1>
          <p>ฝากคำอวยพรให้ Pixels แล้วอ่านจดหมายบนท้องฟ้าได้เลย</p>
        </div>
        <div className="stage-nav">
          <a className="btn-quiet" href="#wall">จดหมายอวยพรทั้งหมด</a>
          {document.fullscreenEnabled && <button className="btn-quiet" type="button" onClick={fullscreen}>เต็มจอ</button>}
        </div>
      </header>

      <div className="event-screen-content stage-content">
        <div className="stage-main">
          <div className="stage-spotlight">
            {shown ? (
              <article key={current.id} className="stage-paper" style={{ '--stage-paper': palette[0], '--stage-ink': palette[2] }}>
                <span className="stage-star" aria-hidden="true">✦</span>
                <h2>ถึง Pixels</h2>
                <blockquote>{excerpt(current.message)}</blockquote>
              </article>
            ) : (
              <div className="stage-await">
                <Envelope colour="cream" />
                <h2>{hidden ? 'ท้องฟ้าจดหมาย' : 'ฝากคำอวยพรถึง Pixels'}</h2>
                <p>{hidden ? 'ซองคำอวยพรจะยังลอยอยู่บนท้องฟ้า' : 'สแกน QR หรือกดเขียนคำอวยพรเพื่อเพิ่มซองของคุณ'}</p>
              </div>
            )}
          </div>
          {feed.envelopes.length > 0 && (
            <ul className="stage-envelopes" aria-label="ซองคำอวยพรล่าสุด">
              {feed.envelopes.map(wish => <li key={wish.id}><Envelope colour={wish.colour} /></li>)}
            </ul>
          )}
          <div className="stage-tools">
            {canRotate && (
              <>
                <button className="btn-quiet" type="button" onClick={next}>ข้อความถัดไป</button>
                <button className="btn-quiet" type="button" onClick={() => setPaused(value => !value)}>{paused ? 'เล่นต่อ' : 'หยุดสลับ'}</button>
              </>
            )}
            {count > 0 && (
              <button className="btn-quiet" type="button" onClick={() => setHidden(value => !value)}>
                {hidden ? 'แสดงข้อความ' : 'ซ่อนข้อความ'}
              </button>
            )}
          </div>
          {status === 'loading' && <p className="stage-notice" role="status">กำลังโหลดจดหมาย…</p>}
          {status === 'error' && <p className="stage-notice" role="status">กำลังเชื่อมต่อใหม่…</p>}
          {notice && <p className="stage-notice" role="status">{notice}</p>}
        </div>

        <aside className="stage-side">
          {qr && (
            <div className="event-qr stage-qr">
              <img src={qr} width="480" height="480" alt="QR สำหรับเปิดหน้าเขียนคำอวยพรให้ Pixels" />
              <p>สแกนเพื่อเขียนถึง Pixels</p>
            </div>
          )}
          <a className="btn-main stage-write" href="#write">เขียนคำอวยพร <span aria-hidden="true">✦</span></a>
        </aside>
      </div>
    </section>
  );
}
