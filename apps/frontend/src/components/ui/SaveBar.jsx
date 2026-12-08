import { useContext } from 'react';
import { SaveBarTarget } from './SaveBarTarget.js';
import { createPortal } from 'react-dom';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import './saveBar.css';

// soloConCambios: la barra aparece recién cuando hay algo para guardar (Perfil, Editar comunidad, Moderación).
export default function SaveBar({ dirty = false, busy = false, disabled = false, form, onSave, onDiscard, label = 'Cambios sin guardar', saveLabel = 'Guardar cambios', soloConCambios = false }) {
  const target = useContext(SaveBarTarget);
  if (target === null || (soloConCambios && !dirty && !busy)) return null;
  const visible = dirty || (soloConCambios && busy);
  return createPortal(
    <div className={`save-bar ${target ? "save-bar-in-sheet" : ""} ${visible ? "lg dk is-dirty" : ""}`} role="region" aria-label="Guardar cambios">
      {visible && <><Icon name="info" size={18} stroke={2.1} /><span className="save-bar-text">{label}</span></>}
      {visible && onDiscard && <button type="button" className="btn pr save-bar-discard" disabled={busy} onClick={onDiscard}>Descartar</button>}
      <Button type={form ? 'submit' : 'button'} form={form} className="save-bar-save" loading={busy} disabled={disabled} onClick={form ? undefined : onSave}>{busy ? 'Guardando…' : saveLabel}</Button>
    </div>,
    target ?? document.body
  );
}
