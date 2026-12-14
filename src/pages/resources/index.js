// "Recursos" hub (owner: F0). Mirrors the mobile Resources screen (M:src/features/resources)
// and is the single "more destinations" answer on desktop (NavBar "Recursos") and mobile
// (5th tab). Entries are role-gated through src/auth/permissions.js.
import React from "react";
import { Link } from "react-router-dom";

import "./style.css";
import Navbar from "../../components/ui/NavBar";
import Avatar from "../../components/ui/Avatar";
import { useSession } from "../../auth/SessionProvider";
import { canJoinOrCreateTeam, professionAndRole } from "../../auth/permissions";

const ChevronIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M9 6l6 6-6 6" />
  </svg>
);

function groupsFor({ me, loading }) {
  const showJoinTeam = !loading && !!me && canJoinOrCreateTeam(me.clinic);
  return [
    {
      title: "Planejamento personalizado",
      items: [
        { title: "Planos com IA", subtitle: "Crie planos personalizados com inteligência artificial", to: "/planos" },
        { title: "Evolução da sessão", subtitle: "Acompanhe o progresso de cada atendimento", to: "/evolucao" },
      ],
    },
    {
      title: "Avaliação e conteúdo",
      items: [
        { title: "Avaliações e escalas", subtitle: "Aplique instrumentos e acompanhe os resultados", to: "/avaliacoes" },
        { title: "Modelos de anamnese", subtitle: "Monte os questionários de anamnese", to: "/anamnese" },
        { title: "Banco de atividades", subtitle: "Encontre atividades, cadernos e grupos para suas sessões", to: "/activitiesMain" },
        { title: "Relatórios", subtitle: "Gere documentos para a família, a escola ou outro profissional", to: "/relatorios/novo" },
        { title: "Histórico de relatórios", subtitle: "Reabra, reenvie ou exclua relatórios gerados", to: "/relatorios/historico" },
        { title: "Análise de desempenho", subtitle: "Monte o PDF de desempenho do aluno por período", to: "/MainReport" },
      ],
    },
    {
      title: "Conta e suporte",
      items: [
        { title: "Equipe e convites", subtitle: "Gerencie a equipe e seus acessos", to: "/equipe" },
        showJoinTeam && {
          title: "Entrar numa equipe",
          subtitle: "Use o código de convite que você recebeu",
          to: "/perfil/entrar-equipe",
        },
        { title: "Notificações", subtitle: "Avisos de atendimentos, evoluções e planos", to: "/notificacoes" },
        { title: "Central de ajuda", subtitle: "Tire dúvidas e veja como usar o app", to: "/ajuda" },
      ].filter(Boolean),
    },
  ];
}

export default function ResourcesPage() {
  const session = useSession();
  const { me } = session;
  const groups = groupsFor(session);

  return (
    <div className="ds-page rsc-page">
      <Navbar activePage="resources" />
      <main className="ds-container ds-container--narrow">
        <header className="ds-page-header">
          <div className="ds-page-header__text">
            <h1 className="ds-page-header__title">Recursos</h1>
            <p className="ds-page-header__subtitle">Todas as ferramentas do Labirinto do Saber</p>
          </div>
        </header>

        <Link to="/Profile" className="ds-card ds-card--interactive rsc-profile">
          <Avatar src={me && me.photoUrl} name={(me && me.name) || ""} size={48} />
          <span className="rsc-profile__text">
            <span className="rsc-profile__name">{(me && me.name) || "Minha conta"}</span>
            <span className="rsc-profile__meta">{professionAndRole(me) || "Ver perfil"}</span>
          </span>
          <span className="rsc-chevron"><ChevronIcon /></span>
        </Link>

        {groups.map((group) => (
          <section key={group.title} className="ds-section rsc-group" aria-labelledby={`rsc-${group.title}`}>
            <h2 id={`rsc-${group.title}`} className="ds-section-title">{group.title}</h2>
            <ul className="ds-card rsc-list">
              {group.items.map((item) => (
                <li key={item.to + item.title}>
                  <Link to={item.to} className="rsc-item">
                    <span className="rsc-item__text">
                      <span className="rsc-item__title">{item.title}</span>
                      <span className="rsc-item__subtitle">{item.subtitle}</span>
                    </span>
                    <span className="rsc-chevron"><ChevronIcon /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
