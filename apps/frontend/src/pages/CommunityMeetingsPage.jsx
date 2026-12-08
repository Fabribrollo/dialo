import { useCommunityDetail } from '../components/communities/CommunityLayout.jsx';
import CommunityMeetings from '../components/communities/CommunityMeetings.jsx';
import Notice from '../components/ui/Notice.jsx';
import { useChannels } from '../hooks/useChannels.js';
import '../styles/members.css';

export default function CommunityMeetingsPage() {
  const detail = useCommunityDetail();
  const canales = useChannels(detail.comunidad.id, true);
  return <>
    {detail.error && <Notice tone="error" title="No se pudo actualizar la comunidad." actionLabel="Reintentar" onAction={detail.reload} />}
    <CommunityMeetings key={detail.comunidad.id} comunidad={detail.comunidad} canales={canales.items} enPagina />
  </>;
}
