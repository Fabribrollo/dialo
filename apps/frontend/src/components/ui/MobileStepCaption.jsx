import './mobileStepCaption.css';

export default function MobileStepCaption({ current, total, label }) {
  return (
    <p className="mobile-step-caption" aria-hidden="true">
      <span>Paso {current} de {total}</span>
      <strong>{label}</strong>
    </p>
  );
}
