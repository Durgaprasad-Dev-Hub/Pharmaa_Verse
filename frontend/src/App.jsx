import React, { useEffect, useState } from 'react';
import Header, { Brand } from './components/Header';
import Catalog, { Filters } from './components/Catalog';
import Dialog from './components/Dialog';
import Icon from './components/Icon';
import Portal from './components/Portal';
import useScrollReveal from './hooks/useScrollReveal';
import { Cart, ProductDetail, Uploader } from './components/Customer';
import { hasSession, pharmacy, signOut } from './services/pharmacy';

const initialFilters = { category: '', rx: '', form: '', availability: '', price: '', search: '', sort: 'name:asc', page: 1 };
const initialResult = { items: [], total: 0, page: 1, limit: 9 };

function readCart() {
  try {
    const storedCart = localStorage.getItem('pharma-verse-cart') || localStorage.getItem('sunkem-cart');
    return JSON.parse(storedCart) || [];
  }
  catch { return []; }
}

function scrollToCatalog() {
  document.getElementById('catalog').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

function goToLogin(destination, product) {
  const params = new URLSearchParams({ next: destination });
  if (product) {
    params.set('medicine', product.id);
  }
  window.location.assign('/login?' + params);
}

function Landing({ open }) {
  return <>
    <section className="hero-section">
      <div className="wrap hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> Pharmacy catalog</p>
          <h1>From shelf<br /><em>to care.</em></h1>
          <p className="hero-description">Find medicines by name or formulation, check batch availability, and manage your prescription orders in one place.</p>
          <div className="button-row hero-actions">
            <button className="button primary" onClick={scrollToCatalog}>Explore formulations <Icon name="arrow" size={17} /></button>
            <button className="button outline" onClick={() => open('prescription')}><Icon name="upload" size={17} /> Upload prescription</button>
          </div>
          <div className="hero-meta">
            <span><Icon name="box" size={17} /> Batch-tracked stock</span>
            <span><Icon name="shield" size={17} /> Pharmacist review</span>
          </div>
        </div>
        <figure className="hero-photo">
          <img src="/images/hero.webp" width="1100" height="850" fetchPriority="high" alt="Unbranded medicine carton, bottle and blister pack on a blue studio surface" />
          <figcaption>Illustrative packaging</figcaption>
        </figure>
      </div>
    </section>
    <section className="wrap quick-actions" aria-label="Quick actions">
      <QuickAction icon="grid" title="Browse by category" description="Find a therapeutic class" action={scrollToCatalog} delay={0} />
      <QuickAction icon="upload" title="Send a prescription" description="Upload a file for review" action={() => open('prescription')} delay={55} />
      <QuickAction icon="refill" title="Refill an order" description="Start from your order history" action={() => open('account', 'orders')} delay={110} />
    </section>
  </>;
}

function QuickAction({ icon, title, description, action, delay }) {
  const reveal = useScrollReveal(delay);
  return <button className="quick-action" onClick={action} ref={reveal}>
    <span className="quick-icon"><Icon name={icon} size={22} /></span>
    <span><strong>{title}</strong><small>{description}</small></span>
    <Icon name="arrowUp" size={17} />
  </button>;
}

export default function App() {
  const [filters, setFilters] = useState(initialFilters);
  const [result, setResult] = useState(initialResult);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [modal, setModal] = useState(null);
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState(readCart);
  const [notice, setNotice] = useState('');
  const [placed, setPlaced] = useState(null);

  useEffect(function () {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = setTimeout(async function () {
      const [sort, direction] = filters.sort.split(':');
      try {
        const data = await pharmacy.catalog({
          search: filters.search, category: filters.category, rx: filters.rx, form: filters.form,
          availability: filters.availability, maxPrice: Number(filters.price) > 0 ? Math.round(Number(filters.price) * 100) : '',
          sort, direction, page: filters.page, limit: 9
        }, controller.signal);
        if (!controller.signal.aborted) {
          setResult(data);
          setLoading(false);
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setResult(initialResult);
          setError(failure.message);
          setLoading(false);
        }
      }
    }, 100);
    return function () { clearTimeout(timer); controller.abort(); };
  }, [filters, version]);

  useEffect(function () {
    if (!hasSession()) return;
    async function restoreSession() {
      try {
        const activeUser = await pharmacy.session();
        setUser(activeUser);
      } catch (failure) {
        if (failure.status === 401) signOut();
        return;
      }
      const url = new URL(window.location.href);
      const destination = url.searchParams.get('open');
      if (!destination) return;
      const medicineId = url.searchParams.get('medicine');
      url.searchParams.delete('open');
      url.searchParams.delete('medicine');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      if (['account', 'cart'].includes(destination)) {
        setModal({ name: destination, data: null });
      }
      if (destination === 'prescription') {
        let product = null;
        if (medicineId) {
          try {
            product = await pharmacy.medicine(medicineId);
          } catch {
            // The uploader can still show the current list of prescription medicines.
          }
        }
        setModal({ name: 'prescription', data: product });
      }
    }
    restoreSession();
  }, []);

  useEffect(function () {
    localStorage.setItem('pharma-verse-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(function () {
    if (notice) {
      const timer = setTimeout(() => setNotice(''), 3200);
      return () => clearTimeout(timer);
    }
  }, [notice]);

  function change(name, value) {
    setFilters(current => ({ ...current, page: 1, [name]: value }));
  }

  function open(name, data = null) {
    if (!user && name === 'account') {
      goToLogin('account');
      return;
    }
    if (!user && name === 'prescription') {
      goToLogin('prescription', data);
      return;
    }
    setModal(name ? { name, data } : null);
    if (!name) setVersion(current => current + 1);
  }

  function logout() {
    signOut();
    window.location.replace('/login');
  }

  function productDetail(product) {
    open('product', product);
  }

  function add(product) {
    if (!product.stock) return;
    const existing = cart.find(item => item.product.id === product.id);
    if (existing && existing.quantity >= Math.min(product.stock, 100)) {
      setNotice('The available quantity is already in your cart.');
      return;
    }
    if (existing) setCart(cart.map(item => item === existing ? { product, quantity: item.quantity + 1 } : item));
    else setCart([...cart, { product, quantity: 1 }]);
    if (modal?.name === 'product') open('cart');
    else setNotice(product.name + ' added to your cart.');
  }

  function update(id, quantity) {
    if (!quantity) setCart(cart.filter(item => item.product.id !== id));
    else setCart(cart.map(item => item.product.id === id ? { ...item, quantity } : item));
  }

  async function refill(lines) {
    const amounts = new Map();
    for (const item of lines) amounts.set(item.medicineId, (amounts.get(item.medicineId) || 0) + item.quantity);
    const next = [...cart];
    let adjusted = false;
    let available = false;
    for (const [id, quantity] of amounts) {
      const product = await pharmacy.medicine(id);
      if (!product.stock) {
        adjusted = true;
        continue;
      }
      available = true;
      const index = next.findIndex(item => item.product.id === id);
      const requested = (next[index]?.quantity || 0) + quantity;
      const allowed = Math.min(requested, product.stock, 100);
      if (allowed !== requested) adjusted = true;
      const item = { product, quantity: allowed };
      if (index >= 0) next[index] = item;
      else next.push(item);
    }
    if (!available) throw new Error('The medicines in this order are currently out of stock.');
    setCart(next);
    open('cart', adjusted ? 'Refill quantities were adjusted to current stock.' : 'Refill added to your cart.');
  }

  function onPlaced(order) {
    setCart([]);
    setPlaced(order);
    open('confirmation');
    setVersion(version + 1);
  }

  let content;
  let title;
  if (modal?.name === 'product') {
    title = modal.data.name;
    content = <ProductDetail product={modal.data} add={add} open={open} />;
  } else if (modal?.name === 'filters') {
    title = 'Catalog filters';
    content = <><Filters filters={filters} onChange={change} reset={() => setFilters(initialFilters)} />
      <button className="button primary filter-done" onClick={() => open(null)}>Show results</button></>;
  } else if (modal?.name === 'account') {
    title = user && user.role !== 'customer' ? 'Pharmacy workspace' : 'Your account';
    content = <Portal key={modal.data || 'account'} user={user} initial={modal.data} refill={refill} logout={logout} />;
  } else if (modal?.name === 'cart') {
    title = 'Your cart';
    content = <>{modal.data && <p className="notice" role="status">{modal.data}</p>}
      <Cart items={cart} update={update} user={user} open={open} placed={onPlaced} onSignIn={() => goToLogin('cart')} /></>;
  } else if (modal?.name === 'prescription') {
    title = 'Upload prescription';
    if (user.role !== 'customer') content = <p>Customer accounts can upload prescriptions. Open your pharmacy workspace to review them.</p>;
    else content = <Uploader product={modal.data} done={() => open('account', 'prescriptions')} />;
  } else if (modal?.name === 'confirmation') {
    title = 'Order placed';
    content = <div className="dialog-form"><p className="notice success">Demo order <strong>{placed.id.slice(0, 8).toUpperCase()}</strong> is in your order history.</p>
      <button className="button primary" onClick={() => open('account', 'orders')}>View orders</button></div>;
  }

  return <>
    <a className="skip-link" href="#catalog">Skip to medicine catalog</a>
    <div id="top" />
    <Header user={user} count={cart.reduce((sum, item) => sum + item.quantity, 0)} open={open}
      onProduct={productDetail} onSearch={query => { change('search', query); scrollToCatalog(); }} />
    <main>
      <Landing open={open} />
      <Catalog result={result} loading={loading} error={error} filters={filters} change={change} open={open}
        reset={() => setFilters(initialFilters)} onProduct={productDetail} add={add} reload={() => setVersion(version + 1)} />
    </main>
    <footer className="site-footer"><div className="wrap footer-content"><Brand />
      <p>AIML 2B · LG 10 · Pharmacy stock and prescription orders</p>
      <span>Course demonstration</span>
    </div></footer>
    <div aria-live="polite" className={notice ? 'toast visible' : 'toast'}>{notice}</div>
    {modal && <Dialog key={modal.name} title={title}
      drawer={['cart', 'filters', 'prescription'].includes(modal.name)}
      workspace={modal.name === 'account'}
      onClose={() => open(null)}>{content}</Dialog>}
  </>;
}
