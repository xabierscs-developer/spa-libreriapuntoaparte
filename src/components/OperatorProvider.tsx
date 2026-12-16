import { createContext, useContext, useEffect, useState, type ReactNode, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, libreriaApi, friendly } from "../api/client";
import type { Permission, Session } from "../generated/app-hub";
import { Skeleton } from "./States";

const OperatorContext = createContext<(() => void) | null>(null);
const SessionContext = createContext<Session | null>(null);
export function useChangeOperator() { const change=useContext(OperatorContext); if(!change) throw new Error("Falta OperatorProvider");return change; }
export function useSession() { return useContext(SessionContext); }
export function useCan(permission: Permission) { return useSession()?.user.permissions.includes(permission) ?? false; }
export function Permit({ permission, children }: {permission: Permission;children: ReactNode}) {
  return useCan(permission) ? <>{children}</> : <p role="alert">No tienes permiso para acceder a esta función.</p>;
}

export function OperatorProvider({ children }: { children: ReactNode }) {
  const client=useQueryClient();
  const [account,setAccount]=useState(false);
  const [recover,setRecover]=useState(false);
  const [username,setUsername]=useState("");
  const [password,setPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const [code,setCode]=useState("");
  const [codes,setCodes]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const me=useQuery({queryKey:["session"],queryFn:async()=>{
    try {return await libreriaApi.auth.getSession();}
    catch(e) {if(e instanceof ApiError && e.status===401) return null;throw e;}
  },retry:false});
  const session=me.data;
  function resetFields() {setPassword("");setNewPassword("");setConfirmation("");setCode("");setError("");}
  function accept(s: Session|null) { void client.cancelQueries();client.removeQueries({predicate:q=>q.queryKey[0]!=="session"});client.getMutationCache().clear();client.setQueryData(["session"],s);resetFields();setAccount(false);setCodes([]); }
  useEffect(()=>{
    const expired=()=>{void client.cancelQueries();client.removeQueries({predicate:q=>q.queryKey[0]!=="session"});client.getMutationCache().clear();client.setQueryData(["session"],null);setAccount(false);setCodes([]);resetFields();};
    window.addEventListener("operator-required",expired);
    const delay=session ? Math.max(0,Date.parse(String(session.expiresAt))-Date.now()):null;
    const timer=delay===null?undefined:window.setTimeout(expired,delay);
    return ()=>{window.removeEventListener("operator-required",expired);window.clearTimeout(timer);};
  },[client,session]);
  async function run(action:()=>Promise<void>) { setBusy(true);setError("");setNotice("");try{await action();}catch(e){setError(friendly(e));}finally{setBusy(false);} }
  const needsPassword=session?.user.mustChangePassword;
  const needsCodes=!!session?.recoveryCodesNeeded && !needsPassword;
  async function submit(e:FormEvent) {
    e.preventDefault();
    await run(async()=>{
      if(needsPassword || recover) {
        if(newPassword!==confirmation) throw new Error("Las contraseñas no coinciden.");
        if(recover) {await libreriaApi.auth.recoverPassword({recoveryInput:{username,code,newPassword}});setRecover(false);resetFields();setNotice("Contraseña recuperada. Inicia sesión.");}
        else accept(await libreriaApi.auth.changePassword({passwordInput:{currentPassword:password,newPassword}}));
      } else { const logged=await libreriaApi.auth.login({loginInput:{username,password}});window.location.hash="#/";accept(logged); }
    });
  }
  function downloadCodes() {
    const url=URL.createObjectURL(new Blob([`Librería Punto Aparte — ${session?.user.username}\nCódigos de un solo uso. Guarda este archivo en un lugar seguro.\n\n${codes.join("\n")}\n`],{type:"text/plain"}));
    const a=document.createElement("a");a.href=url;a.download="codigos-recuperacion.txt";a.click();URL.revokeObjectURL(url);
  }
  const passField=<div className="field"><label htmlFor="auth-password">{session ? "Contraseña actual" : "Contraseña"}</label><input disabled={busy} id="auth-password" type="password" autoComplete="current-password" maxLength={256} value={password} onChange={e=>setPassword(e.target.value)} required /></div>;
  const newFields=<><div className="field"><label htmlFor="auth-new">Nueva contraseña (mínimo 12 caracteres)</label><input disabled={busy} id="auth-new" type="password" autoComplete="new-password" minLength={12} maxLength={256} value={newPassword} onChange={e=>setNewPassword(e.target.value)} required /></div><div className="field"><label htmlFor="auth-confirm">Repite la nueva contraseña</label><input disabled={busy} id="auth-confirm" type="password" autoComplete="new-password" minLength={12} maxLength={256} value={confirmation} onChange={e=>setConfirmation(e.target.value)} required /></div></>;
  if(me.isPending) return <main className="operator-entry"><Skeleton rows={3} label="Cargando…" /></main>;
  if(me.isError) return <main className="operator-entry"><section className="panel stack"><p role="alert">{friendly(me.error)}</p><button className="btn primary" onClick={()=>me.refetch()}>Reintentar</button></section></main>;
  if(!session || needsPassword) return <main className="operator-entry"><form className="panel stack" onSubmit={submit}>
    <h1>{needsPassword?"Cambia tu contraseña temporal":recover?"Recuperar contraseña":"Acceso a Librería Punto Aparte"}</h1>
    {needsPassword?<p>Debes cambiar la contraseña antes de continuar.</p>:<div className="field"><label htmlFor="auth-user">Usuario</label><input disabled={busy} id="auth-user" autoComplete="username" maxLength={64} value={username} onChange={e=>setUsername(e.target.value)} required /></div>}
    {recover?<><p>Introduce uno de tus códigos de recuperación de un solo uso.</p><div className="field"><label htmlFor="auth-code">Código de recuperación</label><input disabled={busy} id="auth-code" autoComplete="off" maxLength={100} value={code} onChange={e=>setCode(e.target.value)} required /></div></>:passField}
    {(recover || needsPassword) && newFields}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <button className="btn primary" disabled={busy}>{busy?"Procesando…":recover?"Restablecer contraseña":needsPassword?"Guardar contraseña":"Iniciar sesión"}</button>
    {!needsPassword && <button className="btn secondary" type="button" disabled={busy} onClick={()=>{setRecover(!recover);resetFields();setNotice("");}}>{recover?"Volver al login":"Olvidé mi contraseña"}</button>}
    {needsPassword && <button className="btn secondary" type="button" disabled={busy} onClick={()=>run(async()=>{await libreriaApi.auth.logout();accept(null);})}>Cerrar sesión</button>}
  </form></main>;
  if(account || needsCodes || codes.length>0) return <main className="operator-entry"><section className="panel stack">
    <h1>Mi cuenta · {session.user.username}</h1>
    {codes.length>0?<><h2>Guarda tus códigos de recuperación</h2><p>Solo se muestran ahora. Cada código sirve una vez. Los anteriores ya no son válidos.</p><ul>{codes.map(c=><li key={c}><code>{c}</code></li>)}</ul><button className="btn primary" onClick={downloadCodes}>Descargar códigos</button><button className="btn secondary" onClick={()=>{setCodes([]);setAccount(false);}}>He guardado los códigos</button></>:<>
      {needsCodes && <p>Prepara la recuperación de tu cuenta sin correo. Guarda los códigos en un lugar seguro.</p>}
      <form className="stack" onSubmit={e=>{e.preventDefault();run(async()=>{const result=await libreriaApi.auth.generateRecoveryCodes({confirmPassword:{password}});setCodes(result.codes);setPassword("");client.setQueryData(["session"],{...session,recoveryCodesNeeded:false});});}}>
        <h2>Códigos de recuperación</h2>{passField}<button className="btn primary" disabled={busy}>Generar nuevos códigos</button>
      </form>
      {!needsCodes && <form className="stack" onSubmit={e=>{e.preventDefault();run(async()=>{if(newPassword!==confirmation) throw new Error("Las contraseñas no coinciden.");accept(await libreriaApi.auth.changePassword({passwordInput:{currentPassword:password,newPassword}}));});}}><h2>Cambiar contraseña</h2><div className="field"><label htmlFor="change-current">Contraseña actual</label><input disabled={busy} id="change-current" type="password" autoComplete="current-password" value={password} maxLength={256} onChange={e=>setPassword(e.target.value)} required /></div>{newFields}<button className="btn primary" disabled={busy}>Cambiar contraseña</button></form>}
      {!needsCodes && <button className="btn secondary" disabled={busy} onClick={()=>{setAccount(false);resetFields();}}>Volver</button>}
    </>}
    {error && <p role="alert">{error}</p>}
    <button className="btn secondary" disabled={busy} onClick={()=>run(async()=>{await libreriaApi.auth.logout();accept(null);})}>Cerrar sesión</button>
  </section></main>;
  return <SessionContext.Provider value={session}><OperatorContext.Provider value={()=>{resetFields();setAccount(true);}}>{children}</OperatorContext.Provider></SessionContext.Provider>;
}
