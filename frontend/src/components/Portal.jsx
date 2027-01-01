import React, { useEffect, useState } from 'react';
import { pharmacy, money, download } from '../services/pharmacy';
import { categories, forms } from './Catalog';

const stockFields = {
  medicines: [
    ['name', 'Medicine name'], ['salt', 'Generic salt'], ['category', 'Therapeutic class', categories],
    ['form', 'Dosage form', forms], ['prescriptionRequired', 'Prescription required', ['false', 'true']],
    ['price', 'Price in paise', 'number'], ['lowStock', 'Low-stock threshold', 'number']
  ],
  batches: [
    ['medicineId', 'Medicine', 'medicines'], ['supplierId', 'Supplier', 'suppliers'],
    ['lot', 'Batch code'], ['expiry', 'Expiry date', 'date'], ['quantity', 'Quantity', 'number']
  ],
  suppliers: [['name', 'Supplier name'], ['email', 'Email', 'email'], ['phone', 'Phone', 'tel']]
};

const labels = {
  orders: 'Orders', prescriptions: 'Prescriptions', medicines: 'Medicines', batches: 'Batches',
  suppliers: 'Suppliers', reports: 'Low-stock report'
};

async function medicines(signal) {
  const rows = [];
  let result;
  let page = 1;
  do {
    result = await pharmacy.list('medicines', signal, page);
    rows.push(...result.items);
    page++;
  } while (rows.length < result.total && result.items.length);
  return rows;
}

function rowTitle(row, tab) {
  if (tab === 'batches') return row.lot + ' · ' + row.medicineName;
  if (tab === 'orders') return 'Order ' + row.id.slice(0, 8).toUpperCase();
  if (tab === 'prescriptions') return row.fileName;
  return row.name;
}

function StockForm({ tab, row, choices, save, busy, cancel }) {
  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    for (const [name, , type] of stockFields[tab]) {
      if (type === 'number') fields[name] = Number(fields[name]);
    }
    if (tab === 'medicines') fields.prescriptionRequired = fields.prescriptionRequired === 'true';
    save(fields);
  }

  return <form className="dialog-form stock-form" onSubmit={submit}>
    <strong>{row.id ? 'Edit record' : 'New record'}</strong>
    {stockFields[tab].map(([name, caption, type]) => {
      const value = row[name] ?? '';
      if (Array.isArray(type) || choices[type]) {
        const options = Array.isArray(type) ? type.map(item => ({ id: item, name: item })) : choices[type];
        return <label key={name}>{caption}<select name={name} required defaultValue={String(value)}>
          <option value="">Select {caption.toLowerCase()}</option>
          {options.map(item => <option key={item.id} value={item.id}>
            {name === 'prescriptionRequired' ? item.name === 'true' ? 'Yes' : 'No' : item.name}
          </option>)}
        </select></label>;
      }
      return <label key={name}>{caption}<input name={name} type={type || 'text'} defaultValue={value}
        min={type === 'number' ? 0 : undefined} required /></label>;
    })}
    <div className="button-row"><button className="button primary" disabled={busy}>Save record</button>
      <button className="button outline" type="button" onClick={cancel}>Cancel</button></div>
  </form>;
}

export default function Portal({ user, initial, logout, refill }) {
  const [tab, setTab] = useState(initial || 'orders');
  const [rows, setRows] = useState([]);
  const [choices, setChoices] = useState({});
  const [editing, setEditing] = useState(null);
  const [details, setDetails] = useState(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [version, setVersion] = useState(0);
  const [csv, setCsv] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const staff = user.role !== 'customer';
  const tabs = staff ? Object.keys(labels) : ['orders', 'prescriptions'];

  useEffect(function () {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      setReading(true);
      setError('');
      try {
        if (tab === 'medicines') setRows(await medicines(signal));
        else if (tab === 'reports') {
          const report = await pharmacy.lowStockReport(signal);
          setRows(report.rows);
        } else {
          setRows(await pharmacy.list(tab, signal));
        }
        if (tab === 'batches') {
          const [products, suppliers] = await Promise.all([medicines(signal), pharmacy.list('suppliers', signal)]);
          setChoices({ medicines: products, suppliers });
        }
      } catch (failure) {
        if (!signal.aborted) setError(failure.message);
      } finally {
        if (!signal.aborted) setReading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [tab, version]);

  function go(next) {
    setRows([]);
    setEditing(null);
    setDetails(null);
    setMessage('');
    setImportResult(null);
    setCsv(null);
    setTab(next);
  }

  async function action(run) {
    setBusy(true);
    setError('');
    setMessage('');
    try { await run(); } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }

  function change(row, values) {
    action(async function () {
      if (values) await pharmacy.save(tab, row.id, values);
      else await pharmacy.remove(tab, row.id);
      setDetails(null);
      setVersion(version + 1);
      setMessage('Record updated.');
    });
  }

  function save(fields) {
    action(async function () {
      const id = editing.id;
      await pharmacy.save(tab, id, fields);
      setEditing(null);
      setVersion(version + 1);
      setMessage('Record saved.');
    });
  }

  function importCsv(event) {
    event.preventDefault();
    if (!csv) return;
    action(async function () {
      const result = await pharmacy.importBatches(csv);
      setImportResult(result);
      setVersion(version + 1);
    });
  }

  function view(order) {
    action(async function () { setDetails(await pharmacy.order(order.id)); });
  }

  function remove(row) {
    if (window.confirm('Delete this record?')) change(row);
  }

  return <div className="portal">
    <div className="row-between portal-user"><div><strong>{user.name}</strong><p>{user.email} · {user.role}</p></div>
      <button className="button small outline" onClick={logout}>Sign out</button></div>
    <nav className="portal-tabs" aria-label="Account sections">
      {tabs.map(name => <button key={name} type="button" disabled={busy} aria-current={tab === name ? 'page' : undefined}
        onClick={() => { if (name !== tab) go(name); }}>{labels[name]}</button>)}
    </nav>
    {error && <p className="error" role="alert">{error}</p>}
    {message && <p className="notice success" role="status">{message}</p>}
    {stockFields[tab] && <button className="button outline" disabled={busy || reading} onClick={() => setEditing({})}>New {tab.slice(0, tab === 'batches' ? -2 : -1)}</button>}
    {editing && <StockForm key={editing.id || 'new'} tab={tab} row={editing} choices={choices} busy={busy} save={save} cancel={() => setEditing(null)} />}
    {tab === 'batches' && <details className="import-panel"><summary>Import supplier delivery</summary>
      <form className="dialog-form" onSubmit={importCsv}>
        <code>medicineId,supplierId,lot,expiry,quantity</code>
        <label>CSV file<input type="file" accept=".csv,text/csv" onChange={event => setCsv(event.target.files[0])} required /></label>
        <button className="button primary small" disabled={!csv || busy}>Import delivery</button>
      </form>
      {importResult && <div role="status"><p>{importResult.created} batches created · {importResult.rejected} rows rejected</p>
        <ul>{importResult.errors.map(item => <li key={item.line}>Row {item.line}. {item.message}</li>)}</ul></div>}
    </details>}
    {tab === 'reports' && <button className="button outline" disabled={busy}
      onClick={() => action(() => download(pharmacy.lowStockFile(), 'low-stock.csv'))}>Download daily CSV</button>}
    {reading && <p role="status">Loading {labels[tab].toLowerCase()}…</p>}
    {!reading && !rows.length && !error && <p>No records to show.</p>}
    {!reading && rows.map(row => <article className="record" key={row.id}>
      <div className="row-between">
        <strong>{rowTitle(row, tab)}</strong>
        {row.status && <span className={'badge ' + (['approved', 'fulfilled'].includes(row.status) ? 'success' : ['rejected', 'cancelled'].includes(row.status) ? 'danger' : 'warning')}>{row.status}</span>}
      </div>
      {tab === 'orders' && <p>{row.createdAt.slice(0, 10)} · <span className="mono">{money(row.total)}</span></p>}
      {tab === 'prescriptions' && <p>{row.createdAt.slice(0, 10)} · Medicine <span className="mono">{row.medicineId}</span></p>}
      {tab === 'medicines' && <p>{row.salt} · <span className="mono">{money(row.price)}</span> · ID <span className="mono">{row.id}</span></p>}
      {tab === 'batches' && <p>{row.supplierName} · {row.quantity} units · Expires {row.expiry}</p>}
      {tab === 'suppliers' && <p>{row.email} · {row.phone} · ID <span className="mono">{row.id}</span></p>}
      {tab === 'reports' && <p>{row.stock} available · Threshold {row.lowStock}</p>}
      <div className="button-row">
        {stockFields[tab] && <button className="button outline small" disabled={busy} onClick={() => setEditing(row)}>Edit</button>}
        {tab === 'orders' && <button className="button outline small" disabled={busy} onClick={() => view(row)}>View order</button>}
        {tab === 'prescriptions' && <button className="button outline small" disabled={busy}
          onClick={() => action(() => download(pharmacy.prescriptionFile(row.id), row.fileName))}>Download file</button>}
        {staff && tab === 'prescriptions' && row.status === 'pending' && <>
          <button className="button primary small" disabled={busy} onClick={() => change(row, { status: 'approved' })}>Approve</button>
          <button className="button outline small" disabled={busy} onClick={() => change(row, { status: 'rejected' })}>Reject</button>
        </>}
        {tab === 'orders' && row.status === 'placed' && <>
          {staff && <button className="button primary small" disabled={busy} onClick={() => change(row, { status: 'fulfilled' })}>Fulfill</button>}
          <button className="button outline small" disabled={busy} onClick={() => change(row, { status: 'cancelled' })}>Cancel order</button>
        </>}
        {((user.role === 'admin' && (stockFields[tab] || tab === 'prescriptions' || (tab === 'orders' && row.status === 'cancelled'))) ||
          (!staff && tab === 'prescriptions' && row.status !== 'approved')) && <button className="text-button" disabled={busy} onClick={() => remove(row)}>Delete</button>}
      </div>
      {details?.id === row.id && <div className="order-detail">
        <ul>{details.items.map(item => <li key={item.id}>{item.medicineName} · {item.quantity} × {money(item.price)}{staff && ' · ' + item.lot}</li>)}</ul>
        {details.note && <p>{details.note}</p>}
        {!staff && <button className="button primary small" disabled={busy} onClick={() => action(() => refill(details.items))}>Refill this order</button>}
      </div>}
    </article>)}
  </div>;
}
