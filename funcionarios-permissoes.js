import { app, auth, db } from "./firebase-config.js";
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, query, where, getDocs, addDoc, doc, updateDoc, serverTimestamp, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = id => document.getElementById(id);
const modulos = ["PDV","Clientes","Financeiro","Estoque","Entregas/retiradas","Montagens","Atendimento","Relatórios","Configurações"];
const perfis = ["Proprietário","Administrador","Gerente","Vendedor","Financeiro","Estoquista","Motorista","Decorador","Atendente"];
let ownerUid = null, membros = [];
const section = $("nf-equipe");
const btnAbrir = $("btn-abrir-funcionarios");
const btnAbrirDashboard = $("nf-equipe-abrir");
const alertar = msg => { $("nf-equipe-alerta").textContent = msg; };
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function renderPermissoes(selected = []) {
  $("nf-equipe-permissoes").innerHTML = modulos.map(m => `<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" value="${esc(m)}" ${selected.includes(m)?"checked":""}> ${esc(m)}</label>`).join("");
}
async function audit(acao, detalhes) {
  if (!ownerUid || !auth.currentUser) return;
  await addDoc(collection(db,"auditoria_funcionarios"), {
    ownerUid, atorUid:auth.currentUser.uid, atorEmail:auth.currentUser.email || "",
    acao, detalhes:String(detalhes || ""), criadoEm:serverTimestamp()
  });
}
async function carregar() {
  if (!ownerUid) return;
  const snap = await getDocs(query(collection(db,"funcionarios"),where("ownerUid","==",ownerUid)));
  membros = snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.nome||"").localeCompare(b.nome||""));
  $("nf-equipe-lista").innerHTML = membros.length ? membros.map(m=>`<div style="padding:12px 0;border-bottom:1px solid #30333b">
   <strong>${esc(m.nome)}</strong> <span style="color:${m.bloqueado?'#ff7272':'#00d2ff'}">${m.bloqueado?'• Bloqueado':'• Ativo'}</span><br>
   <small>${esc(m.email)} · ${esc(m.perfil)}</small><br><small>Permissões: ${esc((m.permissoes||[]).join(", ")||"Nenhuma")}</small>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
   <button type="button" data-edit="${esc(m.id)}">Editar</button><button type="button" data-block="${esc(m.id)}">${m.bloqueado?'Desbloquear':'Bloquear'}</button><button type="button" data-reset="${esc(m.email)}">Recuperar senha</button></div></div>`).join("") : "<p>Nenhum funcionário cadastrado.</p>";
  const logs = await getDocs(query(collection(db,"auditoria_funcionarios"),where("ownerUid","==",ownerUid),limit(50)));
  const atividades = logs.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.criadoEm?.seconds||0)-(a.criadoEm?.seconds||0));
  $("nf-equipe-auditoria").innerHTML = atividades.length ? atividades.map(a=>`<div style="padding:8px 0;border-bottom:1px solid #30333b"><strong>${esc(a.acao)}</strong> — ${esc(a.detalhes)}<br><small>${esc(a.atorEmail)} · ${a.criadoEm?.toDate ? a.criadoEm.toDate().toLocaleString("pt-BR") : "agora"}</small></div>`).join("") : "<p>Nenhuma atividade registrada.</p>";
}
function limpar() {
  $("nf-equipe-form").reset(); $("nf-equipe-id").value=""; $("nf-equipe-desconto").value="0";
  $("nf-equipe-email").disabled=false; $("nf-equipe-form-titulo").textContent="Adicionar funcionário"; renderPermissoes();
}
async function abrirEquipe() {
  if (typeof window.neoFestasTemAba === "function" && !window.neoFestasTemAba("funcionarios")) { alertar("O módulo Funcionários e Permissões está disponível a partir do plano Pro."); return; }
  if (!section) { console.error("Elemento #nf-equipe não encontrado no index.html"); alert("A tela de funcionários não foi encontrada. Publique o index.html atualizado."); return; }
  if (!auth.currentUser) { alertar("Faça login para gerenciar a equipe."); return; }
  ownerUid = auth.currentUser.uid;
  section.hidden = false;
  const pdv = $("festas-pdv"); if (pdv) pdv.hidden = true;
  const dash = $("festas-dashboard"); if (dash) dash.hidden = true;
  renderPermissoes();
  try { await carregar(); alertar("Equipe carregada."); } catch(e) { alertar("Falha ao carregar. Verifique as regras do Firestore: "+e.message); }
  section.scrollIntoView({behavior:"smooth",block:"start"});
}
// Delegação no documento: funciona mesmo se o dashboard renderizar/recriar o card.
document.addEventListener("click", (event) => {
  const botaoCard = event.target.closest("#btn-abrir-funcionarios");
  const botaoDashboard = event.target.closest("#nf-equipe-abrir");
  if (!botaoCard && !botaoDashboard) return;
  event.preventDefault();
  abrirEquipe().catch((err) => {
    console.error("Falha ao abrir Funcionários e permissões:", err);
    const aviso = $("nf-equipe-alerta");
    if (aviso) aviso.textContent = "Não foi possível abrir o módulo. Confira se o arquivo funcionarios-permissoes.js foi publicado e se você está conectado.";
  });
});
$("nf-equipe-voltar")?.addEventListener("click",()=>{section.hidden=true; const dash=$("festas-dashboard"); if(dash) dash.hidden=false; $("festas-pdv").hidden=true; (dash||$("festas-pdv")).scrollIntoView({behavior:"smooth",block:"start"});});
$("nf-equipe-limpar")?.addEventListener("click",limpar);
$("nf-equipe-form")?.addEventListener("submit",async e=>{
 e.preventDefault();
 if(!auth.currentUser) return alertar("Sessão encerrada. Entre novamente.");
 ownerUid=auth.currentUser.uid;
 const id=$("nf-equipe-id").value, nome=$("nf-equipe-nome").value.trim(), email=$("nf-equipe-email").value.trim().toLowerCase();
 const permissoes=[...$("nf-equipe-permissoes").querySelectorAll("input:checked")].map(x=>x.value);
 const dados={ownerUid,nome,email,perfil:$("nf-equipe-perfil").value,permissoes,limiteDesconto:Number($("nf-equipe-desconto").value||0),podeAprovarCancelamentos:$("nf-equipe-aprovar-cancelamento").checked,atualizadoEm:serverTimestamp()};
 try {
  if(id) {
   const antigo=membros.find(m=>m.id===id);
   await updateDoc(doc(db,"funcionarios",id),dados);
   await audit("Funcionário atualizado",`${nome} (${email}); permissões: ${permissoes.join(", ")}`);
  } else {
   const limiteFuncionarios = typeof window.neoFestasLimite === "function" ? window.neoFestasLimite("funcionarios") : 0;
   if (limiteFuncionarios <= 0) throw new Error("O cadastro de funcionários não está disponível no seu plano.");
   const existentes = await getDocs(query(collection(db,"funcionarios"),where("ownerUid","==",ownerUid)));
   if (existentes.size >= limiteFuncionarios) throw new Error(`Você atingiu o limite de ${limiteFuncionarios} funcionário(s) do seu plano.`);
   // Conta criada numa instância secundária para não encerrar a sessão do proprietário.
   const secundario=initializeApp(app.options,`nf-equipe-${Date.now()}`);
   const authSec=getAuth(secundario);
   try {
    const senhaTemp=crypto.randomUUID()+"A9!";
    const cred=await createUserWithEmailAndPassword(authSec,email,senhaTemp);
    await addDoc(collection(db,"funcionarios"),{...dados,uid:cred.user.uid,bloqueado:false,criadoEm:serverTimestamp()});
   } finally { await deleteApp(secundario); }
   // Registra e solicita redefinição de senha pelo fluxo padrão do Firebase.
   const sec2=initializeApp(app.options,`nf-reset-${Date.now()}`);
   try { await sendPasswordResetEmail(getAuth(sec2),email); } finally { await deleteApp(sec2); }
   await audit("Funcionário cadastrado",`${nome} (${email})`);
  }
  limpar(); await carregar(); alertar(id?"Funcionário atualizado.":"Funcionário cadastrado. Um e-mail de redefinição de senha foi solicitado.");
 } catch(err) { console.error(err); alertar("Não foi possível salvar: "+(err.code||err.message)); }
});
$("nf-equipe-lista")?.addEventListener("click",async e=>{
 const edit=e.target.closest("[data-edit]"), block=e.target.closest("[data-block]"), reset=e.target.closest("[data-reset]");
 try {
  if(edit) {
   const m=membros.find(x=>x.id===edit.dataset.edit); if(!m)return;
   $("nf-equipe-id").value=m.id; $("nf-equipe-nome").value=m.nome||""; $("nf-equipe-email").value=m.email||"";
   $("nf-equipe-email").disabled=true; $("nf-equipe-perfil").value=m.perfil||"Atendente";
   $("nf-equipe-desconto").value=m.limiteDesconto??0; $("nf-equipe-aprovar-cancelamento").checked=!!m.podeAprovarCancelamentos;
   $("nf-equipe-form-titulo").textContent="Editar funcionário"; renderPermissoes(m.permissoes||[]);
   $("nf-equipe-form").scrollIntoView({behavior:"smooth",block:"start"});
  } else if(block) {
   const m=membros.find(x=>x.id===block.dataset.block); if(!m)return;
   await updateDoc(doc(db,"funcionarios",m.id),{bloqueado:!m.bloqueado,atualizadoEm:serverTimestamp()});
   await audit(m.bloqueado?"Funcionário desbloqueado":"Funcionário bloqueado",m.nome);
   await carregar(); alertar("Status atualizado. O bloqueio de login precisa ser reforçado pelas regras/autorização do servidor.");
  } else if(reset) {
   const sec=initializeApp(app.options,`nf-reset-${Date.now()}`);
   try { await sendPasswordResetEmail(getAuth(sec),reset.dataset.reset); } finally { await deleteApp(sec); }
   await audit("Recuperação de senha solicitada",reset.dataset.reset); await carregar(); alertar("Solicitação de redefinição enviada, se o e-mail estiver cadastrado.");
  }
 } catch(err) { alertar("Operação não concluída: "+err.message); }
});
renderPermissoes();
