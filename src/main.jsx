import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './referrals.css';
import './density.css';
import './polish.css';
import './screens.css';
import './restricted.css';
import './auth.css';
import './figma.css';
import './figma-workspace.css';
import './figma-auth.css';
import './figma-informatives.css';
import './figma-administration.css';
import './nae-final.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
