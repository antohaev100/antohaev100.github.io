import { useEffect, useRef } from 'react';

export function AdBanner() {
  const pushedRef = useRef(false);
  const client = __ADSENSE_CLIENT__;
  const slot = __ADSENSE_SLOT__;

  useEffect(() => {
    if (!client || !slot || pushedRef.current) {
      return;
    }
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // Ignore AdSense initialization errors (e.g., ad blockers)
    }
  }, [client, slot]);

  if (!client || !slot) {
    return null;
  }

  return (
    <aside aria-label="Advertisement" className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-6">
      <div className="bg-white border border-slate-200 rounded-lg p-2 text-center overflow-hidden">
        <ins
          className="adsbygoogle"
          style={{ display: 'block' }}
          data-ad-client={client}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
