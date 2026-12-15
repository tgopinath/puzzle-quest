import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { connectBaniantree } from './core/baniantree';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/500.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import './game.css';
import './polish.css';

connectBaniantree();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
