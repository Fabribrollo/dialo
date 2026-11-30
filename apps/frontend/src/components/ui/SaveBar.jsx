import { createPortal } from 'react-dom';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import './saveBar.css';

export default function SaveBar({ dirty = false, busy = false, disabled = false, form, onSave, onDiscard, label = 'Cambios sin guardar', saveLabel = 'Guardar cambios' }) {
  return createPortal(
    <div className={`save-bar ${dirty ? "lg dk is-dirty" : ""}`} role="region" aria-label="Guardar cambios">
      {dirty && <><Icon name="info" size={18} stroke={2.1} /><span className="save-bar-text">{label}</span></>}
      {dirty && onDiscard && <button type="button" className="btn pr save-bar-discard" disabled={busy} onClick={onDiscard}>Descartar</button>}
      <Button type={form ? 'submit' : 'button'} form={form} className="save-bar-save" loading={busy} disabled={disabled} onClick={form ? undefined : onSave}>{busy ? 'Guardando…' : saveLabel}</Button>
    </div>,
    document.body
  );
}
