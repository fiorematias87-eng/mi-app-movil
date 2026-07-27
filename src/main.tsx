import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('No se encontró el elemento #root');
}

const root = ReactDOM.createRoot(rootElement);
// Log de presencia de variables de entorno relacionadas con Supabase al iniciar la app
console.log('App montada');
console.log('[main] VITE_SUPABASE_URL present:', import.meta.env.VITE_SUPABASE_URL ? 'OK' : 'undefined');
console.log('[main] VITE_SUPABASE_ANON_KEY present:', import.meta.env.VITE_SUPABASE_ANON_KEY ? 'OK' : 'undefined');
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
