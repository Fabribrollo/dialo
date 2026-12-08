export const BASE_PERMISSIONS=['ESCRIBIR','HABLAR','CAMARA','PANTALLA'];
export const SPECIAL_PERMISSIONS=['ELIMINAR_MENSAJES','SILENCIAR','GESTIONAR_CANALES','EXPULSAR'];
export const PERMISSIONS=[...BASE_PERMISSIONS,...SPECIAL_PERMISSIONS];
export const ADMIN_ACTIONS=['BANEAR','GESTIONAR_INVITACIONES','GESTIONAR_ROLES','EDITAR_COMUNIDAD','GESTIONAR_MODERACION'];
export const CHANNEL_ACTIONS=SPECIAL_PERMISSIONS;
export const LEGACY_MODERATOR=[];
export const expandPermissions=values=>[...new Set((values??[]).flatMap(p=>p==='TRANSMITIR'?['CAMARA','PANTALLA']:[p]))];
export const MEETING_PERMISSION='AGENDAR_REUNIONES';
// Permisos que se pueden dar con un rol personalizado: los de canal mas gestionar reuniones.
export const ROLE_PERMISSIONS=[...PERMISSIONS,MEETING_PERMISSION];
