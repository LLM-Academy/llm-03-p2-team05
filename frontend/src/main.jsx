import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

const Q = new URLSearchParams(location.search);
if (import.meta.env.DEV && Q.get('show')) import('./mock/show.js').then(m => m.show(Q.get('show'), Q.has('block')));
