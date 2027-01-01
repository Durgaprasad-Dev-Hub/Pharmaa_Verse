import React, { useEffect, useState } from 'react';
import { pharmacy, money } from '../services/pharmacy';
import { ProductImage, Status } from './Catalog';
import Icon from './Icon';

export function ProductDetail({ product, add, open }) {
  return <div className="product-detail">
    <div className="detail-photo"><ProductImage product={product} /></div>
    <div className="detail-overview"><p>{product.salt}</p><Status product={product} /></div>
    <details open><summary>Formulation and availability</summary>
      <dl><div><dt>Therapeutic class</dt><dd>{product.category}</dd></div>
        <div><dt>Dosage form</dt><dd>{product.form}</dd></div>
        <div><dt>Available packs</dt><dd className="mono">{product.stock}</dd></div>
        <div><dt>Earliest batch expiry</dt><dd className="mono">{product.expiry || 'Unavailable'}</dd></div></dl>
    </details>
    <details><summary>Prescription and storage information</summary>
      <p>{product.prescriptionRequired ? 'A pharmacist must approve a prescription for this item before checkout.' : 'A prescription is not required in this demo catalog.'} Refer to the product packaging for storage information.</p>
    </details>
    <div className="product-price">
      <strong className="mono">{money(product.price)}</strong>
      <button className="button primary" disabled={!product.stock} onClick={() => add(product)}><Icon name="plus" /> Add to cart</button>
    </div>
    {product.prescriptionRequired && <button className="button outline" onClick={() => open('prescription', product)}>Upload prescription</button>}
  </div>;
}

export function Uploader({ product, done }) {
  const [options, setOptions] = useState([]);
  const [medicineId, setMedicineId] = useState(product?.id || '');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(function () {
    const controller = new AbortController();
    async function load() {
      try {
        const medicines = [];
        let page = 1;
        let result;
        do {
          result = await pharmacy.catalog({ rx: 'true', limit: 100, page }, controller.signal);
          medicines.push(...result.items);
          page++;
        } while (medicines.length < result.total && result.items.length);
        setOptions(medicines);
      } catch (failure) {
        if (!controller.signal.aborted) setLoadError(failure.message);
      }
    }
    load();
    return () => controller.abort();
  }, []);

  useEffect(function () {
    if (!file || file.type === 'application/pdf') {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(next) {
    if (!next) return;
    if (!['image/png', 'image/jpeg', 'application/pdf'].includes(next.type) || next.size > 2 * 1024 * 1024 || !next.size) {
      setFile(null);
      setError('Choose a PDF, JPG or PNG file up to 2 MB.');
      return;
    }
    setError('');
    setFile(next);
  }

  async function submit(event) {
    event.preventDefault();
    if (!medicineId || !file) {
      setError('Choose a medicine and a file first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const fileData = await new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = () => reject(new Error('The selected file could not be read.'));
        reader.readAsDataURL(file);
      });
      await pharmacy.save('prescriptions', null, { medicineId, fileName: file.name, fileType: file.type, fileData });
      setSent(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="dialog-form" onSubmit={submit}>
    <ol className="steps" aria-label="Prescription progress">
      <li className={!sent ? 'current' : 'complete'}>1. Upload</li><li className={sent ? 'current' : ''}>2. Review</li><li>3. Decision</li>
    </ol>
    {sent ? <><p role="status">Prescription uploaded. A pharmacist can now review it.</p>
      <button className="button primary" type="button" onClick={done}>View prescriptions</button></> : <>
      <label>Medicine<select required value={medicineId} onChange={event => setMedicineId(event.target.value)}>
        <option value="">Choose a prescription medicine</option>
        {options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <div className={dragging ? 'drop-zone dragging' : 'drop-zone'} onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files[0]); }}>
        <Icon name="upload" size={24} />
        <label>Choose a file or drag it here<input type="file" accept="application/pdf,image/png,image/jpeg" onChange={event => choose(event.target.files[0])} /></label>
        <small>PDF, JPG or PNG · Up to 2 MB</small>
      </div>
      {file && <div className="file-preview">{preview && <img src={preview} alt="Selected prescription preview" />}<span>{file.name}</span></div>}
      {(error || loadError) && <p className="error" role="alert">{error || loadError}</p>}
      <button className="button primary" disabled={busy || Boolean(loadError)}>{busy ? 'Uploading…' : 'Submit for review'}</button>
    </>}
  </form>;
}

export function Cart({ items, update, user, open, placed, onSignIn }) {
  const [prescriptions, setPrescriptions] = useState([]);
  const [selected, setSelected] = useState({});
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  let total = 0;
  for (const item of items) total += item.product.price * item.quantity;

  useEffect(function () {
    if (user?.role !== 'customer') return;
    const controller = new AbortController();
    pharmacy.list('prescriptions', controller.signal).then(setPrescriptions).catch(function (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [user]);

  function editQuantity(id, quantity) {
    setRequestId(crypto.randomUUID());
    update(id, quantity);
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const order = await pharmacy.save('orders', null, {
        note, requestId, items: items.map(item => ({
          medicineId: item.product.id, quantity: item.quantity, prescriptionId: selected[item.product.id]
        }))
      });
      placed(order);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  if (!items.length) return <div className="empty-state"><Icon name="bag" size={32} /><h3>Your cart is empty</h3><p>Add medicines from the catalog to start an order.</p><button className="button outline" onClick={() => open(null)}>Continue browsing</button></div>;
  const customer = user?.role === 'customer';
  return <form className="dialog-form" onSubmit={submit}>
    {items.map(({ product, quantity }) => <div key={product.id} className="cart-line">
      <div className="row-between"><div><strong>{product.name}</strong><p>{product.salt}</p></div><b className="mono">{money(product.price * quantity)}</b></div>
      <div className="row-between">
        <div className="quantity">
          <button type="button" disabled={quantity === 1 || busy} onClick={() => editQuantity(product.id, quantity - 1)} aria-label={'Decrease ' + product.name}><Icon name="minus" size={16} /></button>
          <span className="mono" key={quantity}>{quantity}</span>
          <button type="button" disabled={quantity >= Math.min(product.stock, 100) || busy} onClick={() => editQuantity(product.id, quantity + 1)} aria-label={'Increase ' + product.name}><Icon name="plus" size={16} /></button>
        </div>
        <button className="text-button" type="button" disabled={busy} onClick={() => editQuantity(product.id, 0)}>Remove</button>
      </div>
      {customer && product.prescriptionRequired && <label>Approved prescription
        <select required value={selected[product.id] || ''} onChange={event => {
          setRequestId(crypto.randomUUID());
          setSelected({ ...selected, [product.id]: event.target.value });
        }}>
          <option value="">Select an approved prescription</option>
          {prescriptions.filter(row => row.status === 'approved' && row.medicineId === product.id)
            .map(row => <option key={row.id} value={row.id}>{row.fileName}</option>)}
        </select>
        <button type="button" className="text-button" onClick={() => open('prescription', product)}>Upload prescription</button>
      </label>}
    </div>)}
    <div className="row-between checkout-total"><strong>Total</strong><strong className="mono">{money(total)}</strong></div>
    {error && <p className="error" role="alert">{error}</p>}
    {customer ? <>
      <label>Order note <small>(optional)</small><textarea maxLength={220} value={note} onChange={event => { setNote(event.target.value); setRequestId(crypto.randomUUID()); }} /></label>
      <button className="button primary" disabled={busy}>{busy ? 'Placing order…' : 'Place demo order'}</button>
    </> : <>{user ? <p>Sign in with a customer account to place an order.</p> :
      <button className="button primary" type="button" onClick={onSignIn}>Sign in to place order</button>}</>}
  </form>;
}
