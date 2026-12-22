import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/base.css';
import './styles/cards.css';
import './styles/screens.css';
import './styles/effects.css';

const container = document.getElementById('root');
if (!container) throw new Error('Kök eleman bulunamadı.');

createRoot(container).render(<App />);
