import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OperatorProvider, useCan, useChangeOperator } from "../../src/components/OperatorProvider";

const session={user:{id:"admin-id",username:"admin",name:"Admin",active:true,role:"ADMIN",permissions:["READ","WRITE","USERS_MANAGE"],mustChangePassword:false},expiresAt:new Date(Date.now()+86400000).toISOString(),recoveryCodesNeeded:false};
function Child() { const open=useChangeOperator();const manage=useCan("USERS_MANAGE");return <><h1>Área de la librería</h1>{manage && <p>Administración habilitada</p>}<button onClick={open}>Mi cuenta</button></>; }
function wrap() {const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});return render(<QueryClientProvider client={client}><OperatorProvider><Child /></OperatorProvider></QueryClientProvider>);}
function reply(body:unknown,status=200) {return new Response(status===204?null:JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});}
afterEach(()=>vi.restoreAllMocks());

it("restaura la sesión del servidor al abrir la SPA sin pedir credenciales",async()=>{
  const fetch=vi.spyOn(globalThis,"fetch").mockResolvedValue(reply(session));
  wrap();await screen.findByText("Área de la librería");
  expect(screen.queryByLabelText("Usuario")).not.toBeInTheDocument();
  expect(fetch.mock.calls[0][0]).toContain("/auth/session");
  expect(fetch.mock.calls[0][1]?.credentials).toBe("same-origin");
});

it("obliga a cambiar la contraseña y guardar códigos antes de acceder",async()=>{
  const fetch=vi.spyOn(globalThis,"fetch").mockImplementation(async(url,init)=>{
    const path=String(url);
    if(path.endsWith("/auth/session")) return reply({code:"SESSION_REQUIRED"},401);
    if(path.endsWith("/auth/login")) return reply({...session,user:{...session.user,mustChangePassword:true},recoveryCodesNeeded:true});
    if(path.endsWith("/auth/password")) return reply({...session,recoveryCodesNeeded:true});
    if(path.endsWith("/auth/recovery-codes")) {expect(JSON.parse(init?.body as string)).toEqual({password:"Mi-nueva-pass-2026"});return reply({codes:["un-codigo-secreto"]});} // gitleaks:allow -- Contraseña ficticia usada solo en esta prueba.
    throw new Error("Ruta inesperada: "+path);
  });
  wrap();const user=userEvent.setup();
  await user.type(await screen.findByLabelText("Usuario"),"admin");await user.type(screen.getByLabelText("Contraseña", {exact:true}),"abc123.");
  await user.click(screen.getByRole("button",{name:"Iniciar sesión"}));
  await screen.findByRole("heading",{name:"Cambia tu contraseña temporal"});
  expect(screen.queryByText("Área de la librería")).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Contraseña actual"),"abc123.");
  await user.type(screen.getByLabelText(/Nueva contraseña \(/),"Mi-nueva-pass-2026");await user.type(screen.getByLabelText("Repite la nueva contraseña"),"Mi-nueva-pass-2026");
  await user.click(screen.getByRole("button",{name:"Guardar contraseña"}));
  await screen.findByText("Códigos de recuperación");
  await user.type(screen.getByLabelText("Contraseña actual"),"Mi-nueva-pass-2026");await user.click(screen.getByRole("button",{name:"Generar nuevos códigos"}));
  await screen.findByText("un-codigo-secreto");await user.click(screen.getByRole("button",{name:"He guardado los códigos"}));
  await screen.findByText("Área de la librería");expect(screen.queryByText("un-codigo-secreto")).not.toBeInTheDocument();
  const change=fetch.mock.calls.find(([url])=>String(url).endsWith("/auth/password"));
  expect(JSON.parse(change?.[1]?.body as string)).toEqual({currentPassword:"abc123.",newPassword:"Mi-nueva-pass-2026"}); // gitleaks:allow -- Contraseña ficticia usada solo en esta prueba.
});

it("permite recuperar sin correo usando usuario, código y contraseña nueva",async()=>{
  const fetch=vi.spyOn(globalThis,"fetch").mockImplementation(async(url)=>String(url).endsWith("/auth/recover")?reply(null,204):reply({code:"SESSION_REQUIRED"},401));
  wrap();const user=userEvent.setup();await user.click(await screen.findByRole("button",{name:"Olvidé mi contraseña"}));
  await user.type(screen.getByLabelText("Usuario"),"admin");await user.type(screen.getByLabelText("Código de recuperación"),"codigo-guardado");
  await user.type(screen.getByLabelText(/Nueva contraseña \(/),"Recuperada-pass-2026");await user.type(screen.getByLabelText("Repite la nueva contraseña"),"Recuperada-pass-2026");
  await user.click(screen.getByRole("button",{name:"Restablecer contraseña"}));await screen.findByText("Contraseña recuperada. Inicia sesión.");
  const call=fetch.mock.calls.find(([url])=>String(url).endsWith("/auth/recover"));expect(JSON.parse(call?.[1]?.body as string)).toEqual({username:"admin",code:"codigo-guardado",newPassword:"Recuperada-pass-2026"}); // gitleaks:allow -- Contraseña ficticia usada solo en esta prueba.
});

it("limpia el acceso al recibir una sesión revocada",async()=>{
  vi.spyOn(globalThis,"fetch").mockResolvedValue(reply(session));wrap();await screen.findByText("Área de la librería");
  act(()=>window.dispatchEvent(new Event("operator-required")));
  await waitFor(()=>expect(screen.queryByText("Área de la librería")).not.toBeInTheDocument());
  await screen.findByRole("button",{name:"Iniciar sesión"});
});
