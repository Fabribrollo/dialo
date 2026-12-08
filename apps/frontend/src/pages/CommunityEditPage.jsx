import CommunityDisclosure from '../components/ui/CommunityDisclosure.jsx';
import CommunityForm from '../components/communities/CommunityForm.jsx';
import DeleteCommunityCard from '../components/communities/DeleteCommunityCard.jsx';
import OwnershipTransfer from '../components/communities/OwnershipTransfer.jsx';
import { useCommunityDetail } from '../components/communities/CommunityLayout.jsx';
import { avisar } from '../components/shell/systemToastsStore.js';
import Notice from '../components/ui/Notice.jsx';
import '../components/communities/communityForm.css';

export default function CommunityEditPage() {
  const detail = useCommunityDetail();
  const { comunidad } = detail;
  const ownerActions = comunidad.miRol === 'PROPIETARIO' && <div className="cf-owner-actions">
    <OwnershipTransfer comunidad={comunidad} onDone={() => { avisar({ texto: 'Propiedad transferida.' }); detail.reload(); }} />
    <DeleteCommunityCard comunidad={comunidad} />
  </div>;
  return (
    <>
      {detail.error && <Notice tone="error" title="No se pudo actualizar la información." actionLabel="Reintentar" onAction={detail.reload} />}
      <CommunityForm key={comunidad.id} comunidad={comunidad} compact={detail.inCommunitySheet} />
      {ownerActions && (detail.inCommunitySheet
        ? <CommunityDisclosure label="Transferir o eliminar comunidad">{ownerActions}</CommunityDisclosure>
        : ownerActions)}
    </>
  );
}
