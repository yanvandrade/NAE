import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Accessibility, Contrast, MousePointer2, Square, Volume2, X } from 'lucide-react';
import { chooseLocalPortugueseVoice, speechContentForElement } from '../lib/speech.js';
import { parseVisualPreferences, visualPreferencesKey } from '../lib/accessibilityPreferences.js';

function readPreferences() {
  try {
    return parseVisualPreferences(localStorage.getItem(visualPreferencesKey));
  } catch { return parseVisualPreferences(null); }
}

export default function AccessibilityTools({ routeKey, open, onOpenChange, suspended = false }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open === undefined ? internalOpen : open;
  const [enabled, setEnabled] = useState(false);
  const [voices, setVoices] = useState([]);
  const [voicesReady, setVoicesReady] = useState(false);
  const [rate, setRate] = useState(1);
  const [preferences, setPreferences] = useState(readPreferences);
  const [status, setStatus] = useState('');
  const launcherRef = useRef(null);
  const headingRef = useRef(null);
  const timeoutRef = useRef(null);
  const pendingRef = useRef(null);
  const lastSpokenRef = useRef(null);
  const utteranceRef = useRef(null);
  const speechSequence = useRef(0);
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;
  const panelId = useId();
  const headingId = useId();
  const descriptionId = useId();
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const voice = useMemo(() => chooseLocalPortugueseVoice(voices), [voices]);

  const changeOpen = useCallback((next, restoreFocus = false) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
    if (next) window.dispatchEvent(new CustomEvent('nae-floating-panel-open', { detail: 'accessibility' }));
    if (restoreFocus) requestAnimationFrame(() => {
      if (!suspendedRef.current && !document.querySelector('[aria-modal="true"]')) launcherRef.current?.focus({ preventScroll: true });
    });
  }, [open, onOpenChange]);

  const cancelSpeech = useCallback(() => {
    window.clearTimeout(timeoutRef.current);
    timeoutRef.current = null; pendingRef.current = null;
    speechSequence.current += 1;
    if (supported) window.speechSynthesis.cancel();
    utteranceRef.current = null;
  }, [supported]);
  const stopReading = useCallback(() => {
    setEnabled(false); cancelSpeech(); lastSpokenRef.current = null;
    setStatus('Leitura desativada.');
  }, [cancelSpeech]);

  useEffect(() => {
    if (!supported) return;
    const updateVoices = () => {
      const available = window.speechSynthesis.getVoices();
      setVoices(available);
      if (available.length) setVoicesReady(true);
    };
    updateVoices();
    window.speechSynthesis.addEventListener('voiceschanged', updateVoices);
    const timer = window.setTimeout(() => { updateVoices(); setVoicesReady(true); }, 1200);
    return () => { window.clearTimeout(timer); window.speechSynthesis.removeEventListener('voiceschanged', updateVoices); };
  }, [supported]);

  useEffect(() => {
    document.body.classList.toggle('nae-high-contrast', preferences.theme !== 'default');
    document.body.dataset.contrastTheme = preferences.theme;
    document.body.classList.toggle('nae-reduced-motion', preferences.reducedMotion);
    try { localStorage.setItem(visualPreferencesKey, JSON.stringify(preferences)); } catch { /* Preferences work even when storage is unavailable. */ }
  }, [preferences]);

  useEffect(() => {
    if (isOpen && !suspended) {
      const frame = requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
      return () => cancelAnimationFrame(frame);
    }
  }, [isOpen, suspended]);
  useEffect(() => {
    const otherPanel = (event) => { if (event.detail !== 'accessibility' && isOpen) changeOpen(false); };
    window.addEventListener('nae-floating-panel-open', otherPanel);
    return () => window.removeEventListener('nae-floating-panel-open', otherPanel);
  }, [isOpen, changeOpen]);
  useEffect(() => {
    cancelSpeech(); lastSpokenRef.current = null;
  }, [routeKey, suspended, cancelSpeech]);
  useEffect(() => () => cancelSpeech(), [cancelSpeech]);

  const speak = useCallback((text, element = null) => {
    if (!supported || !voice || suspendedRef.current) return;
    const recent = lastSpokenRef.current;
    if (utteranceRef.current && recent?.text === text && recent.element === element) return;
    cancelSpeech();
    const sequence = speechSequence.current;
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.voice = voice; utterance.lang = voice.lang || 'pt-BR'; utterance.rate = rate;
    utterance.onstart = () => { if (sequence === speechSequence.current) setStatus('Lendo em voz alta.'); };
    utterance.onend = () => { if (sequence === speechSequence.current) { utteranceRef.current = null; setStatus('Leitura concluída.'); } };
    utterance.onerror = (event) => {
      if (sequence !== speechSequence.current || ['interrupted', 'canceled'].includes(event.error)) return;
      setEnabled(false); setStatus('Não foi possível iniciar a voz. Tente ativar a leitura novamente.');
    };
    utteranceRef.current = utterance;
    lastSpokenRef.current = { text, element, at: Date.now() };
    window.speechSynthesis.speak(utterance);
  }, [supported, voice, rate, cancelSpeech]);

  useEffect(() => {
    if (!enabled || !voice || suspended) return;
    const schedule = (element, delay) => {
      const content = speechContentForElement(element);
      if (!content) return;
      if (pendingRef.current?.element === content.element && pendingRef.current?.text === content.text) return;
      if (utteranceRef.current && lastSpokenRef.current?.element === content.element && lastSpokenRef.current?.text === content.text) return;
      cancelSpeech(); pendingRef.current = content;
      timeoutRef.current = window.setTimeout(() => {
        pendingRef.current = null;
        const current = speechContentForElement(content.element);
        if (current?.text === content.text && current.element.isConnected) speak(current.text, current.element);
      }, delay);
    };
    const point = (event) => { if (!event.pointerType || event.pointerType === 'mouse') schedule(event.target, 650); };
    const focus = (event) => schedule(event.target, 180);
    const leave = (event) => {
      const current = pendingRef.current || lastSpokenRef.current;
      if (!current?.element || !current.element.contains(event.target) || (event.relatedTarget?.nodeType === 1 && current.element.contains(event.relatedTarget))) return;
      cancelSpeech();
    };
    document.addEventListener('pointerover', point);
    document.addEventListener('focusin', focus);
    document.addEventListener('pointerout', leave);
    document.addEventListener('focusout', leave);
    return () => {
      document.removeEventListener('pointerover', point); document.removeEventListener('focusin', focus);
      document.removeEventListener('pointerout', leave); document.removeEventListener('focusout', leave); cancelSpeech();
    };
  }, [enabled, voice, suspended, speak, cancelSpeech]);
  useEffect(() => {
    const escape = (event) => {
      if (event.key !== 'Escape' || suspended || (!isOpen && !enabled)) return;
      stopReading();
      if (isOpen) { event.preventDefault(); event.stopPropagation(); changeOpen(false, true); }
    };
    document.addEventListener('keydown', escape, true);
    return () => document.removeEventListener('keydown', escape, true);
  }, [isOpen, enabled, suspended, stopReading, changeOpen]);

  const toggleReading = () => {
    if (enabled) { stopReading(); return; }
    if (!voice || !supported) return;
    setEnabled(true);
    speak('Leitura ativada. Aponte para um texto ou navegue com a tecla Tab. Pressione Escape para parar.');
  };
  const unavailable = !supported ? 'A leitura em voz alta não está disponível neste navegador.' : !voicesReady ? 'Carregando vozes do dispositivo…' : !voice ? 'Nenhuma voz local em português está disponível. Você pode usar o leitor de tela do dispositivo.' : '';

  return <div className="nae-a11y" data-assistive-widget data-speech-ignore hidden={suspended}>
    <button type="button" ref={launcherRef} className={`nae-a11y-launcher ${enabled ? 'is-reading' : ''}`} aria-label="Recursos de acessibilidade" title="Recursos de acessibilidade" aria-expanded={Boolean(isOpen)} aria-controls={panelId} onClick={() => changeOpen(!isOpen)}><Accessibility size={24} aria-hidden="true" /><span className="nae-a11y-sr-only">Acessibilidade</span></button>
    {isOpen && <section className="nae-a11y-panel" id={panelId} role="dialog" aria-modal="false" aria-labelledby={headingId} aria-describedby={descriptionId}>
      <header className="nae-a11y-header"><div><h2 id={headingId} ref={headingRef} tabIndex={-1}>Acessibilidade</h2><p>Escolha como navegar.</p></div><button type="button" className="nae-a11y-icon-button" aria-label="Fechar recursos de acessibilidade" onClick={() => changeOpen(false, true)}><X size={20} aria-hidden="true" /></button></header>
      <div className="nae-a11y-content">
        <p id={descriptionId} className="nae-a11y-intro">A leitura em voz alta é opcional e complementa o leitor de tela do seu dispositivo.</p>
        <section className="nae-a11y-section"><h3><Volume2 size={18} aria-hidden="true" />Leitura em voz alta</h3>
          <button type="button" className="nae-a11y-option" aria-pressed={enabled} disabled={!voice || !supported} onClick={toggleReading}><MousePointer2 size={19} aria-hidden="true" /><span><strong>Ler ao apontar e ao focar</strong><small>{enabled ? 'Ativado' : 'Desativado'}</small></span><i aria-hidden="true" className={enabled ? 'is-on' : ''} /></button>
          {unavailable && <p className="nae-a11y-unavailable">{unavailable}</p>}
          <label className="nae-a11y-rate">Velocidade da leitura <span>{rate.toFixed(1).replace('.', ',')}×</span><input type="range" min="0.8" max="1.3" step="0.1" value={rate} disabled={!voice || !supported} onChange={(event) => setRate(Number(event.target.value))} /></label>
          <button type="button" className="nae-a11y-stop" disabled={!enabled} onClick={stopReading}><Square size={15} aria-hidden="true" />Parar leitura <kbd>Esc</kbd></button>
          <p className="nae-a11y-description">Aponte para um texto por um instante ou use Tab. Senhas, valores de campos e registros restritos não são lidos automaticamente.</p>
        </section>
        <section className="nae-a11y-section"><h3><Contrast size={18} aria-hidden="true" />Conforto visual</h3>
          <fieldset className="nae-a11y-themes"><legend>Aparência</legend>
            {[
              ['default', 'Padrão', 'Cores originais do NAE'],
              ['dark', 'Alto contraste escuro', 'Fundo preto, texto branco e links amarelos'],
              ['light', 'Alto contraste claro', 'Fundo branco, texto escuro e links azuis'],
            ].map(([theme, label, description]) => <label key={theme} className={`nae-a11y-theme ${preferences.theme === theme ? 'is-selected' : ''}`}>
              <input type="radio" name={`${panelId}-theme`} value={theme} checked={preferences.theme === theme} onChange={() => setPreferences((current) => ({ ...current, theme }))} />
              <span className={`nae-a11y-swatch is-${theme}`} aria-hidden="true">Aa</span>
              <span><strong>{label}</strong><small>{description}</small></span>
            </label>)}
          </fieldset>
          <p className="nae-a11y-description">Escolha a combinação mais confortável. As cores de alto contraste do sistema têm prioridade.</p>
          <button type="button" className="nae-a11y-option" aria-pressed={preferences.reducedMotion} onClick={() => setPreferences((current) => ({ ...current, reducedMotion: !current.reducedMotion }))}><span><strong>Reduzir movimento</strong><small>Minimiza animações e transições</small></span><i aria-hidden="true" className={preferences.reducedMotion ? 'is-on' : ''} /></button>
        </section>
        <p className="nae-a11y-description">Para ampliar toda a página, use o zoom do navegador: Ctrl e + no Windows ou ⌘ e + no Mac. Para restaurar, use Ctrl/⌘ e 0.</p>
        <p className="nae-a11y-status" role="status" aria-live="polite" aria-atomic="true">{status}</p>
      </div>
    </section>}
  </div>;
}
