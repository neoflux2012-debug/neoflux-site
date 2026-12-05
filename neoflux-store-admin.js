/* NEOFLUX STORE — painel administrativo corrigido */
import { auth, db } from './firebase-config.js';
import { collection, query, where, getDocs, getDoc, doc, setDoc, updateDoc, serverTimestamp, limit } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = v => (Number(v)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let sid='', catalog=[], settings={}, requests=[], busy=false;
const col = name => collection(db,name);
function status(msg,bad=false){const el=$('nfs-status');if(el){el.textContent=msg;el.style.color=bad?'#ff9a9a':'#8deaff';}}
function getSid(){return String(window.neoFluxStoreSubsiteId || window.neoPlanilhasContexto?.subsiteId || '').trim();}
function setBusy(v){busy=v;document.querySelectorAll('#neoflux-store-panel button').forEach(b=>b.disabled=v);}
function activate(show){
 const panel=$('neoflux-store-panel'),grid=$('subsite-cards-grid');if(!panel)return;
 if(!show){panel.hidden=true;if(grid)grid.hidden=false;const t=$('titulo-lista-festas')?.parentElement;if(t)t.hidden=false;return;}
 sid=getSid();
 if(!sid){status('Não encontrei uma empresa ativa. Volte ao painel, abra primeiro sua empresa e depois entre no NeoFlux Store.',true);return;}
 panel.hidden=false;if(grid)grid.hidden=true;const t=$('titulo-lista-festas')?.parentElement;if(t)t.hidden=true;
 panel.scrollIntoView({behavior:'smooth',block:'start'});loadAll().catch(e=>{console.error('[NeoFlux Store] loadAll:',e);status('Falha ao carregar: '+(e.code||'')+' '+e.message,true);});
}
async function loadAll(){
 if(!auth.currentUser)throw new Error('Sua sessão expirou. Entre novamente no NeoFlux.');
 sid=getSid();if(!sid)throw new Error('Empresa ativa não identificada. Abra a empresa pelo botão Acessar antes de abrir o Store.');
 status('Carregando catálogo e dados da loja…');
 const [p,s,r]=await Promise.all([
  getDocs(query(col('catalogo'),where('idSubsite','==',sid))),
  getDoc(doc(db,'neofluxStoreConfig',sid)),
  getDocs(query(col('neofluxStoreSolicitacoes'),where('idSubsite','==',sid),limit(100)))
 ]);
 catalog=p.docs.map(d=>({id:d.id,...d.data()}));settings=s.exists()?{id:s.id,...s.data()}:{};
 requests=r.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.criadoEm?.seconds||0)-(a.criadoEm?.seconds||0));render();status(`Loja carregada. ${catalog.length} produto(s) no catálogo e ${requests.length} solicitação(ões).`);
}
function render(){
 const published=catalog.filter(p=>settings.produtos?.[p.id]?.publicado).length;
 const pending=requests.filter(r=>!['recusada','cancelada','finalizada'].includes(r.status)).length;
 $('nfs-kpis').innerHTML=`<div class="nfs-kpi"><small>Produtos no PDV</small><strong>${catalog.length}</strong></div><div class="nfs-kpi"><small>Publicados na loja</small><strong>${published}</strong></div><div class="nfs-kpi"><small>Solicitações</small><strong>${requests.length}</strong></div><div class="nfs-kpi"><small>Em aberto</small><strong>${pending}</strong></div>`;
 const slug=settings.slug||('loja-'+sid);
 $('nfs-config').innerHTML=`<div class="nfs-form-grid"><label>Nome da loja<input id="nfs-nome" value="${esc(settings.nome||'')}" placeholder="Minha loja de festas"></label><label>Endereço da loja (identificador)<input id="nfs-slug" value="${esc(slug)}" placeholder="minha-loja"></label><label>WhatsApp<input id="nfs-whatsapp" value="${esc(settings.whatsapp||'')}" placeholder="5561999999999"></label><label>E-mail de contato<input id="nfs-email" value="${esc(settings.email||auth.currentUser?.email||'')}" placeholder="contato@empresa.com"></label></div><label class="nfs-check"><input id="nfs-publicada" type="checkbox" ${settings.publicada?'checked':''}> Loja publicada e visível ao público</label><button id="nfs-save-config" type="button" class="nfs-btn">Salvar configurações</button><p class="nfs-muted">Link público: <code>${location.origin}${location.pathname.replace(/index\.html?$/,'')}store.html?loja=${encodeURIComponent(slug)}</code></p>`;
 $('nfs-products').innerHTML=catalog.length?catalog.map(p=>{const cfg=settings.produtos?.[p.id]||{};const qty=Number(p.quantidade??p.quantidadeTotal)||0;return `<article class="nfs-product"><div><b>${esc(p.nome||'Produto sem nome')}</b><small>SKU: ${esc(p.sku||'—')} · Estoque: ${qty} · ${money(p.precoLocacao??p.preco)}</small></div><label><input type="checkbox" data-pub="${esc(p.id)}" ${cfg.publicado?'checked':''}> Publicar</label><label>Destaque <input type="checkbox" data-feature="${esc(p.id)}" ${cfg.destaque?'checked':''}></label><input class="nfs-desc" data-desc="${esc(p.id)}" value="${esc(cfg.descricao||'')}" placeholder="Descrição comercial (opcional)"></article>`}).join(''):'<p>Nenhum produto cadastrado no PDV. Cadastre primeiro no módulo Estoque/PDV.</p>';
 $('nfs-requests').innerHTML=requests.length?requests.map(r=>`<article class="nfs-request"><div><b>${esc(r.clienteNome||'Cliente')} · ${esc(r.numero||r.id.slice(0,8))}</b><small>${esc(r.telefone||'Sem telefone')} · ${esc(r.dataRetirada||'')} a ${esc(r.dataDevolucao||'')} · ${money(r.total)}</small><small>${(r.itens||[]).map(i=>`${esc(i.nome)} (${Number(i.quantidade)||1})`).join(' · ')}</small><small>Status: <strong>${esc(r.status||'recebida')}</strong></small></div><select data-status="${esc(r.id)}"><option value="recebida">Recebida</option><option value="em_analise">Em análise</option><option value="aprovada">Aprovada</option><option value="recusada">Recusada</option><option value="finalizada">Finalizada</option></select><button type="button" class="nfs-btn nfs-btn-small" data-save-status="${esc(r.id)}">Atualizar</button></article>`).join(''):'<p>Nenhuma solicitação recebida.</p>';
 requests.forEach(r=>{const s=document.querySelector(`[data-status="${CSS.escape(r.id)}"]`);if(s)s.value=r.status||'recebida';});
 $('nfs-store-link').textContent=`${location.origin}${location.pathname.replace(/index\.html?$/,'')}store.html?loja=${encodeURIComponent(slug)}`;
}
async function saveConfig(){
 const slug=$('nfs-slug').value.trim().toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');if(!slug)throw Error('Informe um identificador válido para a loja.');
 const data={idSubsite:sid,nome:$('nfs-nome').value.trim(),slug,whatsapp:$('nfs-whatsapp').value.trim(),email:$('nfs-email').value.trim(),publicada:$('nfs-publicada').checked,produtos:settings.produtos||{},atualizadoEm:serverTimestamp()};
 if(!settings.id)data.criadoEm=serverTimestamp();await setDoc(doc(db,'neofluxStoreConfig',sid),data,{merge:true});await loadAll();status('Configurações salvas.');
}
async function saveProducts(){
 if(!settings.id)throw Error('Salve primeiro as configurações da loja.');const map={...(settings.produtos||{})};
 catalog.forEach(p=>{const id=CSS.escape(p.id);map[p.id]={...(map[p.id]||{}),publicado:!!document.querySelector(`[data-pub="${id}"]`)?.checked,destaque:!!document.querySelector(`[data-feature="${id}"]`)?.checked,descricao:document.querySelector(`[data-desc="${id}"]`)?.value||''};});
 await updateDoc(doc(db,'neofluxStoreConfig',sid),{produtos:map,atualizadoEm:serverTimestamp()});
 for(const p of catalog){const ref=doc(db,'neofluxStorePublicProducts',`${sid}_${p.id}`),cfg=map[p.id]||{},qty=Math.max(0,Number(p.quantidade??p.quantidadeTotal)||0);if(cfg.publicado&&p.ativo!==false&&p.status!=='inativo'){
  await setDoc(ref,{idSubsite:sid,publicado:true,produtoId:p.id,nome:p.nome||'',sku:p.sku||'',categoria:p.categoria||'',descricao:cfg.descricao||p.descricao||'',foto:(p.fotos||[])[0]||p.foto||'',precoLocacao:Number(p.precoLocacao??p.preco)||0,quantidade:qty,destaque:!!cfg.destaque,atualizadoEm:serverTimestamp()});
 }else{const old=await getDoc(ref);if(old.exists())await updateDoc(ref,{publicado:false,atualizadoEm:serverTimestamp()});}}
 await loadAll();status('Vitrine sincronizada.');
}
async function updateRequest(id){const value=document.querySelector(`[data-status="${CSS.escape(id)}"]`)?.value;if(!value)return;await updateDoc(doc(db,'neofluxStoreSolicitacoes',id),{status:value,atualizadoEm:serverTimestamp(),atualizadoPor:auth.currentUser.uid});await loadAll();status('Status atualizado.');}
function install(){
 const grid=$('subsite-cards-grid');if(!grid){console.error('[NeoFlux Store] #subsite-cards-grid não encontrado.');return;}
 if(!$('nfs-card')){const card=document.createElement('div');card.id='nfs-card';card.className='subsite-card';card.style.cssText='background:linear-gradient(145deg,#101f35,#17112e);border:1px solid #00d2ff;border-radius:16px;padding:25px;color:white';card.innerHTML='<div style="font-size:26px;color:#00d2ff">▣</div><h3>NeoFlux Store</h3><p>Crie sua loja virtual integrada ao catálogo do PDV e receba solicitações de locação.</p><button id="nfs-open" type="button" class="nfs-btn">Gerenciar NeoFlux Store</button>';const employee=$('card-funcionarios-permissoes');if(employee&&employee.parentElement===grid)employee.insertAdjacentElement('afterend',card);else grid.appendChild(card);card.querySelector('#nfs-open').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();activate(true);});}
 if(!$('neoflux-store-panel')){const panel=document.createElement('section');panel.id='neoflux-store-panel';panel.hidden=true;panel.className='nfs-panel';panel.innerHTML=`<header class="nfs-head"><div><small>COMÉRCIO DIGITAL</small><h2>NeoFlux Store</h2><p>Loja virtual integrada ao catálogo do NeoFlux Festas.</p></div><button id="nfs-back" type="button" class="nfs-btn nfs-secondary">← Voltar ao painel</button></header><div id="nfs-status" class="nfs-status">Aguardando carregamento…</div><div id="nfs-kpis" class="nfs-kpis"></div><nav class="nfs-tabs"><button type="button" data-tab="config" class="active">Minha loja</button><button type="button" data-tab="products">Vitrine de produtos</button><button type="button" data-tab="requests">Reservas e pedidos</button></nav><section class="nfs-pane" id="nfs-tab-config"><h3>Configurações da loja</h3><div id="nfs-config"></div></section><section class="nfs-pane" id="nfs-tab-products" hidden><div class="nfs-section-head"><h3>Produtos do PDV</h3><button id="nfs-save-products" type="button" class="nfs-btn">Salvar vitrine</button></div><p class="nfs-muted">O cadastro e o estoque continuam sendo controlados pelo PDV.</p><div id="nfs-products"></div></section><section class="nfs-pane" id="nfs-tab-requests" hidden><h3>Solicitações de locação</h3><div id="nfs-requests"></div></section><footer class="nfs-footer"><span>Endereço público</span><code id="nfs-store-link"></code><button id="nfs-refresh" type="button" class="nfs-btn nfs-secondary">Atualizar dados</button></footer>`;grid.insertAdjacentElement('afterend',panel);
 panel.querySelector('#nfs-back').onclick=()=>activate(false);panel.querySelector('#nfs-refresh').onclick=()=>loadAll().catch(e=>status(e.message,true));panel.querySelector('#nfs-save-products').onclick=()=>saveProducts().catch(e=>status(e.message,true));
 panel.addEventListener('click',e=>{const tab=e.target.closest('[data-tab]');if(tab){panel.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===tab));panel.querySelectorAll('.nfs-pane').forEach(p=>p.hidden=p.id!=='nfs-tab-'+tab.dataset.tab);}if(e.target.id==='nfs-save-config')saveConfig().catch(err=>status((err.code||'')+' '+err.message,true));const save=e.target.closest('[data-save-status]');if(save)updateRequest(save.dataset.saveStatus).catch(err=>status((err.code||'')+' '+err.message,true));});
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
window.addEventListener('neo:subsite-change',()=>{sid=getSid();});window.addEventListener('neo:subsite-ready',()=>{sid=getSid();});
