export const restrictedSpeechNotice = 'Área de registros restritos. Leitura automática indisponível nesta área.';

export function normalizeSpeechText(value, limit = 600) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length <= limit ? text : `${text.slice(0, limit).replace(/\s+\S*$/, '')}.`;
}

export function chooseLocalPortugueseVoice(voices = []) {
  const local = voices.filter((voice) => voice.localService === true && /^pt(?:[-_]|$)/i.test(voice.lang || ''));
  return local.find((voice) => /^pt[-_]BR$/i.test(voice.lang)) || local[0] || null;
}

function isVisible(element) {
  if (!element || element.nodeType !== 1 || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  const view = element.ownerDocument?.defaultView;
  for (let current = element; current; current = current.parentElement) {
    const style = view?.getComputedStyle(current);
    if (style?.display === 'none' || style?.visibility === 'hidden' || style?.visibility === 'collapse' || Number(style?.opacity) === 0) return false;
  }
  return element.getClientRects().length > 0;
}

function visibleText(element) {
  if (!isVisible(element)) return '';
  const texts = [];
  const visit = (node) => {
    if (node.nodeType === 3) { texts.push(node.textContent); return; }
    if (node.nodeType !== 1 || !isVisible(node) || node.matches('input, textarea, select, [contenteditable], script, style, svg, [data-speech-ignore], [data-speech-private]')) return;
    for (const child of node.childNodes) visit(child);
  };
  visit(element);
  return normalizeSpeechText(texts.join(' '));
}

function accessibleName(element) {
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const name = labelledBy.split(/\s+/).map((id) => visibleText(element.ownerDocument.getElementById(id))).filter(Boolean).join(' ');
    if (name) return name;
  }
  const label = element.getAttribute('aria-label');
  if (label) return normalizeSpeechText(label);
  if (element.labels?.length) {
    const name = [...element.labels].map(visibleText).filter(Boolean).join(' ');
    if (name) return name;
  }
  return visibleText(element) || element.getAttribute('placeholder') || element.getAttribute('title') || '';
}

/** Only rendered labels and text are eligible. Typed field values never enter speech. */
export function speechContentForElement(start) {
  if (!start || start.nodeType !== 1 || !isVisible(start) || start.closest('[data-speech-ignore]')) return null;
  const privateRegion = start.closest('[data-speech-private]');
  if (privateRegion) return { element: privateRegion, text: restrictedSpeechNotice, private: true };
  const interactive = start.closest('button, a[href], input, select, textarea, [contenteditable], summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"]');
  if (interactive && isVisible(interactive)) {
    const name = accessibleName(interactive);
    const parts = [];
    if (interactive.matches('input, textarea, select, [contenteditable]')) {
      parts.push(name || 'Campo sem rótulo');
      if (interactive.matches('input[type="password"]')) parts.push('campo de senha');
      else if (interactive.matches('select')) parts.push('lista de opções');
      else if (!interactive.matches('input[type="checkbox"], input[type="radio"]')) parts.push('campo de preenchimento');
      if (interactive.required || interactive.getAttribute('aria-required') === 'true') parts.push('obrigatório');
    } else {
      if (!name) return null;
      parts.push(name);
      if (interactive.matches('a[href], [role="link"]')) parts.push('link');
      else parts.push('botão');
    }
    if (interactive.matches('input[type="checkbox"], input[type="radio"]')) parts.push(interactive.checked ? 'marcado' : 'desmarcado');
    else if (interactive.hasAttribute('aria-checked')) parts.push(interactive.getAttribute('aria-checked') === 'true' ? 'marcado' : 'desmarcado');
    if (interactive.hasAttribute('aria-expanded')) parts.push(interactive.getAttribute('aria-expanded') === 'true' ? 'expandido' : 'recolhido');
    if (interactive.hasAttribute('aria-pressed')) parts.push(interactive.getAttribute('aria-pressed') === 'true' ? 'ativado' : 'desativado');
    if (interactive.disabled || interactive.getAttribute('aria-disabled') === 'true') parts.push('indisponível');
    return { element: interactive, text: normalizeSpeechText(parts.join('. ')) };
  }
  const content = start.closest('h1, h2, h3, h4, h5, h6, p, li, dt, dd, td, th, label, figcaption, caption, blockquote, span, strong, small');
  if (!content || content.closest('[data-speech-private], [data-speech-ignore]')) return null;
  const text = visibleText(content);
  return text ? { element: content, text } : null;
}
