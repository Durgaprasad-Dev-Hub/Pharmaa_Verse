import React, { useEffect, useMemo, useState } from 'react';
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
  profile: 'Profile',
  orders: 'Orders',
  prescriptions: 'Prescriptions',
  medicines: 'Medicines',
  batches: 'Batches',
  suppliers: 'Suppliers',
  reports: 'Low-stock report'
};

const roleDescriptions = {
  admin: {
    title: 'Administrator',
    summary: 'Full access to catalog inventory, batch imports, supplier management, prescription reviews, order fulfillment, low-stock reports, and record deletion.',
    capabilities: [
      'Manage medicines, batches, and suppliers (create, edit, delete)',
      'Review, approve, or reject customer prescriptions',
      'Fulfill or cancel orders and delete cancelled records',
      'Import supplier delivery CSVs and export low-stock reports'
    ]
  },
  pharmacist: {
    title: 'Pharmacist',
    summary: 'Operational access to review prescriptions, fulfill orders, manage medicines, batches, suppliers, and monitor low-stock alerts.',
    capabilities: [
      'Approve or reject uploaded customer prescriptions',
      'Fulfill or cancel customer orders',
      'Add or update medicines, batches, and suppliers',
      'Import supplier delivery CSVs and download low-stock reports'
    ]
  },
  customer: {
    title: 'Customer',
    summary: 'Personal pharmacy account for uploading prescriptions, tracking approvals, placing orders, and refilling past prescriptions.',
    capabilities: [
      'Upload PDF, PNG, or JPG prescriptions for pharmacist review',
      'Track prescription approval status and download uploaded files',
      'Place orders, view batch allocations, and cancel pending orders',
      'One-click refill from past order history'
    ]
  }
};

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('') || 'U';
}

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
    <div className="row-between">
      <strong>{row.id ? 'Edit record' : 'New record'}</strong>
      <button className="text-button" type="button" onClick={cancel}>Close</button>
    </div>
    <div className="stock-form-grid">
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
    </div>
    <div className="button-row">
      <button className="button primary" disabled={busy}>Save record</button>
      <button className="button outline" type="button" onClick={cancel}>Cancel</button>
    </div>
  </form>;
}

function ProfileView({ user, stats, go, logout }) {
  const roleInfo = roleDescriptions[user.role] || roleDescriptions.customer;
  const staff = user.role !== 'customer';

  return <div className="profile-view">
    <section className="profile-hero-card">
      <div className="profile-avatar" aria-hidden="true">{initials(user.name)}</div>
      <div className="profile-identity">
        <div className="profile-name-row">
          <h3>{user.name}</h3>
          <span className="badge role-badge">{roleInfo.title}</span>
        </div>
        <p className="profile-email">{user.email}</p>
        <p className="profile-id mono">Account ID: {user.id}</p>
      </div>
      <button className="button outline small" type="button" onClick={logout}>Sign out</button>
    </section>

    <section className="profile-stats-grid" aria-label="Account overview">
      <button type="button" className="stat-tile" onClick={() => go('orders')}>
        <span className="stat-value mono">{stats.orders ?? '—'}</span>
        <span className="stat-caption">{staff ? 'Total orders' : 'Your orders'}</span>
      </button>
      <button type="button" className="stat-tile" onClick={() => go('prescriptions')}>
        <span className="stat-value mono">{stats.prescriptions ?? '—'}</span>
        <span className="stat-caption">{staff ? 'Pending prescriptions' : 'Uploaded prescriptions'}</span>
      </button>
      {staff ? <>
        <button type="button" className="stat-tile" onClick={() => go('medicines')}>
          <span className="stat-value mono">{stats.medicines ?? '—'}</span>
          <span className="stat-caption">Catalog medicines</span>
        </button>
        <button type="button" className="stat-tile" onClick={() => go('reports')}>
          <span className="stat-value mono">{stats.lowStock ?? '—'}</span>
          <span className="stat-caption">Low-stock alerts</span>
        </button>
      </> : <button type="button" className="stat-tile" onClick={() => go('prescriptions')}>
        <span className="stat-value mono">{stats.approvedRx ?? '—'}</span>
        <span className="stat-caption">Approved prescriptions</span>
      </button>}
    </section>

    <section className="profile-permissions-card">
      <h4>Role &amp; Workspace Permissions</h4>
      <p>{roleInfo.summary}</p>
      <ul>
        {roleInfo.capabilities.map(item => <li key={item}>{item}</li>)}
      </ul>
    </section>
  </div>;
}

export default function Portal({ user, initial, logout, refill }) {
  const [tab, setTab] = useState(initial || 'profile');
  const [rows, setRows] = useState([]);
  const [choices, setChoices] = useState({});
  const [stats, setStats] = useState({});
  const [editing, setEditing] = useState(null);
  const [details, setDetails] = useState(null);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [version, setVersion] = useState(0);
  const [csv, setCsv] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const staff = user.role !== 'customer';
  const tabs = staff ? Object.keys(labels) : ['profile', 'orders', 'prescriptions'];

  useEffect(function () {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      setReading(true);
      setError('');
      try {
        if (tab === 'profile') {
          const [ordersList, rxList] = await Promise.all([
            pharmacy.list('orders', signal),
            pharmacy.list('prescriptions', signal)
          ]);
          if (staff) {
            const [medPage, report] = await Promise.all([
              pharmacy.list('medicines', signal, 1),
              pharmacy.lowStockReport(signal)
            ]);
            setStats({
              orders: ordersList.length,
              prescriptions: rxList.filter(item => item.status === 'pending').length,
              medicines: medPage.total,
              lowStock: report.rows.length
            });
          } else {
            setStats({
              orders: ordersList.length,
              prescriptions: rxList.length,
              approvedRx: rxList.filter(item => item.status === 'approved').length
            });
          }
          setRows([]);
        } else if (tab === 'medicines') {
          setRows(await medicines(signal));
        } else if (tab === 'reports') {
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
  }, [tab, version, staff]);

  function go(next) {
    setRows([]);
    setEditing(null);
    setDetails(null);
    setMessage('');
    setImportResult(null);
    setCsv(null);
    setQuery('');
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

  const filteredRows = useMemo(function () {
    const term = query.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(row => JSON.stringify(row).toLowerCase().includes(term));
  }, [rows, query]);

  return <div className="workspace-shell">
    <aside className="workspace-sidebar" aria-label="Workspace navigation">
      <div className="workspace-user-card">
        <div className="workspace-avatar" aria-hidden="true">{initials(user.name)}</div>
        <div className="workspace-user-meta">
          <strong>{user.name}</strong>
          <p>{user.email}</p>
          <span className="badge role-badge">{user.role}</span>
        </div>
      </div>

      <nav className="workspace-nav" aria-label="Account sections">
        {tabs.map(name => <button key={name} type="button" disabled={busy} aria-current={tab === name ? 'page' : undefined}
          onClick={() => { if (name !== tab) go(name); }}>{labels[name]}</button>)}
      </nav>

      <div className="workspace-sidebar-foot">
        <button className="button outline small workspace-signout" type="button" onClick={logout}>Sign out</button>
      </div>
    </aside>

    <section className="workspace-main" aria-label={labels[tab]}>
      <div className="workspace-toolbar">
        <div>
          <h3>{labels[tab]}</h3>
          {tab !== 'profile' && !reading && <p className="workspace-count">{filteredRows.length} {filteredRows.length === 1 ? 'record' : 'records'}</p>}
        </div>
        <div className="workspace-toolbar-actions">
          {tab !== 'profile' && <input className="workspace-search" type="search" value={query}
            onChange={event => setQuery(event.target.value)} placeholder={'Filter ' + labels[tab].toLowerCase() + '…'}
            aria-label={'Filter ' + labels[tab].toLowerCase()} />}
          {stockFields[tab] && <button className="button primary small" disabled={busy || reading}
            onClick={() => setEditing({})}>+ New {tab.slice(0, tab === 'batches' ? -2 : -1)}</button>}
          {tab === 'reports' && <button className="button outline small" disabled={busy}
            onClick={() => action(() => download(pharmacy.lowStockFile(), 'low-stock.csv'))}>Download daily CSV</button>}
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className="notice success" role="status">{message}</p>}

      {tab === 'profile' ? (
        reading ? <p role="status">Loading profile…</p> : <ProfileView user={user} stats={stats} go={go} logout={logout} />
      ) : <>
        {editing && <StockForm key={editing.id || 'new'} tab={tab} row={editing} choices={choices} busy={busy} save={save} cancel={() => setEditing(null)} />}

        {tab === 'batches' && <details className="import-panel"><summary>Import supplier delivery CSV</summary>
          <form className="dialog-form" onSubmit={importCsv}>
            <code>medicineId,supplierId,lot,expiry,quantity</code>
            <label>CSV file<input type="file" accept=".csv,text/csv" onChange={event => setCsv(event.target.files[0])} required /></label>
            <button className="button primary small" disabled={!csv || busy}>Import delivery</button>
          </form>
          {importResult && <div role="status"><p>{importResult.created} batches created · {importResult.rejected} rows rejected</p>
            <ul>{importResult.errors.map(item => <li key={item.line}>Row {item.line}. {item.message}</li>)}</ul></div>}
        </details>}

        {reading && <p role="status">Loading {labels[tab].toLowerCase()}…</p>}
        {!reading && !filteredRows.length && !error && <p className="empty-workspace">No matching records to show.</p>}

        {!reading && filteredRows.length > 0 && <div className="workspace-grid">
          {filteredRows.map(row => <article className="record-card" key={row.id}>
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
        </div>}
      </>}
    </section>
  </div>;
}
