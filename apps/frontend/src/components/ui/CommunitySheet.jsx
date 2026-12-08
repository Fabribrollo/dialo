import './communitySection.css';
import { useEffect, useRef, useState } from 'react';
import RouteMotion from './RouteMotion.jsx';
import Dialog from './Dialog.jsx';
import Icon from './Icon.jsx';
import { SaveBarTarget } from './SaveBarTarget.js';
import './communitySheet.css';

export default function CommunitySheet({ label, open, onClose, onBack, returnFocusRef, detail = false, children }) {
  const [saveTarget, setSaveTarget] = useState(null);
  const body = useRef(null);
  const closeButton = useRef(null);
  useEffect(() => {
    if (open) {
      if (body.current) body.current.scrollTop = 0;
      closeButton.current?.focus();
    }
  }, [open, label]);
  return (
    <Dialog open={open} onClose={onClose} label={label} returnFocusRef={returnFocusRef} className={detail ? 'community-sheet community-sheet-detail' : 'community-sheet'}>
      <header className="community-sheet-head">
        {onBack && <button type="button" className="ib pr" aria-label="Volver" onClick={onBack}><Icon name="atras" size={18} /></button>}
        <h2>{label}</h2>
        <button ref={closeButton} type="button" className="ib pr" aria-label="Cerrar panel" onClick={onClose}><Icon name="cerrar" size={18} /></button>
      </header>
      <div ref={body} className="community-sheet-body">
        <SaveBarTarget.Provider value={saveTarget}>
          <RouteMotion motionKey={label}>{children}</RouteMotion>
        </SaveBarTarget.Provider>
      </div>
      {detail && <div className="community-sheet-save" ref={setSaveTarget} />}
    </Dialog>
  );
}
