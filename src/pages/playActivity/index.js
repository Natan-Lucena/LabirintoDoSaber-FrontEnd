// STUB created by F0 Foundation. Owner: F4. Replace this whole file.
// Contract (route, params, router state): ROUTES_AND_SEAMS.md at the repo root.
import React from "react";
import Navbar from "../../components/ui/NavBar";

export default function PlayActivityPage() {
  return (
    <div className="ds-page">
      <Navbar activePage="activities" />
      <main className="ds-container">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Jogar atividade</h1>
            <p className="ds-page-header__subtitle">Esta atividade não registra resultado.</p>
          </div>
        </header>
        <div className="ds-empty">
          <h3 className="ds-empty__title">Em construção</h3>
          <p className="ds-empty__text">Esta tela está sendo preparada e estará disponível em breve.</p>
        </div>
      </main>
    </div>
  );
}
