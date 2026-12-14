import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import './index.css';
import App from './App';
import { BrowserRouter } from 'react-router-dom';
import axios from 'axios';
import { installLegacyAxiosInterceptors } from './api/client';

// Legacy pages still import axios directly: keep the default Authorization header
// (SessionProvider keeps it in sync after login/logout) and give them the same
// "401 => session expired => login" handling as the shared client.
const token = localStorage.getItem('authToken');

if (token) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

installLegacyAxiosInterceptors(axios);

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
