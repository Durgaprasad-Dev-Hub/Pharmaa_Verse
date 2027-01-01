import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

export default function ThemeToggle() {
  const root = document.documentElement;
  const [theme, setTheme] = useState(root.dataset.theme);
  const themeAnimating = useRef(false);

  useEffect(function () {
    const media = matchMedia('(prefers-color-scheme: dark)');
    function sync() {
      if (!localStorage.getItem('pharma-verse-theme') && !localStorage.getItem('sunkem-theme')) {
        const next = media.matches ? 'dark' : 'light';
        root.dataset.theme = next;
        setTheme(next);
      }
    }
    media.addEventListener('change', sync);
    return function () { media.removeEventListener('change', sync); };
  }, [root]);

  function changeTheme(event) {
    if (themeAnimating.current) return;
    const next = theme === 'dark' ? 'light' : 'dark';
    function apply() {
      root.dataset.theme = next;
      localStorage.setItem('pharma-verse-theme', next);
      setTheme(next);
    }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      apply();
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.detail ? event.clientX : box.x + box.width / 2;
    const y = event.detail ? event.clientY : box.y + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    themeAnimating.current = true;
    root.classList.add('theme-wipe');
    const transition = document.startViewTransition(apply);
    transition.ready.then(function () {
      root.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 700, easing: 'cubic-bezier(.32, .62, .33, 1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(function () {});
    transition.finished.then(finish, finish);

    function finish() {
      root.classList.remove('theme-wipe');
      themeAnimating.current = false;
    }
  }

  return <button type="button" className="icon-button theme-toggle" onClick={changeTheme}
    aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}>
    <span className={theme === 'dark' ? 'theme-icon active' : 'theme-icon'}><Icon name="sun" /></span>
    <span className={theme === 'light' ? 'theme-icon active' : 'theme-icon'}><Icon name="moon" /></span>
  </button>;
}
