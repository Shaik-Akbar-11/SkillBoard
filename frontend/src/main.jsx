import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import './summit.css';
import './workspace.css';
import './dark.css';

try {
  const saved = window.localStorage.getItem('skillboard-theme');
  if (saved === 'dark' || saved === 'light') {
    document.documentElement.dataset.theme = saved;
  }
} catch { /* ignore storage errors */ }

createRoot(document.getElementById('root')).render(<App />);
