import { useEffect, useRef } from 'react';

export default function useScrollReveal(delay = 0) {
  const ref = useRef(null);

  useEffect(function () {
    if (!window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const element = ref.current;
    if (!element || !element.animate) return;

    let animation;
    const observer = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      animation = element.animate(
        [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 450, delay: delay, fill: 'backwards', easing: 'cubic-bezier(.16, 1, .3, 1)' }
      );
      observer.disconnect();
    }, { threshold: 0.12 });
    observer.observe(element);

    return function () {
      observer.disconnect();
      if (animation) animation.cancel();
    };
  }, [delay]);

  return ref;
}
