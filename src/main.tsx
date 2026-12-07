import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createRepositoryFromEnv } from './data/menuRepository';
import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root が見つかりません');

const repository = createRepositoryFromEnv(import.meta.env);

createRoot(root).render(
  <StrictMode>
    <App repository={repository} />
  </StrictMode>,
);
