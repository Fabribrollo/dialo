import BlockedUsers from '../components/BlockedUsers.jsx';
import AgentTokens from '../components/AgentTokens.jsx';
import AppearanceSettings from '../components/AppearanceSettings.jsx';
import {useGuardedAction} from '../context/UnsavedChangesContext.jsx';
import DeviceSettings from '../components/DeviceSettings.jsx';
import { useState } from 'react';
import { ConfirmDialog } from '../components/ui/Dialog.jsx';
import ProfileForm from '../components/ProfileForm.jsx';
import Button from '../components/ui/Button.jsx';
import { BentoGrid } from '../components/ui/Bento.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import { useAuth } from '../hooks/useAuth.js';
import '../styles/page.css';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function ProfilePage() {
  usePageTitle('Perfil');
  const { logout } = useAuth();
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

  return (
    <div className="page">
      <header className="page-head page-head-line">
        <h1 className="dsp">Mi perfil</h1>
        <Button variant="secundario" loading={saliendo} onClick={()=>guard(()=>setConfirmando(true))}>
          {!saliendo && <Icon name="cerrarSesion" size={16} stroke={2} />}Cerrar sesión
        </Button>
      </header>
      <div className="page-body page-body-profile">
        {error && <Notice tone="error" title="No se pudo cerrar la sesión" actionLabel="Reintentar" onAction={salir}>Revisá tu conexión y probá de nuevo.</Notice>}
        <ProfileForm aside={<AppearanceSettings/>} />
        <BentoGrid className="pf-more"><DeviceSettings /><BlockedUsers/><AgentTokens /></BentoGrid>
      </div>
      <ConfirmDialog open={confirmando} title="¿Cerrar sesión?" confirmLabel="Cerrar sesión" loading={saliendo} onCancel={()=>setConfirmando(false)} onConfirm={async()=>{await salir();setConfirmando(false);}}>
        Vas a tener que volver a ingresar en este dispositivo.
      </ConfirmDialog>
    </div>
  );
}
