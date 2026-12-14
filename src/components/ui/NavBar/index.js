import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import "./style.css";
import logo from "../../../assets/images/logo.png";
import Avatar from "../Avatar";
import { useConfirm } from "../ConfirmDialog";
import { useSession } from "../../../auth/SessionProvider";
import { professionAndRole } from "../../../auth/permissions";
import NotificationBell from "../../../features/notifications/NotificationBell";

const svgProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  focusable: "false",
};

const HomeIcon = () => (
  <svg {...svgProps}>
    <path d="M3 11l9-8 9 8" />
    <path d="M5 10v10h14V10" />
    <path d="M10 20v-6h4v6" />
  </svg>
);

const ActivitiesIcon = () => (
  <svg {...svgProps}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

const StudentsIcon = () => (
  <svg {...svgProps}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
    <path d="M16 4.6a3.5 3.5 0 010 6.8" />
    <path d="M18 14.3c2.2.7 3.5 2.6 3.5 5.7" />
  </svg>
);

const AgendaIcon = () => (
  <svg {...svgProps}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18" />
    <path d="M8 3v4" />
    <path d="M16 3v4" />
  </svg>
);

const ResourcesIcon = () => (
  <svg {...svgProps}>
    <circle cx="6" cy="6" r="2" />
    <circle cx="12" cy="6" r="2" />
    <circle cx="18" cy="6" r="2" />
    <circle cx="6" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="18" cy="12" r="2" />
    <circle cx="6" cy="18" r="2" />
    <circle cx="12" cy="18" r="2" />
    <circle cx="18" cy="18" r="2" />
  </svg>
);

/*
 * activePage values (DESIGN_SYSTEM.md §3):
 *   primary : "dashboard" | "agenda" | "students" | "activities" | "reports" | "anamnese" | "resources"
 *   account : "profile" | "notifications"   (no primary item highlighted; tab bar: none / Recursos)
 * Without the prop, the key is derived from the URL (ROUTE_KEYS).
 */
const NAV_ITEMS = [
  { key: "dashboard", path: "/home", label: "Início" },
  { key: "agenda", path: "/agenda", label: "Agenda" },
  { key: "students", path: "/alunos", label: "Alunos" },
  { key: "activities", path: "/activitiesMain", label: "Atividades" },
  { key: "reports", path: "/MainReport", label: "Relatórios", secondary: true },
  { key: "anamnese", path: "/anamnese", label: "Anamneses", secondary: true },
  { key: "resources", path: "/recursos", label: "Recursos" },
];

const TAB_ITEMS = [
  { key: "dashboard", path: "/home", label: "Início", Icon: HomeIcon },
  { key: "agenda", path: "/agenda", label: "Agenda", Icon: AgendaIcon },
  { key: "students", path: "/alunos", label: "Alunos", Icon: StudentsIcon },
  { key: "activities", path: "/activitiesMain", label: "Atividades", Icon: ActivitiesIcon },
  { key: "resources", path: "/recursos", label: "Recursos", Icon: ResourcesIcon },
];

// Keys that are not tabs light up "Recursos" in the mobile tab bar.
const TAB_FALLBACK = {
  reports: "resources",
  anamnese: "resources",
  notifications: "resources",
};

// URL -> key, lowercase prefix match, first hit wins.
const ROUTE_KEYS = [
  ["/home", "dashboard"],
  ["/agenda", "agenda"],
  ["/alunos", "students"],
  ["/editstudent", "students"],
  ["/anamnese/responder", "students"],
  ["/activitiesmain", "activities"],
  ["/activitydetails", "activities"],
  ["/atividades", "activities"],
  ["/createnewactivitie", "activities"],
  ["/groupactivities", "activities"],
  ["/addnotebook", "activities"],
  ["/manage", "activities"],
  ["/groupdetails", "activities"],
  ["/notebookdetails", "activities"],
  ["/groupselect", "activities"],
  ["/session", "activities"],
  ["/mainreport", "reports"],
  ["/reportpacient", "reports"],
  ["/reportsession", "reports"],
  ["/relatorios", "reports"],
  ["/anamnese", "anamnese"],
  ["/notificacoes", "notifications"],
  ["/profile", "profile"],
  ["/perfil", "profile"],
  ["/recursos", "resources"],
  ["/planos", "resources"],
  ["/evolucao", "resources"],
  ["/avaliacoes", "resources"],
  ["/equipe", "resources"],
  ["/ajuda", "resources"],
];

function keyFromPath(pathname) {
  const p = (pathname || "").toLowerCase();
  const hit = ROUTE_KEYS.find(([prefix]) => p.startsWith(prefix));
  return hit ? hit[1] : null;
}

const MENU_ITEMS = [
  { key: "profile", label: "Perfil", path: "/Profile" },
  { key: "team", label: "Equipe", path: "/equipe" },
  { key: "notifications", label: "Preferências de notificação", path: "/perfil/notificacoes" },
  { key: "help", label: "Ajuda", path: "/ajuda" },
  { key: "password", label: "Trocar senha", path: "/perfil/trocar-senha" },
];

function ProfileMenu({ me, onLogout }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.key]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    const first = menuRef.current && menuRef.current.querySelector('[role="menuitem"]');
    if (first) first.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [open]);

  const close = (focusButton) => {
    setOpen(false);
    if (focusButton && buttonRef.current) buttonRef.current.focus();
  };

  const onMenuKeyDown = (e) => {
    const items = Array.from(menuRef.current.querySelectorAll('[role="menuitem"]'));
    const i = items.indexOf(document.activeElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close(true);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(i + 1) % items.length].focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(i - 1 + items.length) % items.length].focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  const name = (me && me.name) || "";
  const subtitle = professionAndRole(me);

  return (
    <div className="ds-nav-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="ds-nav__avatar-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Abrir menu da conta"
        onClick={() => setOpen((v) => !v)}
      >
        <Avatar src={me && me.photoUrl} name={name} size={44} className="ds-nav__avatar" />
      </button>

      {open && (
        <div
          className="ds-nav-menu__panel"
          role="menu"
          aria-label="Conta"
          ref={menuRef}
          onKeyDown={onMenuKeyDown}
        >
          <div className="ds-nav-menu__header">
            <Avatar src={me && me.photoUrl} name={name} size={40} />
            <div className="ds-nav-menu__who">
              <span className="ds-nav-menu__name">{name || "Minha conta"}</span>
              {subtitle && <span className="ds-nav-menu__meta">{subtitle}</span>}
            </div>
          </div>
          <div className="ds-nav-menu__sep" role="separator" />
          {MENU_ITEMS.map((item) => (
            <Link
              key={item.key}
              to={item.path}
              role="menuitem"
              tabIndex={-1}
              className="ds-nav-menu__item"
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <div className="ds-nav-menu__sep" role="separator" />
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            className="ds-nav-menu__item ds-nav-menu__item--danger"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            Sair
          </button>
        </div>
      )}
    </div>
  );
}

function Navbar({ activePage }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { me, logout } = useSession();
  const confirm = useConfirm();

  useEffect(() => {
    document.body.classList.add("ds-has-nav");
    return () => document.body.classList.remove("ds-has-nav");
  }, []);

  const activeKey = activePage || keyFromPath(location.pathname);
  const activeTab = TAB_FALLBACK[activeKey] || activeKey;

  const handleLogout = async () => {
    const ok = await confirm({
      title: "Sair da conta?",
      message: "Você vai precisar entrar de novo para usar o app.",
      confirmLabel: "Confirmar saída",
      cancelLabel: "Cancelar",
      tone: "danger",
    });
    if (ok) logout();
  };

  return (
    <>
      <header className="ds-nav">
        <div className="ds-nav__inner">
          <button
            type="button"
            className="ds-nav__logo-btn"
            onClick={() => navigate("/home")}
            aria-label="Ir para o início"
          >
            <img src={logo} alt="Labirinto do Saber" className="ds-nav__logo" />
          </button>

          <nav className="ds-nav__links" aria-label="Navegação principal">
            {NAV_ITEMS.map((item) => {
              const active = activeKey === item.key;
              return (
                <Link
                  key={item.key}
                  to={item.path}
                  className={`ds-nav__link${item.secondary ? " ds-nav__link--secondary" : ""}${
                    active ? " is-active" : ""
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="ds-nav__user">
            <NotificationBell />
            <ProfileMenu me={me} onLogout={handleLogout} />
          </div>
        </div>
      </header>

      <nav className="ds-tabbar" aria-label="Navegação principal">
        {TAB_ITEMS.map((item) => {
          const active = activeTab === item.key;
          return (
            <Link
              key={item.key}
              to={item.path}
              className={`ds-tabbar__item${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <span className="ds-tabbar__icon" aria-hidden="true">
                <item.Icon />
              </span>
              <span className="ds-tabbar__label">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export default Navbar;
