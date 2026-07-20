import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { MenuProvider } from './store/MenuContext';
import { initUiScale } from './utils/scale';
import './index.css';

initUiScale();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root mount node');

createRoot(root).render(
  <StrictMode>
    <MenuProvider>
      <App />
    </MenuProvider>
  </StrictMode>
);
