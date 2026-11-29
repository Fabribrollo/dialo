import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import { getCommunityMembers } from '../../services/communitiesService.js';
import Button from '../ui/Button.jsx';
import Field from '../ui/Field.jsx';
import { ConfirmDialog } from '../ui/Dialog.jsx';

export default function OwnershipTransfer({ comunidad, onDone }) {
  const [open, setOpen] = useState(false), [members, setMembers] = useState(null), [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    setMembers(null); setTarget(''); setError('');
    getCommunityMembers(comunidad.id).then(({ items }) => { if (alive) setMembers(items); }).catch((e) => { if (alive) { setMembers([]); setError(e.message); } });
    return () => { alive = false; };
  }, [open, comunidad.id]);
  if (comunidad.miRol !== 'PROPIETARIO') return null;
  async function confirmar() {
    if (busy || !target) return;
    setBusy(true); setError('');
    try { await api.post(`/communities/${comunidad.id}/ownership`, { idUsuario: Number(target) }); setOpen(false); onDone?.(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  const candidates = (members ?? []).filter((m) => m.rol !== 'PROPIETARIO');
  return <>
    <Button ref={trigger} variant="secundario" onClick={() => setOpen(true)}>Transferir propiedad</Button>
    <ConfirmDialog open={open} title="Transferir propiedad" confirmLabel="Transferir" confirmVariant="primario" loading={busy} error={error}
      confirmDisabled={!target} returnFocusRef={trigger} onCancel={() => { if (!busy) setOpen(false); }} onConfirm={confirmar}
      field={<Field as="select" label="Nuevo propietario" value={target} disabled={!members || busy} onChange={(e) => setTarget(e.target.value)}>
        <option value="">{members ? 'Elegí un integrante' : 'Cargando integrantes…'}</option>
        {candidates.map(({ usuario }) => <option key={usuario.id} value={usuario.id}>{usuario.nombreVisible} (@{usuario.nombreUsuario})</option>)}
      </Field>}>
      Vos quedás como administrador. Para revertirlo, la otra persona te tiene que devolver la propiedad.
    </ConfirmDialog>
  </>;
}
