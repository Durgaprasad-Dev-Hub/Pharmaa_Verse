function token() {
  return sessionStorage.getItem('pharma-verse-session') || sessionStorage.getItem('sunkem-session');
}

async function request(path, options = {}) {
  const headers = new Headers();
  const saved = token();
  if (saved) headers.set('Authorization', 'Bearer ' + saved);
  let body = options.body;
  if (body && options.type) headers.set('Content-Type', options.type);
  else if (body) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }
  const response = await fetch('/api' + path, { headers, body, method: options.method, signal: options.signal });
  if (response.status === 204) return null;
  if (options.file && response.ok) return response.blob();
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The pharmacy service is unavailable. Try again shortly.');
  }
  const json = await response.json();
  if (!response.ok) {
    const error = new Error(json.message || 'The request could not be completed.');
    error.status = response.status;
    throw error;
  }
  return json.data;
}

/** @type {import('./types.js').PharmacyService} */
export const pharmacy = {
  catalog(filters, signal) {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(filters)) {
      if (value !== '' && value !== undefined) query.set(name, value);
    }
    return request('/catalog?' + query, { signal });
  },
  medicine(id) {
    return request('/catalog/' + encodeURIComponent(id));
  },
  register(details) {
    return request('/auth/register', { method: 'POST', body: details });
  },
  session() {
    return request('/auth/session');
  },
  list(resource, signal, page) {
    let path = '/' + resource;
    if (page !== undefined) path += '?limit=100&page=' + page;
    return request(path, { signal });
  },
  save(resource, id, values) {
    const path = '/' + resource;
    if (id) return request(path + '/' + id, { method: 'PUT', body: values });
    return request(path, { method: 'POST', body: values });
  },
  remove(resource, id) {
    return request('/' + resource + '/' + id, { method: 'DELETE' });
  },
  order(id) {
    return request('/orders/' + id);
  },
  prescriptionFile(id) {
    return request('/prescriptions/' + id + '/file', { file: true });
  },
  lowStockReport(signal) {
    return request('/reports/low-stock', { signal });
  },
  lowStockFile() {
    return request('/reports/low-stock.csv', { file: true });
  },
  importBatches(file) {
    return request('/batches/import', { method: 'POST', body: file, type: 'text/csv' });
  },
  async signIn(details) {
    const session = await request('/auth/login', { method: 'POST', body: details });
    sessionStorage.setItem('pharma-verse-session', session.token);
    return session;
  }
};

export function hasSession() {
  return Boolean(token());
}

export function signOut() {
  sessionStorage.removeItem('pharma-verse-session');
  sessionStorage.removeItem('sunkem-session');
}

export function money(paise) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100);
}

export async function download(file, name) {
  const blob = await file;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
