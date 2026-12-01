import './callSurface.css';

export default function CallSurface({ label, className = '', children }) {
  return <section className={`csurf ${className}`} aria-label={label} data-call-root>{children}</section>;
}
