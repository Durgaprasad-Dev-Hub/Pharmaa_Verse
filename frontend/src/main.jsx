import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import AuthPage from './components/AuthPage';
import './styles.css';

const path = window.location.pathname.replace(/\/$/, '');
let page = <App />;
if (path === '/login' || path === '/register') {
  page = <AuthPage initialMode={path.slice(1)} />;
}
createRoot(document.getElementById('root')).render(page);
