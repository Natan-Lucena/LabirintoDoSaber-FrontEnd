import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./style.css";
import iconCard from "../../assets/images/caderneta.png";
import SearchBar from "../../components/ui/SearchBar/Search";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner";
import { LoadingState, EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { messageFor } from "../../api/client";
import { getUserId } from "../../auth/sessionStore";
import { listNotebooks, notebookTaskIds } from "../../api/sessions";
import SessionFlowHeader from "../session/SessionFlowHeader";
import { flowStateOut } from "../session/flowState";
import { StartAlert, useFlowGuard, useStartSession } from "../session/useStartSession";

const ITEMS_PER_PAGE = 4;
const CATEGORY_LABELS = {
  reading: "Vocabulário & Leitura",
  writing: "Escrita",
  vocabulary: "Vocabulário",
  comprehension: "Compreensão, Leitura & Vocabulário",
  general: "Geral",
};
const EMPTY_MESSAGE = "Este caderno não tem atividades que possam ser jogadas.";

function SessionNotebookPage() {
  const navigate = useNavigate();
  const { flow, ok } = useFlowGuard();
  const starter = useStartSession();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!ok) return undefined;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    listNotebooks()
      .then((data) => {
        if (cancelled) return;
        const me = getUserId();
        setItems(
          data
            .filter((entry) => {
              const nb = entry.notebook || entry;
              const owner = nb.educator ?? nb.educatorId;
              return owner == null || owner === me;
            })
            .map((entry) => {
              const nb = entry.notebook || entry;
              return {
                id: nb.id || nb._id,
                name: nb.description || nb.name || "Caderno sem nome",
                category: nb.category || "general",
                count: notebookTaskIds(entry).length,
                raw: entry,
              };
            })
        );
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(messageFor(err, { default: "Não foi possível carregar os cadernos." }));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ok, reloadKey]);

  const { clear } = starter;
  const handleSelect = useCallback(
    (item) => {
      setSelected((current) => (current && current.id === item.id ? null : item));
      clear();
    },
    [clear]
  );

  if (!ok) return null;

  const handleBack = () => navigate("/SessionType", { state: flowStateOut(flow) });

  const handleStart = () => {
    if (!selected || starter.starting) return;
    starter.start({
      flow,
      content: { kind: "notebook", id: selected.id, name: selected.name },
      taskIds: notebookTaskIds(selected.raw),
      emptyMessage: EMPTY_MESSAGE,
    });
  };

  const filtered = items.filter(
    (item) => item.name && item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages);
  const pageItems = filtered.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  let body;
  if (loading) {
    body = <LoadingState message="Carregando cadernos..." variant="skeleton" lines={4} />;
  } else if (loadError) {
    body = <ErrorState message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />;
  } else if (pageItems.length === 0) {
    body = (
      <EmptyState
        title={searchTerm ? "Nada encontrado" : "Nenhum caderno disponível"}
        text={searchTerm ? "Nenhum caderno encontrado." : "Crie um caderno para usá-lo em uma sessão."}
      />
    );
  } else {
    body = (
      <>
        <ul className="sflow-list">
          {pageItems.map((item) => {
            const isSelected = !!selected && selected.id === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`sflow-option${isSelected ? " is-selected" : ""}`}
                  aria-pressed={isSelected}
                  disabled={starter.starting}
                  onClick={() => handleSelect(item)}
                >
                  <span className="sflow-option__media">
                    <img src={iconCard} alt="" />
                  </span>
                  <span className="sflow-option__body">
                    <span className="sflow-option__title">{item.name}</span>
                    <span className="ds-badge">
                      {CATEGORY_LABELS[item.category] || item.category}
                    </span>
                    <span className="sflow-option__meta sflow-option__meta--count">
                      {item.count} {item.count === 1 ? "atividade" : "atividades"}
                    </span>
                  </span>
                  <span className="sflow-option__check" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 6L9 17L4 12" />
                        </svg>
                      </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="sflow-pager">
          <PageTurner currentPage={page} totalPages={totalPages} onPageChange={setCurrentPage} />
        </div>
      </>
    );
  }

  return (
    <div className="ds-page sflow-page snb-page">
      <Navbar activePage="activities" />
      <main className="ds-container ds-container--narrow sflow-main">
        <SessionFlowHeader
          step={4}
          title="Selecione o caderno desejado"
          back={{ onClick: handleBack }}
        >
          <SearchBar
            searchTerm={searchTerm}
            setSearchTerm={(value) => {
              setSearchTerm(value);
              setCurrentPage(1);
            }}
            placeholder="Buscar caderno..."
          />
        </SessionFlowHeader>

        <div className="sflow-body">{body}</div>

        <StartAlert error={starter.error} actions={starter.actions} />
        <div className="ds-action-bar sflow-action-bar">
          {selected && <span className="sflow-action-bar__summary">{selected.name}</span>}
          <button
            type="button"
            className="ds-btn ds-btn--primary ds-btn--lg"
            onClick={handleStart}
            disabled={!selected || starter.starting}
          >
            {starter.starting ? "Iniciando..." : "Iniciar Sessão"}
          </button>
        </div>
      </main>
    </div>
  );
}

export default SessionNotebookPage;
