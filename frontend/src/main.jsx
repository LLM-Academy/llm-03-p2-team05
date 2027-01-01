import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

/* 글꼴은 다 받은 뒤에 입힌다 (index.html의 data-font) */
for (const l of document.querySelectorAll('link[data-font]')) { const on = () => { l.media = 'all'; }; if (l.sheet) on(); else l.addEventListener('load', on); }

createRoot(document.getElementById('root')).render(<App />);

const Q = new URLSearchParams(location.search);
if (import.meta.env.DEV && Q.get('show')) import('./mock/show.js').then(m => m.show(Q.get('show'), Q.has('block')));
