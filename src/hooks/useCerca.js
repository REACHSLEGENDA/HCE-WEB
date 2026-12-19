import { useEffect, useRef, useState } from 'react';

// true cuando el elemento se acerca a la vista (una sola vez). Sirve para pedir
// fotos que entran por el costado: con carga diferida normal llegarían vacías.
export function useCerca(margen = '800px') {
  const ref = useRef(null);
  const [cerca, setCerca] = useState(() => typeof window === 'undefined' || !('IntersectionObserver' in window));
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setCerca(true); io.disconnect(); } }, { rootMargin: margen });
    io.observe(el);
    return () => io.disconnect();
  }, [margen]);
  return [ref, cerca];
}
