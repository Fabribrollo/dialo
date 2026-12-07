import { createContext, useContext } from 'react';
import { createPortal } from 'react-dom';

export const RightPanelContext = createContext(null);

export default function RightPanel({ label, children, className = '', ...props }) {
  const slot = useContext(RightPanelContext);
  if (!slot) return null;
  return createPortal(<aside className={`win shell-right ${className}`} aria-label={label} {...props}>{children}</aside>, slot);
}
