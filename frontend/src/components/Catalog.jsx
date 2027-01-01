import React from 'react';
import useScrollReveal from '../hooks/useScrollReveal';
import { money } from '../services/pharmacy';
import Icon from './Icon';

export const categories = ['Pain relief', 'Allergy', 'Digestive care', 'Vitamins', 'Respiratory', 'Anti-infectives'];
export const forms = ['Tablet', 'Capsule', 'Syrup', 'Sachet', 'Spray'];

export function Filters({ filters, onChange, reset }) {
  return <div className="filters">
    <div className="filter-title"><strong><Icon name="filter" size={17} /> Filters</strong><button className="text-button" onClick={reset}>Reset</button></div>
    <fieldset>
      <legend>Therapeutic class</legend>
      {['All classes', ...categories].map((category, index) => {
        const value = index === 0 ? '' : category;
        return <label className="radio-line" key={category}><input type="radio" name="class" checked={filters.category === value}
          onChange={() => onChange('category', value)} />{category}</label>;
      })}
    </fieldset>
    <label>Prescription type
      <select value={filters.rx} onChange={event => onChange('rx', event.target.value)}>
        <option value="">All medicines</option><option value="false">Over the counter</option><option value="true">Prescription required</option>
      </select>
    </label>
    <label>Dosage form
      <select value={filters.form} onChange={event => onChange('form', event.target.value)}>
        <option value="">All forms</option>{forms.map(form => <option key={form}>{form}</option>)}
      </select>
    </label>
    <label>Availability
      <select value={filters.availability} onChange={event => onChange('availability', event.target.value)}>
        <option value="">Any availability</option><option value="in">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option>
      </select>
    </label>
    <label>Maximum price (₹)
      <input type="number" min="1" max="100000" step="1" placeholder="No limit" value={filters.price}
        onChange={event => onChange('price', event.target.value)} />
    </label>
  </div>;
}

export function Status({ product }) {
  let stock = 'In stock';
  let type = 'success';
  if (product.stock === 0) { stock = 'Out of stock'; type = 'danger'; }
  else if (product.stock <= product.lowStock) { stock = 'Low stock'; type = 'warning'; }
  return <span className="badges">
    {product.prescriptionRequired && <span className="badge rx">Rx required</span>}
    <span className={'badge ' + type}><span className="status-dot" />{stock}</span>
  </span>;
}

export function ProductImage({ product }) {
  let file = 'tablet';
  if (['Syrup', 'Spray'].includes(product.form) || product.category === 'Allergy') file = 'bottle';
  else if (product.form === 'Capsule' || product.category === 'Vitamins') file = 'vitamin';
  return <img src={'/images/' + file + '.webp'} alt="" width="480" height="340" loading="lazy" />;
}

function ProductCard({ product, index, onProduct, add }) {
  const card = useScrollReveal((index % 3) * 50);

  return <article className="product-card" ref={card}>
    <button className="product-photo" onClick={() => onProduct(product)} aria-label={'Quick view ' + product.name}>
      <ProductImage product={product} />
      <Status product={product} />
    </button>
    <div className="product-body">
      <h3><button className="product-name" onClick={() => onProduct(product)}>{product.name}</button></h3>
      <p>{product.salt}</p>
      <div className="product-price"><strong className="mono">{money(product.price)}</strong>
        <button className="button small outline" onClick={() => add(product)} disabled={!product.stock} aria-label={'Add ' + product.name + ' to cart'}>
          <Icon name="plus" size={15} /> Add
        </button>
      </div>
    </div>
  </article>;
}

export default function Catalog({ result, loading, error, filters, change, reset, open, onProduct, add, reload }) {
  const heading = useScrollReveal();
  function go(page) {
    change('page', page);
    document.getElementById('catalog').scrollIntoView({ behavior: 'instant' });
  }
  const lastPage = Math.max(1, Math.ceil(result.total / result.limit));
  return <section className="wrap catalog" id="catalog" aria-labelledby="catalog-title">
    <div className="catalog-heading" ref={heading}>
      <div><h2 id="catalog-title">Medicine catalog</h2><p>Browse by therapeutic class, salt or availability.</p></div>
      <div className="catalog-controls">
        <button className="button outline mobile-filters" onClick={() => open('filters')}><Icon name="filter" /> Filters</button>
        <label className="sort-label">Sort by
          <select value={filters.sort} onChange={event => change('sort', event.target.value)}>
            <option value="name:asc">Name A–Z</option><option value="price:asc">Price low to high</option>
            <option value="price:desc">Price high to low</option><option value="expiry:asc">Earliest expiry</option>
          </select>
        </label>
      </div>
    </div>
    <div className="catalog-layout">
      <aside className="desktop-filters" aria-label="Catalog filters"><Filters filters={filters} onChange={change} reset={reset} /></aside>
      <div aria-busy={loading}>
        <div className="result-line">
          <span role="status">{loading ? 'Loading medicines…' : result.total + (result.total === 1 ? ' medicine' : ' medicines')}</span>
          {filters.search && <button className="search-chip" onClick={() => change('search', '')}>{filters.search}<Icon name="close" size={14} /></button>}
        </div>
        {error && <div className="empty-state"><p className="error" role="alert">{error}</p><button className="button outline" onClick={reload}>Try again</button></div>}
        {!error && !loading && result.items.length === 0 && <div className="empty-state"><h3>No medicines found</h3><p>Try a different search or reset the filters.</p><button className="button outline" onClick={reset}>Reset filters</button></div>}
        {!error && <div className="product-grid">
          {loading ? [1, 2, 3].map(key => <div key={key} className="skeleton" aria-hidden="true" />)
            : result.items.map((product, index) => <ProductCard key={product.id} index={index} product={product} onProduct={onProduct} add={add} />)}
        </div>}
        {!loading && !error && lastPage > 1 && <nav className="pagination" aria-label="Catalog pages">
          <button className="button outline small" disabled={filters.page <= 1} onClick={() => go(filters.page - 1)}>Previous</button>
          <span>Page {filters.page} of {lastPage}</span>
          <button className="button outline small" disabled={filters.page >= lastPage} onClick={() => go(filters.page + 1)}>Next</button>
        </nav>}
      </div>
    </div>
  </section>;
}
