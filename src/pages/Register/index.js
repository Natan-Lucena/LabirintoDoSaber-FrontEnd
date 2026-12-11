import React, { useState } from "react";
import "./style.css";
import { Link, useNavigate } from "react-router-dom"; // Importa o useNavigate
import axios from "axios"; // Importa o axios

import Input from "../../components/ui/InputWhite/Input";
import logo from "../../assets/images/logo.png";

function RegisterPage() {
  const [nomeCompleto, setNomeCompleto] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();

    if (!nomeCompleto || !email || !password || !confirmPassword) {
      alert("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    if (password !== confirmPassword) {
      alert("As senhas não coincidem. Por favor, verifique.");
      return;
    }

    const payload = {
      name: nomeCompleto,
      email: email,
      password: password,
    };

    try {
      const API_URL = `${process.env.REACT_APP_API_BASE_URL}/educator/register`;

      const response = await axios.post(API_URL, payload);

      console.log("Resposta da API:", response.data);

      setNomeCompleto("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");

      navigate("/");
    } catch (error) {
      console.error("Erro ao cadastrar:", error);

      if (error.response) {
        const errorMessage =
          error.response.data?.message || "Email já em uso ou dados inválidos.";
        alert(`Erro no cadastro: ${errorMessage}`);
      } else if (error.request) {
        alert("Erro de conexão. O servidor parece estar offline.");
      } else {
        alert(`Erro: ${error.message}`);
      }
    }
  };

  return (
    <div className="auth-page register-page">
      <main className="auth-shell">
        <img src={logo} alt="Labirinto do Saber Logo" className="auth-logo" />
        <section className="auth-panel" aria-labelledby="register-title">
          <header className="auth-header">
            <h1 id="register-title" className="auth-title">Criar Conta</h1>
            <p className="auth-subtitle">
              Já possui uma conta? <Link to="/" className="auth-link">Login</Link>
            </p>
          </header>

          <form className="auth-form" onSubmit={handleRegister}>
            <Input
              label="Nome Completo:"
              type="text"
              value={nomeCompleto}
              onChange={(e) => setNomeCompleto(e.target.value)}
            />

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

            <Input
              label="Confirmar Senha:"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            <button type="submit" className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block auth-submit">
              Cadastrar-se
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

export default RegisterPage;
