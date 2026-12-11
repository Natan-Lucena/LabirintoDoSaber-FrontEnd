import React, { useState } from 'react';
import './style.css';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { jwtDecode } from "jwt-decode"; 

import Input from '../../components/ui/InputWhite/Input';
import logo from '../../assets/images/logo.png';
import googleIcon from '../../assets/images/Google.png';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email || !password) {
      alert('Por favor, preencha o e-mail e a senha.');
      return;
    }

    const payload = {
      email: email,
      password: password
    };

    const API_URL = `${process.env.REACT_APP_API_BASE_URL}/educator/sign-in`;

    try {
      const response = await axios.post(API_URL, payload);
      
      const { token } = response.data;

      if (token) {
        localStorage.setItem('authToken', token);
        
  
        try {
            const decoded = jwtDecode(token);
            
           
            const userId = decoded.id; 

            if (userId) {
                console.log("ID do usuário salvo:", userId);
                localStorage.setItem('userId', userId);
            }

       

        } catch (decodeError) {
            console.error("Erro ao decodificar token:", decodeError);
        }

        
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        alert('Login realizado com sucesso!');
        navigate('/home'); 
      } else {
        alert('Erro: Token não recebido do servidor.');
      }

    } catch (error) {
      console.error('Erro no login:', error);
      alert('Erro no login: E-mail ou senha incorretos.');
    }
  };

  return (
    <div className="auth-page login-page">
      <main className="auth-shell">
        <img src={logo} alt="Labirinto do Saber Logo" className="auth-logo" />
        <section className="auth-panel" aria-labelledby="login-title">
          <header className="auth-header">
            <h1 id="login-title" className="auth-title">Login</h1>
            <p className="auth-subtitle">
              Não tem uma conta?{' '}
              <Link to="/register" className="auth-link">Criar conta</Link>
            </p>
          </header>

          <form className="auth-form" onSubmit={handleLogin}>
            <Input
              label="Email:"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Senha:"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <div className="login-options">
              <div className="login-remember">
                <input type="checkbox" id="remember-me" />
                <label htmlFor="remember-me">Se lembre de mim</label>
              </div>
              <Link to="/forgotPassword" className="auth-link">Esqueceu a senha?</Link>
            </div>

            <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit">
              Entrar
            </button>
          </form>

          <div className="login-divider">
            <span>Ou continue com</span>
          </div>

          <button type="button" className="login-google">
            <img src={googleIcon} alt="Google logo" className="login-google__icon" />
          </button>
        </section>
      </main>
    </div>
  );
}

export default LoginPage;
