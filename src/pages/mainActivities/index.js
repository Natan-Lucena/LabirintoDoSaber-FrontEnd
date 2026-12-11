import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./style.css";
import Navbar from "../../components/ui/NavBar/index.js";
import PageTurner from "../../components/ui/PageTurner/index.js";
import { BackArrowIcon } from "../../components/ui/BackIcons";
import { EmptyState, ErrorState } from "../../components/ui/StateBlocks";
import { useToast } from "../../components/ui/Toast";
import api from "../../api/client";
import { listNotebooks, listMyGroups } from "../../api/content";
import { useSession } from "../../auth/SessionProvider";
import useTaskSkills from "../../features/activities/useTaskSkills";
import useCatalogList from "../../features/activities/catalog/useCatalogList";
import RecommendedBlock from "../../features/activities/catalog/RecommendedBlock";
import { TaskCard, NotebookCard, GroupCard, SkeletonCards } from "../../features/activities/catalog/CatalogCard";
import { SearchIcon, CloseIcon, PrintIcon, BookIcon, FolderIcon } from "../../features/activities/catalog/icons";
import {
  CATEGORY_OPTIONS,
  TONE_OPTIONS,
  firstNameOf,
  isNotebookOwner,
  isPrintableTask,
} from "../../features/activities/taskUtils";

const ITEMS_PER_PAGE = 6;
const SEARCH_DEBOUNCE_MS = 300;

const ACTIVITY_FORMATS = [
  { key: "all", label: "Todas" },
  { key: "INTERACTIVE", label: "Interativas" },
  { key: "PRINTABLE", label: "Imprimíveis" },
];
const HUB_FORMATS = [
  ...ACTIVITY_FORMATS,
  { key: "notebook", label: "Cadernos" },
  { key: "group", label: "Grupos" },
];

const FORMAT_KEYS = HUB_FORMATS.map((f) => f.key);

function toneAt(index) {
  return TONE_OPTIONS[index % TONE_OPTIONS.length].value;
}

function openTask(navigate, item) {
  if (isPrintableTask(item)) navigate(`/atividades/${encodeURIComponent(item.id)}/imprimir`);
  else navigate("/activityDetails", { state: { activityId: item.id } });
}

function startTask(navigate, item) {
  if (isPrintableTask(item)) navigate(`/atividades/${encodeURIComponent(item.id)}/imprimir`);
  else navigate(`/atividades/${encodeURIComponent(item.id)}/jogar`);
}

function ActivitiesMainPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { userId } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const seeAll = searchParams.get("source") === "LIBRARY";
  const studentId = seeAll ? null : searchParams.get("studentId");

  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [debounced, setDebounced] = useState(() => (searchParams.get("search") || "").trim());
  const [format, setFormat] = useState(() => {
    const f = searchParams.get("format");
    return FORMAT_KEYS.includes(f) ? f : "all";
  });
  const [skill, setSkill] = useState(() => searchParams.get("skill") || "");
  const [category, setCategory] = useState(() => searchParams.get("category") || "");
  const [page, setPage] = useState(1);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const createRef = useRef(null);

  const { skills, loading: skillsLoading, error: skillsError } = useTaskSkills();

  const activityMode = format !== "notebook" && format !== "group";

  // ---- debounce the search sent to the API
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  const apiSearch = debounced.length >= 2 ? debounced : undefined;
  const apiFormat = format === "INTERACTIVE" || format === "PRINTABLE" ? format : undefined;
  const filters = useMemo(
    () => ({ search: apiSearch, format: apiFormat, skill: skill || undefined, category: category || undefined }),
    [apiSearch, apiFormat, skill, category],
  );
  const hasFilters = Boolean(apiSearch || apiFormat || skill || category);

  const notify = useCallback((message) => toast.error(message), [toast]);
  const lib = useCatalogList({
    source: "LIBRARY",
    limit: 4,
    filters,
    enabled: activityMode && !seeAll,
    onNotice: notify,
  });
  const own = useCatalogList({
    source: "EDUCATOR",
    limit: 20,
    filters,
    enabled: activityMode && !seeAll,
    onNotice: notify,
  });
  const all = useCatalogList({
    source: "LIBRARY",
    limit: 20,
    filters,
    enabled: activityMode && seeAll,
    onNotice: notify,
  });

  // ---- notebooks / groups (existing web lists, client-side search)
  const [nb, setNb] = useState({ status: "idle", items: [] });
  const [grp, setGrp] = useState({ status: "idle", items: [] });

  useEffect(() => {
    if (format !== "notebook" || nb.status !== "idle") return;
    setNb({ status: "loading", items: [] });
    listNotebooks()
      .then((items) => setNb({ status: "ready", items }))
      .catch(() => setNb({ status: "error", items: [] }));
  }, [format, nb.status]);

  useEffect(() => {
    if (format !== "group" || grp.status !== "idle") return;
    setGrp({ status: "loading", items: [] });
    listMyGroups()
      .then((items) => setGrp({ status: "ready", items }))
      .catch(() => setGrp({ status: "error", items: [] }));
  }, [format, grp.status]);

  // ---- patient context
  const [studentName, setStudentName] = useState({ id: null, name: "" });
  useEffect(() => {
    if (!studentId) return undefined;
    let cancelled = false;
    api
      .get(`/student/${encodeURIComponent(studentId)}`)
      .then(({ data }) => {
        if (!cancelled) setStudentName({ id: studentId, name: (data && data.name) || "" });
      })
      .catch(() => {
        if (!cancelled) setStudentName({ id: studentId, name: "" });
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);
  const nameReady = studentName.id === studentId;
  const firstName = nameReady ? firstNameOf(studentName.name) : "";

  const clearContext = useCallback(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("studentId");
        return next;
      },
      { replace: true },
    );
  }, [setSearchParams]);

  // ---- create menu: close on outside click
  useEffect(() => {
    const onDown = (e) => {
      if (createRef.current && !createRef.current.contains(e.target)) setIsCreateOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const changeFormat = (key) => {
    setFormat(key);
    setPage(1);
  };
  const changeSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  const goCreate = (path) => {
    setIsCreateOpen(false);
    navigate(path);
  };

  const seeAllLibrary = () => {
    const q = new URLSearchParams({ source: "LIBRARY" });
    if (apiSearch) q.set("search", apiSearch);
    if (apiFormat) q.set("format", apiFormat);
    if (skill) q.set("skill", skill);
    if (category) q.set("category", category);
    navigate(`/activitiesMain?${q.toString()}`);
  };

  const back = () => navigate("/activitiesMain");

  // ---- notebook / group derived lists
  const term = search.trim().toLowerCase();
  const hubItems = useMemo(() => {
    if (format === "notebook") {
      return nb.items
        .filter((entry) => entry && entry.notebook)
        .map((entry, index) => ({
          key: entry.notebook.id,
          id: entry.notebook.id,
          title: entry.notebook.description || "Caderno sem título",
          subtitle:
            entry.taskGroups && entry.taskGroups.length > 0
              ? `${entry.taskGroups.length} grupo(s) de atividades`
              : "Nenhum grupo vinculado",
          tone: toneAt(index),
          foreign: !isNotebookOwner(entry, userId),
        }))
        .filter((it) => !term || it.title.toLowerCase().includes(term));
    }
    if (format === "group") {
      return grp.items
        .map((g, index) => ({
          key: g.id,
          id: g.id,
          title: g.name || "Grupo sem título",
          subtitle:
            g.tasksIds && g.tasksIds.length > 0 ? `${g.tasksIds.length} atividade(s)` : "Nenhuma atividade vinculada",
          tone: toneAt(index),
        }))
        .filter((it) => !term || it.title.toLowerCase().includes(term));
    }
    return [];
  }, [format, nb.items, grp.items, term, userId]);
  const hubState = format === "notebook" ? nb : grp;
  const totalPages = Math.ceil(hubItems.length / ITEMS_PER_PAGE);
  const pagedHub = hubItems.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  // ---- pieces
  const formatList = seeAll ? ACTIVITY_FORMATS : HUB_FORMATS;

  const searchBox = (
    <div className="atv-search-box">
      <SearchIcon className="atv-search-icon" />
      <input
        type="search"
        className="atv-search-input"
        placeholder={activityMode ? "Buscar por habilidade ou tema" : "Buscar por título"}
        aria-label={activityMode ? "Buscar por habilidade ou tema" : "Buscar por título"}
        value={search}
        onChange={(e) => changeSearch(e.target.value)}
      />
    </div>
  );

  const chips = (
    <div className="ds-segmented atv-filters" role="group" aria-label="Filtrar por tipo">
      {formatList.map((f) => (
        <button
          key={f.key}
          type="button"
          aria-pressed={format === f.key}
          className={`ds-segmented__item ${format === f.key ? "is-active" : ""}`}
          onClick={() => changeFormat(f.key)}
        >
          {f.label}
        </button>
      ))}
    </div>
  );

  const selects = activityMode ? (
    <div className="atv-selects">
      <div className="ds-field atv-select-field">
        <label className="ds-label" htmlFor="atv-skill">
          Habilidade
        </label>
        <select
          id="atv-skill"
          className="ds-select"
          value={skill}
          disabled={Boolean(skillsError)}
          onChange={(e) => setSkill(e.target.value)}
        >
          {skillsError ? (
            <option value="">Habilidades indisponíveis</option>
          ) : (
            <>
              <option value="">{skillsLoading ? "Carregando..." : "Todas"}</option>
              {skills.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </>
          )}
        </select>
      </div>
      <div className="ds-field atv-select-field">
        <label className="ds-label" htmlFor="atv-category">
          Categoria
        </label>
        <select id="atv-category" className="ds-select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas</option>
          {CATEGORY_OPTIONS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  ) : null;

  const loadMoreButton = (list) =>
    list.nextCursor ? (
      <div className="atv-more">
        <button type="button" className="ds-btn ds-btn--secondary" onClick={list.loadMore} disabled={list.loadingMore}>
          {list.loadingMore ? "Carregando..." : "Carregar mais"}
        </button>
      </div>
    ) : null;

  const errorBlock = (retry) => (
    <ErrorState message="Não foi possível carregar as atividades." onRetry={retry} title="Algo deu errado" />
  );

  const grid = (items) => (
    <div className="atv-grid">
      {items.map((item) => (
        <TaskCard key={item.id} item={item} onOpen={(it) => openTask(navigate, it)} />
      ))}
    </div>
  );

  const libraryEmpty = (
    <EmptyState
      className="atv-empty"
      icon={<BookIcon size={26} />}
      title="Ainda não há atividades prontas."
      text={hasFilters ? "Ajuste a busca ou os filtros selecionados." : undefined}
    />
  );

  const bothFailed = lib.status === "error" && own.status === "error";
  const retryBoth = () => {
    lib.reload();
    own.reload();
  };

  let body;
  if (seeAll) {
    body = (
      <section className="atv-section">
        {all.status === "loading" || all.status === "idle" ? (
          <SkeletonCards count={6} />
        ) : all.status === "error" ? (
          errorBlock(all.reload)
        ) : all.items.length === 0 ? (
          libraryEmpty
        ) : (
          <>
            {grid(all.items)}
            {loadMoreButton(all)}
          </>
        )}
      </section>
    );
  } else if (!activityMode) {
    body = (
      <section className="atv-section">
        {hubState.status === "loading" || hubState.status === "idle" ? (
          <SkeletonCards count={6} />
        ) : hubState.status === "error" ? (
          <ErrorState
            message={format === "notebook" ? "Não foi possível carregar os cadernos." : "Não foi possível carregar os grupos."}
            onRetry={() => (format === "notebook" ? setNb({ status: "idle", items: [] }) : setGrp({ status: "idle", items: [] }))}
          />
        ) : hubItems.length === 0 ? (
          <EmptyState
            className="atv-empty"
            icon={format === "notebook" ? <BookIcon size={26} /> : <FolderIcon size={26} />}
            title={term || hubState.items.length > 0 ? "Nenhum conteúdo encontrado" : format === "notebook" ? "Nenhum caderno ainda" : "Nenhum grupo ainda"}
            text={
              term || hubState.items.length > 0
                ? "Tente ajustar a busca."
                : 'Use "Criar novo conteúdo" para começar.'
            }
          />
        ) : (
          <>
            <div className="atv-grid">
              {pagedHub.map((it) =>
                format === "notebook" ? (
                  <NotebookCard
                    key={it.key}
                    title={it.title}
                    subtitle={it.subtitle}
                    tone={it.tone}
                    foreign={it.foreign}
                    onClick={() => navigate("/NotebookDetails", { state: { notebookId: it.id } })}
                  />
                ) : (
                  <GroupCard
                    key={it.key}
                    title={it.title}
                    subtitle={it.subtitle}
                    tone={it.tone}
                    onClick={() => navigate("/GroupDetails", { state: { groupId: it.id } })}
                  />
                ),
              )}
            </div>
            <PageTurner currentPage={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </section>
    );
  } else if (bothFailed) {
    body = <section className="atv-section">{errorBlock(retryBoth)}</section>;
  } else {
    body = (
      <>
        <section className="atv-section" aria-labelledby="atv-lib-title">
          <div className="atv-section-head">
            <h2 className="ds-section-title atv-section-title" id="atv-lib-title">
              Atividades prontas
            </h2>
            {lib.status === "ready" && lib.items.length > 0 ? (
              <button type="button" className="ds-link atv-see-all" onClick={seeAllLibrary}>
                Ver todas
              </button>
            ) : null}
          </div>
          {lib.status === "loading" || lib.status === "idle" ? (
            <SkeletonCards count={4} />
          ) : lib.status === "error" ? (
            errorBlock(lib.reload)
          ) : lib.items.length === 0 ? (
            libraryEmpty
          ) : (
            grid(lib.items)
          )}
        </section>

        <section className="atv-section" aria-labelledby="atv-own-title">
          <div className="atv-section-head">
            <h2 className="ds-section-title atv-section-title" id="atv-own-title">
              Minhas atividades
            </h2>
          </div>
          {own.status === "loading" || own.status === "idle" ? (
            <SkeletonCards count={6} />
          ) : own.status === "error" ? (
            errorBlock(own.reload)
          ) : own.items.length === 0 ? (
            hasFilters ? (
              <EmptyState
                className="atv-empty"
                icon={<SearchIcon size={26} />}
                title="Nenhuma atividade encontrada"
                text="Ajuste a busca ou os filtros selecionados."
              />
            ) : (
              <EmptyState
                className="atv-empty"
                icon={<PrintIcon size={26} />}
                title="Você ainda não criou atividades."
                text="Use “Criar novo conteúdo” para criar ou duplique uma atividade pronta."
              />
            )
          ) : (
            <>
              {grid(own.items)}
              {loadMoreButton(own)}
            </>
          )}
        </section>
      </>
    );
  }

  return (
    <div className="ds-page atv-page">
      <Navbar activePage="activities" />

      <main className="ds-container atv-content">
        <header className="ds-page-header atv-header">
          {seeAll ? (
            <div className="ds-page-header__text atv-topbar">
              <button type="button" className="ds-back-btn" aria-label="Voltar" onClick={back}>
                <BackArrowIcon />
              </button>
              <div className="atv-header-text">
                <h1 className="ds-page-header__title">Atividades prontas</h1>
              </div>
            </div>
          ) : (
            <>
              <div className="ds-page-header__text atv-header-text">
                <h1 className="ds-page-header__title">Atividades</h1>
                <p className="ds-page-header__subtitle">Gerencie cadernos, grupos e atividades</p>
              </div>

              <div className="ds-page-header__actions atv-header-actions">
                <div className="atv-create-wrapper" ref={createRef}>
                  <button
                    type="button"
                    className={`ds-btn ds-btn--primary atv-create-btn ${isCreateOpen ? "is-open" : ""}`}
                    aria-haspopup="menu"
                    aria-expanded={isCreateOpen}
                    onClick={() => setIsCreateOpen(!isCreateOpen)}
                  >
                    <span className="atv-create-plus" aria-hidden="true">
                      +
                    </span>
                    Criar novo conteúdo
                    <svg
                      className="atv-create-chevron"
                      width="12"
                      height="8"
                      viewBox="0 0 13 8"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                    >
                      <path d="M0.5 0.5L6.5 6.5L12.5 0.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                  {isCreateOpen && (
                    <div className="atv-create-menu" role="menu">
                      <button type="button" role="menuitem" onClick={() => goCreate("/addNotebook")}>
                        Criar Caderno
                      </button>
                      <button type="button" role="menuitem" onClick={() => goCreate("/GroupActivities")}>
                        Criar Grupo de Atividades
                      </button>
                      <button type="button" role="menuitem" onClick={() => goCreate("/CreateNewActivitie")}>
                        Criar Atividade
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </header>

        {searchBox}
        {chips}
        {selects}

        {studentId && activityMode ? (
          <div className="atv-context">
            <span className="ds-chip is-active atv-context-chip">
              Para: {nameReady && firstName ? firstName : "paciente"}
              <button
                type="button"
                className="atv-context-clear"
                aria-label="Remover paciente do contexto"
                onClick={clearContext}
              >
                <CloseIcon />
              </button>
            </span>
          </div>
        ) : null}

        {studentId && activityMode && nameReady ? (
          <RecommendedBlock
            studentId={studentId}
            firstName={firstName}
            onOpen={(it) => openTask(navigate, it)}
            onStart={(it) => startTask(navigate, it)}
            onInvalidContext={clearContext}
          />
        ) : null}

        {body}
      </main>
    </div>
  );
}

export default ActivitiesMainPage;
