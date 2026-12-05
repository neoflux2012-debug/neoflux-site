import { auth, db } from './firebase-config.js';
import { onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { doc, getDoc, setDoc, collection, addDoc, query, where, getDocs, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = id => document.getElementById(id);
const getCard = () => $('nfs-card');
const modal = $('neoflux-store-assinatura-modal');
let perfil = {}, assinatura = null, sid = '';
const dinheiro = v => Number(v || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function feedback(msg){ const el=$('neoflux-store-assinatura-feedback'); if(el)el.textContent=msg; }
function abrirModal(){ if(modal)modal.hidden=false; atualizarAcoesModal(); }
function fecharModal(){ if(modal)modal.hidden=true; }
function dataFim(){ const v=assinatura?.venceEm; if(!v)return null; const d=v?.toDate?v.toDate():new Date(v); return Number.isNaN(d.getTime())?null:d; }
function atualizarCard(){
 const card=getCard();
 if(!card)return;
 const btn=$('nfs-open');
 const planoAtivo=perfil.statusPagamento==='ativo'||perfil.planoAtivo===true||perfil.assinaturaAtiva===true;
 card.hidden=!planoAtivo;
 card.style.filter='grayscale(1)';card.style.background='linear-gradient(145deg,#171717,#050505)';card.style.border='1px solid #777';
 const title=card.querySelector('h3');if(title)title.textContent='NeoFlux Store';
 const desc=card.querySelector('p');if(desc)desc.textContent='Seu site próprio, 100% personalizável.';
 if(btn){btn.textContent='Abrir';btn.style.background='#555';btn.style.color='#fff';btn.disabled=false;}
}
async function carregar(user){
 const ps=await getDoc(doc(db,'usuarios',user.uid));perfil=ps.exists()?ps.data():{};
 sid=String(window.neoPlanilhasContexto?.subsiteId||window.neoFluxStoreSubsiteId||perfil.subsiteId||'').trim();
 const ss=await getDoc(doc(db,'neoflux_store_assinaturas',user.uid));assinatura=ss.exists()?ss.data():null;
 const pagamentos=await getDocs(query(collection(db,'pagamentos_planos'),where('uid','==',user.uid)));
 if(pagamentos.docs.some(d=>d.data().tipo==='neoflux_store'&&d.data().status==='pendente')) assinatura={...(assinatura||{}),status:'pendente'};
 if(sid && assinatura && !assinatura.subsiteId){assinatura.subsiteId=sid;}
 atualizarCard(); atualizarAcoesModal();
}
document.addEventListener('neoflux-store-open-details',()=>abrirModal());
window.addEventListener('neoflux-store-payment-pending',()=>{assinatura={...(assinatura||{}),status:'pendente'};atualizarAcoesModal();});
function atualizarAcoesModal(){
 const ativo=assinatura?.status==='ativo'&&dataFim()&&dataFim()>new Date()&&!assinatura?.bloqueadoPermanentemente;
 const pendente=assinatura?.status==='pendente';
 const assinar=$('neoflux-store-assinar'),personalizar=$('neoflux-store-personalizar'),abrir=$('neoflux-store-abrir-site');
 if(assinar){assinar.hidden=!!ativo;assinar.disabled=!!pendente;assinar.textContent=pendente?'Pagamento pendente':'Assinar por R$ 99,99';}
 if(personalizar)personalizar.hidden=!ativo;
 if(abrir)abrir.hidden=!ativo;
 if(assinatura?.bloqueadoPermanentemente){if(assinar){assinar.hidden=false;assinar.disabled=true;assinar.textContent='Site bloqueado permanentemente';}if(personalizar)personalizar.hidden=true;if(abrir)abrir.hidden=true;}
}
$('neoflux-store-abrir-site')?.addEventListener('click',async()=>{
 let slug=assinatura?.slug||'';const subId=assinatura?.subsiteId||sid;
 if(!slug&&subId){const cfg=await getDoc(doc(db,'neofluxStoreConfig',subId));if(cfg.exists())slug=cfg.data().slug||'';}
 if(!slug)slug=`loja-${subId}`;
 const cfg=subId?await getDoc(doc(db,'neofluxStoreConfig',subId)):null;
 if(!cfg?.exists()||cfg.data().publicada!==true){feedback('Antes de abrir o site, clique em “Personalizar meu site”, configure sua loja e marque a opção de publicar.');return;}
 window.open(`./store.html?loja=${encodeURIComponent(slug)}`,'_blank','noopener');
});
$('neoflux-store-personalizar')?.addEventListener('click',()=>{fecharModal();window.neoFluxStoreAbrirPainel?.();});
$('neoflux-store-fechar')?.addEventListener('click',fecharModal);
modal?.addEventListener('click',e=>{if(e.target===modal)fecharModal();});
$('neoflux-store-assinar')?.addEventListener('click',async()=>{
 const user=auth.currentUser;if(!user)return feedback('Entre na sua conta para contratar o NeoFlux Store.');
 if(assinatura?.bloqueadoPermanentemente)return feedback('Este site foi bloqueado permanentemente.');
 if(assinatura?.status==='pendente')return feedback('Já existe um pagamento aguardando aprovação.');
 try{
  const pend=await getDocs(query(collection(db,'pagamentos_planos'),where('uid','==',user.uid)));
  if(pend.docs.some(d=>d.data().tipo==='neoflux_store'&&d.data().status==='pendente'))return feedback('Já existe uma confirmação de pagamento pendente. Aguarde a análise da administração.');
  if(!window.neoStoreAbrirTelaPagamento)throw new Error('A tela de pagamento ainda está carregando. Atualize a página.');
  fecharModal(); await window.neoStoreAbrirTelaPagamento();
 }catch(e){feedback(e.message||'Não foi possível iniciar a contratação.');}
});
// O cartão é criado dinamicamente por neoflux-store-admin.js. Observamos sua
// inserção para não guardar uma referência nula durante a inicialização.
const cardObserver = new MutationObserver(() => {
 if(getCard()) atualizarCard();
});
cardObserver.observe(document.documentElement,{childList:true,subtree:true});
onAuthStateChanged(auth, user=>{
 if(user)carregar(user).catch(e=>{console.error('NeoFlux Store assinatura:',e);feedback('Não foi possível carregar a assinatura: '+(e.code||e.message||'erro'));});
 else {perfil={};assinatura=null;const c=getCard();if(c)c.hidden=true;}
});
