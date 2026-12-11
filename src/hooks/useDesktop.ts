import { useEffect, useState } from 'react';

const QUERY = '(min-width: 960px)';

/** Da li je ekran dovoljno širok za raspored za računar (meni levo, više kolona). */
export function useDesktop(): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const fn = () => setOn(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return on;
}
