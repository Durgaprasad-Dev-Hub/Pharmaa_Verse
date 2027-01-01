import React, { useEffect, useState } from 'react';
import { Brand } from './Header';
import ThemeToggle from './ThemeToggle';
import Icon from './Icon';
import { pharmacy } from '../services/pharmacy';
import './AuthPage.css';

const roles = [
  { value: 'customer', label: 'Customer' },
  { value: 'pharmacist', label: 'Pharmacist' },
  { value: 'admin', label: 'Admin' }
];

function returnToCatalog() {
  const current = new URLSearchParams(window.location.search);
  const destination = current.get('next');
  const params = new URLSearchParams({ open: 'account' });
  if (destination === 'cart' || destination === 'prescription') {
    params.set('open', destination);
  }
  const medicine = current.get('medicine');
  if (destination === 'prescription' && medicine) {
    params.set('medicine', medicine);
  }
  window.location.replace('/?' + params);
}

export default function AuthPage({ initialMode }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('customer');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const registering = mode === 'register';

  useEffect(function () {
    document.title = registering ? 'Create account | Pharma Verse' : 'Sign in | Pharma Verse';
  }, [registering]);

  function changeMode(next) {
    if (next === mode) return;
    setError('');
    setMessage('');
    setShowPassword(false);
    setMode(next);
    window.history.replaceState(null, '', '/' + next + window.location.search);
  }

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const address = fields.get('email').trim();
    const password = fields.get('password');
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (registering) {
        await pharmacy.register({ name: fields.get('name').trim(), email: address, password: password });
        setEmail(address);
        setRole('customer');
        changeMode('login');
        setMessage('Account created. Sign in to continue.');
      } else {
        await pharmacy.signIn({ email: address, password: password, role: role });
        returnToCatalog();
      }
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <header className="auth-header">
      <div className="wrap auth-header-row">
        <Brand href="/" />
        <div className="header-actions">
          <a className="button outline auth-back" href="/"><Icon name="arrow" size={16} /> Back to catalog</a>
          <ThemeToggle />
        </div>
      </div>
    </header>
    <main className="wrap auth-layout">
      <figure className="auth-photo">
        <img src="/images/hero.webp" alt="" width="1250" height="938" />
      </figure>
      <section className="auth-content" aria-labelledby="auth-title">
        <div className="auth-switch" data-mode={mode} aria-label="Account options">
          <button type="button" aria-pressed={!registering} disabled={busy} onClick={() => changeMode('login')}>Sign in</button>
          <button type="button" aria-pressed={registering} disabled={busy} onClick={() => changeMode('register')}>Create account</button>
        </div>
        <div className="auth-panel" key={mode}>
          <h1 id="auth-title">{registering ? 'Create your account' : 'Sign in to Pharma Verse'}</h1>
          <p>{registering ? 'Create a customer account to manage prescriptions and place orders.' : 'Enter your email and password, then choose your account role.'}</p>
          <form className="auth-form" onSubmit={submit}>
            {registering && <label>Full name<input name="name" autoComplete="name" maxLength="80" required /></label>}
            <label>Email<input name="email" type="email" autoComplete="username" maxLength="200"
              value={email} onChange={event => setEmail(event.target.value)} required /></label>
            <div className="auth-password">
              <label htmlFor="auth-password">Password</label>
              <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'}
                autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 8 : undefined}
                aria-describedby={registering ? 'auth-password-tip' : undefined} required />
              <button type="button" className="text-button" aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button>
            </div>
            {registering && <small id="auth-password-tip">Use at least 8 characters.</small>}
            {!registering && <fieldset className="auth-roles">
              <legend>Account role</legend>
              <div className="auth-role-options">
                {roles.map(option => <label className="auth-role" key={option.value}>
                  <input type="radio" name="role" value={option.value} checked={role === option.value}
                    onChange={() => setRole(option.value)} />
                  {option.label}
                </label>)}
              </div>
            </fieldset>}
            {message && <p className="notice success" role="status">{message}</p>}
            {error && <p className="error" role="alert">{error}</p>}
            <button className="button primary auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}
              <Icon name="arrow" size={17} />
            </button>
          </form>
        </div>
      </section>
    </main>
  </>;
}
