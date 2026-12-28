export function contagionBannerMarkup(alert: { kind?: string; headline?: string } | null | undefined, dismissedKey = "") {
  if (!alert?.headline) return "";
  const key = `${alert.kind}:${alert.headline}`;
  if (dismissedKey === key) return "";
  const outbreak = alert.kind === "outbreak";
  const title = outbreak ? "GLOBAL CONTAGION ALERT" : "CONTAGION UPDATE";
  const actions = outbreak
    ? `<button type="button" class="primary" data-contagion-open>OPEN COUNTERS</button><button type="button" class="ghost" data-contagion-dismiss>DISMISS</button>`
    : `<button type="button" class="primary" data-contagion-dismiss>DISMISS</button>`;
  return `<div class="contagion-alert" id="contagionAlert" role="alertdialog" aria-live="assertive"><b>${title}</b><p>${alert.headline}</p><div class="contagion-alert-actions">${actions}</div></div>`;
}
