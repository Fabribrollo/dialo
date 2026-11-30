import './callSurface.css';

export default function CallSurface({ label, className = '', children }) {
  return <section className={`csurf ${className}`} aria-label={label}>{children}</section>;
}
