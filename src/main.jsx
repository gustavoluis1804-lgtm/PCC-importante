import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App';

const savedTheme = localStorage.getItem('prysmian-theme');
const initialTheme =
  savedTheme === 'dark' || savedTheme === 'light'
    ? savedTheme
    : 'light';
document.documentElement.dataset.theme = initialTheme;
document.documentElement.style.colorScheme = initialTheme;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
