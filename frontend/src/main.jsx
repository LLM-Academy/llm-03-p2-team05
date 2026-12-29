import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

if (import.meta.env.DEV && new URLSearchParams(location.search).get('show') === 'wait') import('./mock/show.js').then(m => m.showWait());
