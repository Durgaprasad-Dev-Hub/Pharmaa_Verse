import { useEffect, useRef, useState } from 'react';
import { pharmacy } from '../services/pharmacy';
import Icon from './Icon';
import ThemeToggle from './ThemeToggle';

export function Brand({ href = '#top' }) {
  return <a className="brand" href={href} aria-label="Pharma Verse home">
    <img className="brand-mark" src="/brand.svg" alt="" width="38" height="38" />
    <span>Pharma <span className="brand-accent">Verse</span></span>
  </a>;
}

export default function Header({ onSearch, onProduct, open, user, count }) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const [scrolled, setScrolled] = useState(false);
  const input = useRef(null);
  const bar = useRef(null);

  useEffect(function () {
    function shortcut(event) {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (event.key === '/' && !typing && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        input.current.focus();
      }
    }
    function scroll() {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      bar.current.style.transform = 'scaleX(' + (height > 0 ? window.scrollY / height : 0) + ')';
      setScrolled(window.scrollY > 32);
    }
    document.addEventListener('keydown', shortcut);
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    scroll();
    return function () {
      document.removeEventListener('keydown', shortcut);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
    };
  }, []);

  useEffect(function () {
    if (!searchOpen || query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async function () {
      try {
        const result = await pharmacy.catalog({ search: query.trim(), limit: 5 }, controller.signal);
        setSuggestions(result.items);
      } catch {
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, 240);
    return function () { clearTimeout(timer); controller.abort(); };
  }, [query, searchOpen]);

  function select(product) {
    setSearchOpen(false);
    setIndex(-1);
    if (product) onProduct(product);
    else onSearch(query.trim());
    input.current.blur();
  }

  function keys(event) {
    if (event.key === 'Escape') {
      setSearchOpen(false);
      setIndex(-1);
    }
    if (event.key === 'ArrowDown' && suggestions.length) {
      event.preventDefault();
      setSearchOpen(true);
      setIndex(Math.min(index + 1, suggestions.length - 1));
    }
    if (event.key === 'ArrowUp' && suggestions.length) {
      event.preventDefault();
      setIndex(Math.max(index - 1, -1));
    }
  }

  const expanded = searchOpen && suggestions.length > 0;
  return <header className={scrolled ? 'site-header compressed' : 'site-header'}>
    <div ref={bar} className="progress-bar" />
    <div className="wrap header-layout">
      <Brand />
      <form className="site-search" role="search" onSubmit={event => { event.preventDefault(); select(expanded ? suggestions[index] : null); }}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}>
        <Icon name="search" size={18} />
        <input ref={input} type="search" placeholder="Search medicines or generic salts" aria-label="Search medicines or generic salts"
          role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls="suggestions"
          aria-activedescendant={expanded && index >= 0 ? 'suggestion-' + index : undefined}
          value={query} onFocus={() => setSearchOpen(true)} onKeyDown={keys}
          onChange={event => { setQuery(event.target.value); setSuggestions([]); setIndex(-1); setSearchOpen(true); }} />
        <kbd aria-hidden="true">/</kbd>
        <ul id="suggestions" role="listbox" aria-label="Medicine suggestions" className="suggestions" hidden={!expanded}>
          {suggestions.map((product, position) => <li key={product.id} role="option" id={'suggestion-' + position}
            aria-selected={position === index} onMouseDown={event => event.preventDefault()} onClick={() => select(product)}>
            <strong>{product.name}</strong><small>{product.salt}</small>
          </li>)}
        </ul>
      </form>
      <div className="header-actions">
        <button className="button outline header-upload" onClick={() => open('prescription')}><Icon name="upload" size={17} /> Upload prescription</button>
        <ThemeToggle />
        {user ? <button className="button outline small account-pill" onClick={() => open('account')} aria-label={'Account for ' + user.name}>
          <Icon name="user" size={16} />
          <span className="account-pill-label">{user.name}</span>
          <span className="badge role-badge">{user.role}</span>
        </button> : <button className="icon-button" onClick={() => open('account')} aria-label="Account"><Icon name="user" /></button>}
        <button className="icon-button cart-button" onClick={() => open('cart')} aria-label={'Cart, ' + count + ' items'}>
          <Icon name="bag" /><span key={count} className="cart-count">{count}</span>
        </button>
      </div>
    </div>
  </header>;
}
