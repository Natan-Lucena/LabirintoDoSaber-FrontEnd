// Shared pieces of the invite flows (public /convite and logged-in /perfil/entrar-equipe).
// Never log invite codes, never put them in a URL, never store them.
import React, { useEffect, useRef, useState } from "react";
import { getApiError, messageFor } from "../../api/client";
import {
  getInvitePreview,
  isValidInviteCode,
  normalizeInviteCode,
} from "../../api/clinic";
import { roleLabel } from "../../auth/permissions";
import { formatDateShort } from "../../lib/dates";
import "./style.css";

export const FORMAT_MESSAGE =
  "O código tem 8 letras e números (sem 0, O, 1 e I).";
export const INVALID_INVITE_MESSAGE =
  "Convite inválido ou vencido. Peça um novo código para quem convidou você.";
export const RATE_LIMIT_MESSAGE =
  "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
export const ALREADY_EXISTS_MESSAGE =
  "Já existe uma conta com este e-mail. Entre com ela e use 'Entrar numa equipe' no perfil.";
export const ALREADY_IN_CLINIC_MESSAGE =
  "Você já faz parte de uma equipe. Saia dela antes de entrar em outra.";
export const NETWORK_MESSAGE =
  "Não foi possível conectar. Verifique sua internet e tente novamente.";
export const DEFAULT_MESSAGE = "Não foi possível concluir. Tente novamente.";

/** Message for any error of the invite flows. */
export function inviteErrorMessage(err) {
  return messageFor(err, {
    INVITE_INVALID: INVALID_INVITE_MESSAGE,
    404: INVALID_INVITE_MESSAGE,
    TOO_MANY_REQUESTS: RATE_LIMIT_MESSAGE,
    429: RATE_LIMIT_MESSAGE,
    EDUCATOR_ALREADY_EXISTS: ALREADY_EXISTS_MESSAGE,
    ALREADY_IN_CLINIC: ALREADY_IN_CLINIC_MESSAGE,
    network: NETWORK_MESSAGE,
    timeout: NETWORK_MESSAGE,
    default: DEFAULT_MESSAGE,
  });
}

/** True when the backend says the invite is invalid/expired/used/revoked. */
export function isInviteInvalidError(err) {
  const e = getApiError(err);
  return e.code === "INVITE_INVALID" || e.status === 404;
}

export function formatErrorFor(code) {
  const n = normalizeInviteCode(code);
  return n.length >= 8 && !isValidInviteCode(n) ? FORMAT_MESSAGE : "";
}

/**
 * Code step: field + "Continuar". Calls onPreview(code, preview) on success.
 * initialCode: prefill (normalised). autoPreview: preview once on mount when valid.
 * initialError: message shown on mount (e.g. invite invalid after a failed register).
 */
export function InviteCodeForm({
  idPrefix = "inv",
  initialCode = "",
  autoPreview = false,
  initialError = "",
  onPreview,
}) {
  const startCode = normalizeInviteCode(initialCode).slice(0, 16);
  const [code, setCode] = useState(startCode);
  const [touched, setTouched] = useState(!!startCode);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState(initialError);
  const autoRef = useRef(false);
  const mountedRef = useRef(true);
  const onPreviewRef = useRef(onPreview);
  onPreviewRef.current = onPreview;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const valid = isValidInviteCode(code);
  const formatError = touched ? formatErrorFor(code) : "";
  const shortInitial =
    touched && startCode && code === startCode && !valid ? FORMAT_MESSAGE : "";
  const shownFormatError = formatError || shortInitial;

  async function run(value) {
    const normalized = normalizeInviteCode(value);
    if (!isValidInviteCode(normalized)) {
      setTouched(true);
      setApiError(FORMAT_MESSAGE);
      return;
    }
    setBusy(true);
    setApiError("");
    try {
      const preview = await getInvitePreview(normalized);
      if (!mountedRef.current) return;
      setBusy(false);
      onPreviewRef.current(normalized, preview);
    } catch (err) {
      if (!mountedRef.current) return;
      setBusy(false);
      setApiError(inviteErrorMessage(err));
    }
  }

  useEffect(() => {
    if (!autoPreview || autoRef.current) return;
    autoRef.current = true;
    if (isValidInviteCode(startCode)) run(startCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onChange(e) {
    setCode(normalizeInviteCode(e.target.value).slice(0, 16));
    setTouched(true);
    setApiError("");
  }

  function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    run(code);
  }

  const inputId = `${idPrefix}-code`;
  const errId = `${idPrefix}-code-error`;
  const message = shownFormatError || apiError;

  return (
    <form className="inv-code-form" onSubmit={onSubmit} noValidate>
      <div className="ds-field">
        <label className="ds-label" htmlFor={inputId}>
          Código do convite
        </label>
        <input
          id={inputId}
          className="ds-input ds-input--lg inv-code-input"
          type="text"
          inputMode="text"
          value={code}
          onChange={onChange}
          maxLength={24}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="AB3K7MPQ"
          aria-invalid={message ? "true" : undefined}
          aria-describedby={message ? errId : undefined}
          disabled={busy}
        />
      </div>
      <div id={errId} role="alert" className={message ? "inv-code-error" : "ds-sr-only"}>
        {message}
      </div>
      <button
        type="submit"
        className="ds-btn ds-btn--primary ds-btn--lg ds-btn--block"
        disabled={!valid || busy}
      >
        {busy ? "Verificando..." : "Continuar"}
      </button>
    </form>
  );
}

/** "Você foi convidada(o) para a equipe X como Y. Vale até dd/mm." + actions as children. */
export function InvitePreviewCard({ preview, children }) {
  if (!preview) return null;
  return (
    <div className="inv-preview" role="group" aria-label="Convite">
      <p className="inv-preview__text">
        Você foi convidada(o) para a equipe <strong>{preview.clinicName}</strong>{" "}
        como <strong>{roleLabel(preview.role)}</strong>.
        {preview.expiresAt ? ` Vale até ${formatDateShort(preview.expiresAt)}.` : ""}
      </p>
      {children ? <div className="inv-preview__actions">{children}</div> : null}
    </div>
  );
}
