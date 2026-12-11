import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";

import "./style.css";
import logo from "../../../assets/images/logo.png";
import iconProfile from "../../../assets/images/icon_profile.png";

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL;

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

const ReportsIcon = () => (
  <svg {...svgProps}>
    <path d="M4 20V10" />
    <path d="M10 20V4" />
    <path d="M16 20v-7" />
    <path d="M22 20H2" />
  </svg>
);

const AnamneseIcon = () => (
  <svg {...svgProps}>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1" />
    <path d="M9 11h6" />
    <path d="M9 15h6" />
  </svg>
);

const NAV_ITEMS = [
  { key: "dashboard", path: "/home", label: "Tela Inicial", short: "Início", Icon: HomeIcon },
  { key: "activities", path: "/activitiesMain", label: "Atividades", short: "Atividades", Icon: ActivitiesIcon },
  { key: "students", path: "/alunos", label: "Alunos", short: "Alunos", Icon: StudentsIcon },
  { key: "reports", path: "/MainReport", label: "Relatórios", short: "Relatórios", Icon: ReportsIcon },
  { key: "anamnese", path: "/anamnese", label: "Anamneses", short: "Anamneses", Icon: AnamneseIcon },
];

// Adicionamos a prop 'activePage' aqui
function Navbar({ activePage }) {
  const [userName, setUserName] = useState("");
  const [userPhotoUrl, setUserPhotoUrl] = useState(iconProfile);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    document.body.classList.add("ds-has-nav");
    return () => document.body.classList.remove("ds-has-nav");
  }, []);

  useEffect(() => {
    const fetchEducator = async () => {
      try {
        const token = localStorage.getItem("authToken");
        const config = { headers: { Authorization: `Bearer ${token}` } };

        const userResponse = await axios.get(
          `${API_BASE_URL}/educator/me`,
          config
        );

        const data = userResponse.data || {};
        const avatar = data.photoUrl || data._photoUrl || iconProfile;

        setUserName(data.name || "");
        setUserPhotoUrl(avatar);
      } catch (error) {
        console.error("Erro ao carregar dados do educador na navbar:", error);
      }
    };

    fetchEducator();
  }, []);

  // Nova função para verificar qual item deve ficar ativo
  const checkActive = (menuName, path) => {
    // 1. Prioridade: Se a prop activePage foi passada, usamos ela
    if (activePage) {
      return activePage === menuName;
    }

    // 2. Fallback: Se não passou prop, tenta adivinhar pela URL
    if (path === "/home") return location.pathname === "/home";
    return location.pathname.startsWith(path);
  };

  const items = NAV_ITEMS.map((item) => ({
    ...item,
    active: checkActive(item.key, item.path),
  }));

  return (
    <>
      <header className="ds-nav">
        <div className="ds-nav__inner">
          <img src={logo} alt="Labirinto do Saber" className="ds-nav__logo" />

          <nav className="ds-nav__links" aria-label="Navegação principal">
            {items.map((item) => (
              <Link
                key={item.key}
                to={item.path}
                className={`ds-nav__link${item.active ? " is-active" : ""}`}
                aria-current={item.active ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="ds-nav__user">
            <button
              type="button"
              className="ds-nav__avatar-btn"
              onClick={() => navigate("/Profile")}
              aria-label="Abrir perfil"
            >
              <img
                className="ds-nav__avatar"
                src={userPhotoUrl}
                alt={userName || "Perfil"}
              />
            </button>
          </div>
        </div>
      </header>

      <nav className="ds-tabbar" aria-label="Navegação principal">
        {items.map((item) => (
          <Link
            key={item.key}
            to={item.path}
            className={`ds-tabbar__item${item.active ? " is-active" : ""}`}
            aria-current={item.active ? "page" : undefined}
          >
            <span className="ds-tabbar__icon" aria-hidden="true">
              <item.Icon />
            </span>
            <span className="ds-tabbar__label">{item.short}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

export default Navbar;
