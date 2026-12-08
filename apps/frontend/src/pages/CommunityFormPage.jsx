import { MobileNotificationsButton } from '../components/shell/MobileNav.jsx';
import { useMobileLayout } from '../hooks/useMobileLayout.js';
import { useNavigate } from 'react-router';
import CreateCommunityWizard from '../components/communities/CreateCommunityWizard.jsx';
import '../components/communities/communityForm.css';
import Icon from '../components/ui/Icon.jsx';
import '../styles/page.css';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function CommunityFormPage() {
  usePageTitle('Nueva comunidad');
  const navigate = useNavigate();
  const mobile = useMobileLayout();
  return (
    <div className="page">
      <header className="page-head form-head">
        <button type="button" className="lg pr form-back" aria-label="Volver" onClick={() => navigate('/comunidades')}>
          <span className="form-back-ic"><Icon name="chevron" size={18} stroke={2} /></span>
        </button>
        <h1 className="dsp">Crear comunidad</h1>
        {mobile && <MobileNotificationsButton />}
      </header>
      <div className="page-body form-body">
        <CreateCommunityWizard />
      </div>
    </div>
  );
}
