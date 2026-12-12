// Notices shown on the login page ("/"). Carried ONLY in router state:
//   navigate("/", { state: { authNotice: "SESSION_EXPIRED" } })
// Never in the URL (invite codes and e-mails must not reach the login URL or logs).
// The Login page (F1) renders: const notice = useAuthNotice(); notice && <p role="status">{notice.message}</p>
import { useLocation } from "react-router-dom";

export const AUTH_NOTICES = {
  SESSION_EXPIRED: "Sua sessão expirou. Entre novamente.",
  PASSWORD_RESET: "Senha alterada. Entre com a nova senha.",
  ACCOUNT_CREATED: "Conta criada. Entre com seu e-mail e senha.",
  INVITE_EXISTING_ACCOUNT:
    "Entre na sua conta e use 'Entrar numa equipe' no perfil com o código do convite.",
};

/** { key, message } for location.state.authNotice, or null. */
export function useAuthNotice() {
  const location = useLocation();
  const key = location.state && location.state.authNotice;
  if (!key || !AUTH_NOTICES[key]) return null;
  return { key, message: AUTH_NOTICES[key] };
}
