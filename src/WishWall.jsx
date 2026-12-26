import { useCallback, useEffect, useRef, useState } from 'react';
import { palettes } from './content.js';

export default function WishWall({ endpoint, sentId }) {
  const [wishes, setWishes] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const request = useRef(null);
  const heading = useRef(null);

  const load = useCallback(async (before = null) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError('');
    setLoading(true);
    try {
      const url = new URL(endpoint, window.location.href);
      if (before) url.searchParams.set('before', before);
      const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!Array.isArray(data.wishes)) throw new Error();
      if (controller.signal.aborted) return;
      setWishes(previous => before ? [...previous, ...data.wishes] : data.wishes);
      setNext(data.next);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof TypeError || !failure.message ? 'โหลดจดหมายไม่ได้ ลองอีกครั้งนะ' : failure.message);
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
      if (request.current === controller) request.current = null;
    }
  }, [endpoint]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    void load();
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [load]);

  return (
    <section className="letter-wall mx-auto w-full max-w-5xl flex-1 px-4 pb-12 text-center sm:px-8" aria-labelledby="wall-title">
      <div className="wall-hero">
        <span className="scene-mark" aria-hidden="true">✧</span>
        <h1 id="wall-title" tabIndex={-1} ref={heading}>จดหมายใต้แสงดาว</h1>
        <p>ฝากคำอวยพรให้ Pixels แล้วอ่านจดหมายบนท้องฟ้าได้เลย</p>
        <div className="flex flex-wrap justify-center gap-3">
          <a className="btn-main" href="#write">เขียนคำอวยพร <span aria-hidden="true">✦</span></a>
        </div>
      </div>

      {sentId && <p className="wall-status" role="status">ฝากจดหมายของคุณแล้ว</p>}
      {!loading && !error && wishes.length === 0 && (
        <p className="wall-status">ท้องฟ้ายังว่างอยู่ มาเป็นคนแรกที่ฝากจดหมายกัน</p>
      )}
      {wishes.length > 0 && (
        <ul className="wall-paper-grid" aria-label="จดหมายอวยพรบนท้องฟ้า">
          {wishes.map((wish, index) => {
            const [paper, fold, ink] = palettes[wish.colour] ?? palettes.cream;
            return (
              <li key={wish.id} style={{ '--stagger': `${(index % 12) * 45}ms` }}>
                <article
                  className={`wall-paper ${wish.id === sentId ? 'wall-paper-new' : ''}`}
                  style={{ '--wish-paper': paper, '--wish-fold': fold, '--wish-ink': ink }}
                >
                  <header className="wall-paper-heading">
                    <span className="wall-paper-seal" aria-hidden="true">♥</span>
                    <h2>ถึง Pixels</h2>
                  </header>
                  <p className="wall-paper-message">{wish.message}</p>
                  <footer className="wall-paper-from">จาก {wish.name}</footer>
                </article>
              </li>
            );
          })}
        </ul>
      )}
      {loading && <p className="wall-status" role="status">กำลังโหลดจดหมาย…</p>}
      {error && (
        <div className="wall-status">
          <p role="alert">{error}</p>
          <button className="btn-quiet" type="button" onClick={() => load(next)}>ลองอีกครั้ง</button>
        </div>
      )}
      {next && !error && (
        <button className="btn-quiet mt-5" type="button" disabled={loading} onClick={() => load(next)}>ดูจดหมายเพิ่ม</button>
      )}

    </section>
  );
}
