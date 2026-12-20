import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// All UI language changes are handled by React state and components.
createRoot(document.getElementById('root')!).render(<App />);
