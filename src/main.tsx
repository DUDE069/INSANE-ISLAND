import './services/consoleLog';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

console.info('[Boot] React main.tsx loaded & starting render');

if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
  import('@tauri-apps/api/core').then(({ invoke }) => {
    invoke('log_debug', { msg: 'React main.tsx loaded & starting render' }).catch(() => {});
  }).catch(() => {});
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
