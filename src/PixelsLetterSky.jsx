import { useCallback, useEffect, useState } from 'react';
import FanWishForm from './FanWishForm.jsx';
import MusicToggle from './MusicToggle.jsx';
import ProjectorSky from './ProjectorSky.jsx';
import WishWall from './WishWall.jsx';

function currentPage() {
  if (window.location.hash === '#wall') return 'wall';
  if (window.location.hash === '#screen') return 'screen';
  if (window.location.hash === '#write') return 'write';
  return 'wall';
}

export default function PixelsLetterSky({ endpoint = '/api/wishes' }) {
  const [page, setPage] = useState(currentPage);
  const [sentId, setSentId] = useState(null);

  useEffect(() => {
    function changePage() {
      setPage(currentPage());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', changePage);
    return () => window.removeEventListener('hashchange', changePage);
  }, []);

  const showWall = useCallback(id => {
    setSentId(id);
    window.location.hash = 'wall';
  }, []);

  return (
    <main className={`sky-app flex min-h-svh flex-col phase-${page === 'write' ? 'fan' : 'wall'}`}>
      <div className="scenery" aria-hidden="true" />
      <div className="sky-grain" aria-hidden="true" />
      {page !== 'screen' && (
        <header className="relative mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-9 sm:py-8">
          <span className="wordmark flex items-center gap-2"><span aria-hidden="true">✦</span> Pixels Wish Journey</span>
          <MusicToggle />
        </header>
      )}
      {page === 'write' && <FanWishForm endpoint={endpoint} onSent={showWall} />}
      {page === 'wall' && <WishWall endpoint={endpoint} sentId={sentId} />}
      {page === 'screen' && <ProjectorSky endpoint={endpoint} />}
    </main>
  );
}
