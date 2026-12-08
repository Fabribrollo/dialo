import { MobileNotificationsButton } from '../components/shell/MobileNav.jsx';
import CommunitySheet from '../components/ui/CommunitySheet.jsx';
import { useMobileLayout } from '../hooks/useMobileLayout.js';
import BlockedUsers from '../components/BlockedUsers.jsx';
import AgentTokens from '../components/AgentTokens.jsx';
import AppearanceSettings from '../components/AppearanceSettings.jsx';
import {useGuardedAction} from '../context/UnsavedChangesContext.jsx';
import DeviceSettings from '../components/DeviceSettings.jsx';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ui/Dialog.jsx';
import ProfileForm from '../components/ProfileForm.jsx';
import Button from '../components/ui/Button.jsx';
import { BentoGrid } from '../components/ui/Bento.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import { useAuth } from '../hooks/useAuth.js';
import '../styles/page.css';
import { usePageTitle } from '../hooks/usePageTitle.js';

const settings = [
  { key: 'appearance', title: 'Apariencia', icon: 'ajustes', Content: AppearanceSettings },
  { key: 'notifications', title: 'Notificaciones', icon: 'campana', Content: DeviceSettings },
  { key: 'blocked', title: 'Usuarios bloqueados', icon: 'moderacion', Content: BlockedUsers },
  { key: 'agents', title: 'Agentes conectados', icon: 'enlace', Content: AgentTokens },
];

export default function ProfilePage() {
  usePageTitle('Perfil');
  const { logout } = useAuth();
  const mobile = useMobileLayout();
  const [panel, setPanel] = useState(null);
  const settingsTrigger = useRef(null);
  const section = settings.find(({ key }) => key === panel);
  const guard=useGuardedAction();
  const [saliendo, setSaliendo] = useState(false);
  const [error, setError] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  async function salir() {
    setSaliendo(true);
    setError(false);
    try {
      await logout();
    } catch {
      setError(true);
      setSaliendo(false);
    }
  }

  const confirmLogout = (
    <ConfirmDialog open={confirmando} title="¿Cerrar sesión?" confirmLabel="Cerrar sesión" loading={saliendo} onCancel={()=>setConfirmando(false)} onConfirm={async()=>{await salir();setConfirmando(false);}}>
        Vas a tener que volver a ingresar en este dispositivo.
      </ConfirmDialog>
  );

  return (
    <div className="page personal-page">
      <header className="page-head page-head-line">
        <h1 className="dsp">Mi perfil</h1>
        {mobile ? <div className="profile-header-actions">
          <button ref={settingsTrigger} type="button" className="lg pr mobile-page-action"
            aria-haspopup="dialog" aria-expanded={Boolean(panel)} onClick={() => setPanel('settings')}>
            <Icon name="ajustes" size={18} />Ajustes
          </button>
          <MobileNotificationsButton />
        </div> : <Button variant="secundario" loading={saliendo} onClick={() => guard(() => setConfirmando(true))}>
          {!saliendo && <Icon name="cerrarSesion" size={16} stroke={2} />}Cerrar sesión
        </Button>}
      </header>
      <div className="page-body page-body-profile">
        {error && <Notice tone="error" title="No se pudo cerrar la sesión" actionLabel="Reintentar" onAction={salir}>Revisá tu conexión y probá de nuevo.</Notice>}
        <ProfileForm compact={mobile} aside={mobile ? null : <AppearanceSettings />} />
        {!mobile && <BentoGrid className="pf-more"><DeviceSettings /><BlockedUsers /><AgentTokens /></BentoGrid>}
      </div>
      {mobile ? (
        <CommunitySheet label={section?.title ?? 'Ajustes'} open={Boolean(panel)} onClose={() => { setPanel(null); setConfirmando(false); }}
          onBack={section ? () => setPanel('settings') : undefined} returnFocusRef={settingsTrigger} detail={Boolean(section)}>
          {section ? <div className="personal-settings-section"><section.Content /></div> : <>
            {settings.map(({ key, title, icon }) => (
              <button key={key} type="button" className="community-sheet-row" onClick={() => setPanel(key)}>
                <Icon name={icon} size={18} /><span>{title}</span><Icon name="chevron" size={15} />
              </button>
            ))}
            <button type="button" className="community-sheet-row community-sheet-leave" disabled={saliendo}
              onClick={() => guard(() => setConfirmando(true))}>
              <Icon name="cerrarSesion" size={18} /><span>Cerrar sesión</span>
            </button>
            {error && <Notice tone="error" title="No se pudo cerrar la sesión" actionLabel="Reintentar" onAction={salir} />}
          </>}
          {confirmLogout}
        </CommunitySheet>
      ) : confirmLogout}
    </div>
  );
}
