import { useEffect, useState } from 'react';

/** True below Tailwind's `lg` breakpoint (1024px): phones and small tablets use the 4-tab layout. */
const QUERY = '(max-width: 1023px)';

export function useIsMobile(): boolean {
  const get = () => { try { return window.matchMedia(QUERY).matches; } catch { return false; } };
  const [mobile, setMobile] = useState(get);
  useEffect(() => {
    let mq: MediaQueryList | null = null;
    try { mq = window.matchMedia(QUERY); } catch { return; }
    const on = () => setMobile(mq!.matches);
    mq.addEventListener?.('change', on);
    return () => mq?.removeEventListener?.('change', on);
  }, []);
  return mobile;
}
