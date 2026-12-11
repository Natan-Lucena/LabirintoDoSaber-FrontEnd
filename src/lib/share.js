// "Imprimir" = window.print() with the print stylesheet (global.css @media print).
// "Enviar/Compartilhar" = navigator.share when available, else clipboard / download.

/** Opens the browser print dialog. Cancelling it is not an error. */
export function printPage() {
  window.print();
}

export async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(ta);
  return ok;
}

/**
 * Share text (and optionally files). Resolves to "shared" | "copied" | "cancelled".
 * Throws only when neither share nor clipboard works.
 */
export async function shareText({ title, text, files } = {}) {
  const data = { title, text };
  if (files && files.length && navigator.canShare && navigator.canShare({ files })) {
    data.files = files;
  }
  if (navigator.share) {
    try {
      await navigator.share(data);
      return "shared";
    } catch (err) {
      if (err && err.name === "AbortError") return "cancelled";
      // fall through to the clipboard
    }
  }
  const ok = await copyToClipboard(text || "");
  if (!ok) throw new Error("SHARE_UNAVAILABLE");
  return "copied";
}

/** Download a Blob with a file name (never put patient/child names in file names). */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
