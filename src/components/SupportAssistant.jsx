import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowRight, CircleHelp, MessageCircle, Send, Trash2, X } from 'lucide-react';
import { getSupportAnswer, getSupportSuggestions, redactSupportQuestion, supportTopics } from '../lib/supportKnowledge.js';
import { canAccessPage } from '../lib/permissions.js';

const introduction = () => [{ id: 'welcome', role: 'assistant', paragraphs: ['Olá! Posso ajudar você a usar o NAE. Escolha um assunto abaixo ou escreva sua dúvida.'] }];

export default function SupportAssistant({ currentPage = '', isAuthenticated = false, demo = false, permissions = [], onNavigate, onOpenAccessibility, onOpenHelp, suspended = false, open, onOpenChange }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const expanded = open ?? internalOpen;
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState(introduction);
  const [showTopics, setShowTopics] = useState(false);
  const [notice, setNotice] = useState('');
  const launcherRef = useRef(null);
  const fieldRef = useRef(null);
  const logRef = useRef(null);
  const sequence = useRef(0);
  const id = useId();
  const suggestions = useMemo(() => getSupportSuggestions(currentPage, isAuthenticated), [currentPage, isAuthenticated]);

  const changeOpen = (next) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const close = (restoreFocus = true) => {
    changeOpen(false);
    if (restoreFocus) launcherRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (suspended && expanded) {
      if (open === undefined) setInternalOpen(false);
      onOpenChange?.(false);
    }
  }, [suspended, expanded, open, onOpenChange]);
  useEffect(() => {
    if (!expanded || suspended) return;
    fieldRef.current?.focus({ preventScroll: true });
  }, [expanded, suspended]);
  useEffect(() => {
    if (expanded && !suspended && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, expanded, suspended]);
  useEffect(() => {
    // A conversa pertence apenas a esta sessão de interface.
    setMessages(introduction()); setQuestion(''); setNotice(''); setShowTopics(false);
  }, [isAuthenticated]);

  const submitQuestion = (value) => {
    const submitted = value.trim();
    if (!submitted) return;
    const response = getSupportAnswer(submitted, { currentPage, isAuthenticated, demo, permissions });
    const sequenceId = ++sequence.current;
    setMessages((current) => [...current, { id: `question-${sequenceId}`, role: 'user', paragraphs: [redactSupportQuestion(submitted)] }, { ...response, id: `answer-${sequenceId}`, role: 'assistant' }].slice(-24));
    setQuestion(''); setNotice(''); setShowTopics(false);
    fieldRef.current?.focus({ preventScroll: true });
  };
  const availableAction = (action) => action && ((action.type === 'navigate' && onNavigate && isAuthenticated && canAccessPage({ permissions }, action.page)) || (action.type === 'accessibility' && onOpenAccessibility) || (action.type === 'help' && onOpenHelp));
  const performAction = (action) => {
    close(false);
    if (action.type === 'navigate') onNavigate?.(action.page);
    else if (action.type === 'accessibility') onOpenAccessibility?.();
    else if (action.type === 'help') onOpenHelp?.();
  };

  if (suspended) return null;
  return <div className="nae-assistant" data-assistive-widget="assistant">
    {expanded && <section className="nae-assistant-panel" id={`${id}-panel`} role="dialog" aria-modal="false" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); } }}>
      <header className="nae-assistant-header"><span className="nae-assistant-symbol" aria-hidden="true"><MessageCircle size={22} /></span><div><h2 id={`${id}-title`}>Assistente NAE</h2><p>Respostas guiadas sobre o sistema</p></div><button type="button" className="nae-assistant-icon" aria-label="Fechar assistente de dúvidas" onClick={() => close()}><X size={20} /></button></header>
      <p className="nae-assistant-description" id={`${id}-description`}>Ajuda sobre o sistema; evite dados pessoais.</p>
      <div className="nae-assistant-log" ref={logRef} role="log" aria-label="Conversa com o assistente NAE" aria-live="polite" aria-relevant="additions" aria-atomic="false" tabIndex={0}>
        {messages.map((message) => <article key={message.id} className={`nae-assistant-message ${message.role === 'user' ? 'from-user' : 'from-assistant'}`} data-speech-ignore={message.role === 'user' ? 'true' : undefined}>
          <span className="nae-assistant-speaker">{message.role === 'user' ? 'Você' : 'Assistente NAE'}</span>
          {message.title && <h3>{message.title}</h3>}
          {message.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
          {availableAction(message.action) && <button type="button" className="nae-assistant-action" onClick={() => performAction(message.action)}>{message.action.label}<ArrowRight size={15} aria-hidden="true" /></button>}
        </article>)}
      </div>
      <div className="nae-assistant-suggestions" aria-label={showTopics ? 'Assuntos disponíveis' : 'Perguntas sugeridas'}>
        {(showTopics ? supportTopics : suggestions).map((topic) => <button type="button" key={topic.id} onClick={() => submitQuestion(topic.question)}>{topic.question}</button>)}
      </div>
      <form className="nae-assistant-form" onSubmit={(event) => { event.preventDefault(); submitQuestion(question); }}>
        <label htmlFor={`${id}-question`}>Escreva sua dúvida</label>
        <div><input id={`${id}-question`} ref={fieldRef} type="text" autoComplete="off" maxLength={300} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ex.: como agendar um retorno?" /><button type="submit" aria-label="Enviar pergunta" disabled={!question.trim()}><Send size={18} aria-hidden="true" /></button></div>
      </form>
      <footer className="nae-assistant-footer"><button type="button" aria-expanded={showTopics} onClick={() => setShowTopics((current) => !current)}><CircleHelp size={15} aria-hidden="true" />{showTopics ? 'Menos assuntos' : 'Ver assuntos'}</button><button type="button" onClick={() => { setMessages(introduction()); setQuestion(''); setShowTopics(false); setNotice('Conversa limpa.'); fieldRef.current?.focus({ preventScroll: true }); }}><Trash2 size={15} aria-hidden="true" />Limpar conversa</button></footer>
      <span className="nae-assistant-status" role="status">{notice}</span>
    </section>}
    <button type="button" ref={launcherRef} className="nae-assistant-launcher" aria-label={expanded ? 'Minimizar assistente de dúvidas do NAE' : 'Abrir assistente de dúvidas do NAE'} aria-expanded={expanded} aria-controls={expanded ? `${id}-panel` : undefined} onClick={() => changeOpen(!expanded)}><MessageCircle size={23} aria-hidden="true" /><span>Ajuda</span></button>
  </div>;
}
