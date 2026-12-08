import { useEffect, useState } from 'react';
import AccessibilityTools from './AccessibilityTools.jsx';
import SupportAssistant from './SupportAssistant.jsx';

export default function AssistiveDock({ routeKey, currentPage, user, demo, onNavigate, onOpenHelp }) {
  const [activePanel, setActivePanel] = useState('');
  const [suspended, setSuspended] = useState(false);
  useEffect(() => {
    const sync = () => {
      const hasModal = Boolean(document.querySelector('[aria-modal="true"]'));
      setSuspended(hasModal);
      if (hasModal) setActivePanel('');
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal'] });
    sync();
    return () => observer.disconnect();
  }, []);
  return <div className="assistive-dock">
    <AccessibilityTools routeKey={routeKey} open={activePanel === 'accessibility'} onOpenChange={(open) => setActivePanel(open ? 'accessibility' : '')} suspended={suspended} />
    <SupportAssistant key={user?.id || 'visitor'} currentPage={currentPage} isAuthenticated={Boolean(user)} demo={demo} permissions={user?.permissions || []} onNavigate={onNavigate} onOpenHelp={onOpenHelp} onOpenAccessibility={() => setActivePanel('accessibility')} open={activePanel === 'assistant'} onOpenChange={(open) => setActivePanel(open ? 'assistant' : '')} suspended={suspended} />
  </div>;
}
