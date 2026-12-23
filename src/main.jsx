import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth';
import App from './App';
import './styles.css';
import './responsive.css';
import './design-system.css';
import './branding.css';
import './admin-workspace.css';
import './explorer.css';
import './student-explorer.css';
import './management.css';
import './shell.css';
import './auth-screen.css';

ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode><BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter></React.StrictMode>);
