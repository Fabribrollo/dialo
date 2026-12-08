import CommunityDisclosure from '../components/ui/CommunityDisclosure.jsx';
import { SkeletonRows } from '../components/ui/Skeleton.jsx';
import PermissionPills from '../components/channels/PermissionPills.jsx';
import { api } from '../services/api.js';
import { permissionLabels, hasCommunityPermission } from '../utils/permissionCatalog.js';
import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import { useCommunityDetail } from '../components/communities/CommunityLayout.jsx';
import CommunityRoleFormDialog from '../components/communities/CommunityRoleFormDialog.jsx';
import Field from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import Card, { ListRow } from '../components/ui/Card.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import '../styles/members.css';
import '../styles/roles.css';
import { useCommunityCollection } from '../hooks/useCommunityCollection.js';
import * as service from '../services/communityRolesService.js';
import { COMMUNITY_ROLES } from './CommunitiesPage.jsx';
const reserved = new Set(Object.keys(COMMUNITY_ROLES).map((role) => role.toLowerCase()));
function RolesCatalog({ detail }) {
  const { id, miRol } = detail.comunidad;
  const list = useCommunityCollection(id, service.getCommunityRoles);
  const allowed = hasCommunityPermission(detail.comunidad,'GESTIONAR_ROLES');
  const [action, setAction] = useState(null), [nombre, setNombre] = useState(''), [notice, setNotice] = useState('');
  const [permisos,setPermisos]=useState([]),[description,setDescription]=useState(''),[suggesting,setSuggesting]=useState(false),[suggestionError,setSuggestionError]=useState(''),[summary,setSummary]=useState('');
  const proposalEpoch=useRef(0);
  const trigger = useRef(null), heading = useRef(null);
  const current = list.items.find((role) => role.id === action?.role?.id);
  const stale = action?.role && (!current || current.nombre !== action.role.nombre || [...(current.permisos??[])].sort().join() !== [...(action.role.permisos??[])].sort().join());
  const blocked = !allowed ? 'Tu rol ya no permite administrar este catálogo.'
    : list.refreshing ? 'Verificando el catálogo…'
      : list.error ? 'No se pudo verificar el catálogo. Cerrá el formulario y reintentá.'
      : stale ? 'Este rol cambió en otra pestaña. Cerrá y abrí el formulario para cargar la versión vigente.' : '';
  function open(event, type, role) {
    trigger.current = event.currentTarget;
    setNotice('');
    setNombre(role?.nombre ?? '');
    setPermisos(role?.permisos??[]);
    proposalEpoch.current++;setSuggestionError('');setSummary('');setDescription('');
    setAction({ type, role });
  }
  function close(message) {
    proposalEpoch.current++;setSuggesting(false);
    setAction(null);
    if (message) setNotice(message);
  }
  async function suggest(){
    const epoch=++proposalEpoch.current;setSuggesting(true);setSuggestionError('');
    try{const {propuesta}=await api.post(`/communities/${id}/roles/suggestion`,{descripcion:description.trim()});if(epoch===proposalEpoch.current){setNombre(propuesta.nombre);setPermisos(propuesta.permisos);setSummary(propuesta.resumen);}}
    catch(e){if(epoch===proposalEpoch.current)setSuggestionError(e.message);}
    finally{if(epoch===proposalEpoch.current)setSuggesting(false);}
  }
  async function mutate(operation) {
    try {
      await operation();
      void list.reload();
    } catch (error) {
      if ([401, 403, 404, 409].includes(error.status)) {
        detail.reload();
        void list.reload();
      }
      throw error;
    }
  }
  const base = [['PROPIETARIO', 'Todo, incluso eliminar la comunidad.'], ['ADMIN','Acceso total, excepto eliminar o transferir la comunidad y quitar la administración a otros.'], ['INTEGRANTE', 'Ve y participa en los canales públicos.']];
  const compact = detail.inCommunitySheet;
  const baseRoles = (
    <div className="cr-base">
      {base.map(([rol, texto]) => <Card key={rol} className="cr-base-card">
        <span className="cr-base-name">{COMMUNITY_ROLES[rol]}</span>
        {texto && <span className="li-sub">{texto}</span>}
      </Card>)}
    </div>
  );
  return <>
    <h2 tabIndex={-1} ref={heading} className="sr-only">Roles</h2>
    {detail.error && <Notice tone="error" title="No se pudo actualizar la comunidad." actionLabel="Reintentar" onAction={detail.reload} />}
    {notice && <Notice tone="exito" title={notice} />}
    {!compact && <><h2 className="page-h2 cr-h2">Roles base</h2>{baseRoles}</>}
    <div className="cr-custom-head">
      <h2 className="page-h2 cr-h2">Roles personalizados</h2>
      {allowed && !list.loading && !list.error && <Button onClick={(e) => open(e, 'create')}><Icon name="mas" size={15} stroke={2.2} />Crear rol</Button>}
    </div>
    {list.error && <Notice tone="error" title={list.error.message} actionLabel="Reintentar" onAction={() => { detail.reload(); list.reload(); }} />}
    {list.loading ? <SkeletonRows rows={3} avatar={28} label="Cargando roles…" /> : <>
      {!list.error && !list.items.length && <span className="cm-state">Todavía no hay roles personalizados.</span>}
      {list.items.length > 0 && <Card as="ul" className={compact ? "community-flat-list role-compact-list" : ""}>{list.items.map((role) => <ListRow as="li" key={role.id}>
        <span className="cr-dot" />
        <span className="li-text"><span className="li-title cr-name">{role.nombre}</span><span className="li-sub">{role.permisos?.length?role.permisos.map(p=>permissionLabels[p]).join(' · '):'Sin permisos adicionales'}</span></span>
        {allowed && !list.error && (compact
          ? <CommunityDisclosure accessibleLabel={'Acciones de ' + role.nombre} icon="puntos" className="role-disclosure">
              <Button size="sm" variant="secundario" onClick={(e) => open(e, 'edit', role)} aria-label={`Editar ${role.nombre}`}>Editar</Button>
              <button type="button" className="li-quiet cm-ban pr" onClick={(e) => open(e, 'delete', role)} aria-label={`Eliminar ${role.nombre}`}>Eliminar</button>
            </CommunityDisclosure>
          : <>
              <Button size="sm" variant="secundario" onClick={(e) => open(e, 'edit', role)} aria-label={`Editar ${role.nombre}`}>Editar</Button>
              <button type="button" className="li-quiet cm-ban pr" onClick={(e) => open(e, 'delete', role)} aria-label={`Eliminar ${role.nombre}`}>Eliminar</button>
            </>)}
      </ListRow>)}</Card>}
    </>}
    {compact && <CommunityDisclosure label="Ver roles base" className="community-roles-base">{baseRoles}</CommunityDisclosure>}
    {action && action.type !== 'delete'  && <CommunityRoleFormDialog dirty={nombre!==(action.role?.nombre??'')||[...permisos].sort().join()!==[...(action.role?.permisos??[])].sort().join()} signature={JSON.stringify([nombre,permisos])} title={action.type === 'create' ? 'Crear rol' : `Editar ${action.role.nombre}`}
      blocked={blocked||(suggesting?'Esperando la propuesta…':'')} onClose={close} returnFocusRef={trigger} fallbackFocusRef={heading}
      onSave={async () => {
        const name = nombre.trim();
        if (!name || name.length > 32 || reserved.has(name.toLowerCase())) {
          throw new Error('Ingresá un nombre de hasta 32 caracteres distinto de los roles base.');
        }
        await mutate(() => action.type === 'create' ? service.createCommunityRole(id, { nombre: name, permisos })
          : service.updateCommunityRole(id, action.role.id, { nombre: name, permisos }));
        return action.type === 'create' ? 'Rol creado.' : 'Rol actualizado.';
      }}>
      {action.type==='create'&&<section className="role-ai"><Field as="textarea" label="¿Qué tarea tendrá este rol? (opcional)" value={description} maxLength={800} onChange={e=>setDescription(e.target.value)} disabled={suggesting}/><Button variant="secundario" size="sm" loading={suggesting} disabled={description.trim().length<5} onClick={suggest}>Proponer permisos con IA</Button>{suggestionError&&<Notice title={suggestionError}/>}{summary&&<p role="status">{summary} Revisá los permisos antes de guardar.</p>}</section>}
      <Field label="Nombre del rol" value={nombre} maxLength={32} onChange={(e) => setNombre(e.target.value)} autoFocus required />
      <div className="role-permissions"><PermissionPills tipo="TODOS" label="Permisos del rol" value={permisos} onChange={setPermisos}/></div>
    </CommunityRoleFormDialog>}
    {action?.type === 'delete' && <CommunityRoleFormDialog title={`¿Eliminar ${action.role.nombre}?`}
      destructive confirmLabel="Eliminar rol" blocked={blocked||(suggesting?'Esperando la propuesta…':'')} onClose={close} returnFocusRef={trigger} fallbackFocusRef={heading}
      onSave={async () => {
        await mutate(() => service.deleteCommunityRole(id, action.role.id));
        return 'Rol eliminado.';
      }}>
      <p>Se quitarán sus asignaciones y permisos por canal. Los integrantes seguirán en la comunidad y conservarán los permisos que reciben por otras vías.</p>
    </CommunityRoleFormDialog>}
  </>;
}
export default function CommunityRolesPage() {
  const { id: param } = useParams();
  const id = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const detail = useCommunityDetail();
  return <>
      <RolesCatalog key={id} detail={detail} />
  </>;
}
