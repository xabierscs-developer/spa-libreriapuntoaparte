import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { libreriaApi, friendly } from "../../api/client";
import { useSession } from "../../components/OperatorProvider";
import type { Account, AccountInputRoleEnum, Permission } from "../../generated/app-hub";

const LABELS: Record<Permission,string>={READ:"Consultar clientes y movimientos",WRITE:"Gestionar clientes y operar en caja",EXPORT:"Exportar datos",IMPORT:"Importar datos",AUDIT:"Consultar auditoría",SETTINGS:"Ajustes y copias de seguridad",USERS_MANAGE:"Administrar usuarios"};
const ALL=Object.keys(LABELS) as Permission[];
export function UsersPage() {
  const client=useQueryClient();const session=useSession();
  const users=useQuery({queryKey:["accounts"],queryFn:()=>libreriaApi.users.listAccounts()});
  const [editing,setEditing]=useState<Account|null>(null);
  const [username,setUsername]=useState("");const [name,setName]=useState("");const [password,setPassword]=useState("");
  const [role,setRole]=useState<AccountInputRoleEnum>("OPERATOR");const [permissions,setPermissions]=useState<Permission[]>(["READ","WRITE","EXPORT"]);
  const [active,setActive]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
  function reset() {setEditing(null);setUsername("");setName("");setPassword("");setRole("OPERATOR");setPermissions(["READ","WRITE","EXPORT"]);setActive(true);}
  function edit(u:Account) {setEditing(u);setUsername(u.username);setName(u.name);setPassword("");setRole(u.role as AccountInputRoleEnum);setPermissions(u.permissions);setActive(u.active);setError("");setNotice("");}
  async function run(action:()=>Promise<unknown>,message:string) {setBusy(true);setError("");setNotice("");try{await action();setPassword("");await client.invalidateQueries({queryKey:["accounts"]});setNotice(message);}catch(e){setError(friendly(e));}finally{setBusy(false);} }
  async function submit(e:FormEvent) {e.preventDefault();await run(async()=>{
    const p=role==="ADMIN"?ALL:permissions.filter(p=>p!=="USERS_MANAGE");
    if(editing) {
      await libreriaApi.users.updateAccount({id:editing.id,accountUpdate:{name,role,permissions:p,active}});
      if(editing.id===session?.user.id) window.dispatchEvent(new Event("operator-required"));
    } else await libreriaApi.users.createAccount({accountInput:{username,name,password,role,permissions:p}});
    reset();
  },editing?"Usuario actualizado. Se han cerrado sus sesiones.":"Usuario creado. Debe cambiar la contraseña en su primer acceso.");}
  return <section className="stack"><div className="view-heading"><h1>Usuarios y permisos</h1><p>Los usuarios comparten los datos de la librería. Cada operación queda asociada a su cuenta.</p></div>
    {users.isError && <p role="alert">{friendly(users.error)}</p>}
    <div className="panel table-wrap"><table><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{users.data?.map(u=><tr key={u.id}><td>{u.username}</td><td>{u.name}</td><td>{u.role}</td><td>{u.active?"Activo":"Desactivado"}{u.mustChangePassword?" · Contraseña temporal":""}</td><td><button className="btn secondary" disabled={busy} onClick={()=>edit(u)}>Gestionar</button></td></tr>)}</tbody></table></div>
    <form className="panel stack" onSubmit={submit}><h2>{editing?`Gestionar ${editing.username}`:"Alta de usuario"}</h2>
      <fieldset disabled={busy} className="stack">
        {!editing && <div className="field"><label htmlFor="user-login">Usuario</label><input id="user-login" value={username} onChange={e=>setUsername(e.target.value)} pattern="[a-zA-Z0-9._-]{3,64}" autoComplete="off" required /></div>}
        <div className="field"><label htmlFor="user-name">Nombre del operario</label><input id="user-name" value={name} onChange={e=>setName(e.target.value)} maxLength={100} required /></div>
        <div className="field"><label htmlFor="user-role">Rol</label><select id="user-role" value={role} onChange={e=>{const r=e.target.value as AccountInputRoleEnum;setRole(r);setPermissions(r==="ADMIN"?ALL:r==="READER"?["READ"]:["READ","WRITE","EXPORT"]);}}><option value="ADMIN">Administrador</option><option value="OPERATOR">Operador</option><option value="READER">Consulta</option></select></div>
        <fieldset><legend>Permisos</legend>{ALL.map(p=><label key={p} style={{display:"block"}}><input type="checkbox" checked={role==="ADMIN" || permissions.includes(p)} disabled={role==="ADMIN" || p==="USERS_MANAGE"} onChange={e=>setPermissions(e.target.checked?[...permissions,p]:permissions.filter(x=>x!==p))} /> {LABELS[p]}</label>)}</fieldset>
        {editing && <label><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)} /> Cuenta activa</label>}
        {!editing && <div className="field"><label htmlFor="user-password">Contraseña temporal (mínimo 12 caracteres)</label><input id="user-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={12} maxLength={256} required /></div>}
        <div className="actions left"><button className="btn primary" disabled={busy}>Guardar usuario</button>{editing && <button type="button" className="btn secondary" onClick={reset}>Cancelar</button>}</div>
      </fieldset>
    </form>
    {editing && <section className="panel stack"><h2>Seguridad de {editing.username}</h2><form className="stack" onSubmit={e=>{e.preventDefault();run(async()=>{await libreriaApi.users.resetAccountPassword({id:editing.id,temporaryPassword:{password}});if(editing.id===session?.user.id) window.dispatchEvent(new Event("operator-required"));},"Contraseña restablecida. Los códigos anteriores y las sesiones quedan anulados.");}}><div className="field"><label htmlFor="reset-password">Nueva contraseña temporal</label><input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={12} maxLength={256} required disabled={busy} /></div><button className="btn primary" disabled={busy}>Restablecer contraseña</button></form><button className="btn secondary" disabled={busy} onClick={()=>run(async()=>{await libreriaApi.users.revokeAccountSessions({id:editing.id});if(editing.id===session?.user.id) window.dispatchEvent(new Event("operator-required"));},"Sesiones cerradas.")}>Cerrar todas sus sesiones</button></section>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}
