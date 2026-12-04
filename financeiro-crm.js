(function(){
'use strict';
const $=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(n)||0);
const read=(k)=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return []}};
const write=(k,v)=>{localStorage.setItem(k,JSON.stringify(v));window.dispatchEvent(new Event('neo-financeiro-atualizado'))};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=s=>s?new Date(s+'T12:00:00').toLocaleDateString('pt-BR'):'—';
const download=(name,content,type='text/csv;charset=utf-8;')=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
const open=id=>{const m=$(id);if(m)m.hidden=false;document.body.style.overflow='hidden'};
const close=id=>{const m=$(id);if(m)m.hidden=true;document.body.style.overflow=''};
document.addEventListener('click',e=>{
 const t=e.target.closest('button');if(!t)return;
 if(t.id==='btn-abrir-financeiro'){open('neo-modal-financeiro');renderFinance();}
 if(t.id==='btn-abrir-marketing-crm'){open('neo-modal-marketing-crm');renderCRM();}
 if(t.dataset.neoClose)close(t.dataset.neoClose);
 if(t.dataset.nfEdit)editFinance(t.dataset.nfEdit);
 if(t.dataset.nfDelete&&confirm('Excluir este lançamento?')){write('neo_flux_financeiro',read('neo_flux_financeiro').filter(x=>x.id!==t.dataset.nfDelete));renderFinance()}
 if(t.dataset.nfPaid){const a=read('neo_flux_financeiro');const x=a.find(x=>x.id===t.dataset.nfPaid);if(x){x.status=x.status==='pago'?'pendente':'pago';write('neo_flux_financeiro',a);renderFinance()}}
 if(t.dataset.crmEdit)editCRM(t.dataset.crmEdit);
 if(t.dataset.crmDelete&&confirm('Excluir este cliente?')){write('neo_flux_crm',read('neo_flux_crm').filter(x=>x.id!==t.dataset.crmDelete));renderCRM()}
 if(t.dataset.crmCopy){const c=read('neo_flux_crm_campanhas').find(x=>x.id===t.dataset.crmCopy);if(c){const txt=c.nome+'\nSegmento: '+c.segmento+'\n\n'+c.mensagem;navigator.clipboard?.writeText(txt).then(()=>alert('Modelo da campanha copiado.')).catch(()=>prompt('Copie o modelo:',txt))}}
});
function renderFinance(){
 const all=read('neo_flux_financeiro'), valid=all.filter(x=>x.status!=='cancelado');
 const inc=valid.filter(x=>x.tipo==='receber'&&x.status==='pago').reduce((s,x)=>s+Number(x.valor),0);
 const out=valid.filter(x=>x.tipo==='pagar'&&x.status==='pago').reduce((s,x)=>s+Number(x.valor),0);
 const overdue=valid.filter(x=>x.status==='pendente'&&x.vencimento&&x.vencimento<new Date().toISOString().slice(0,10)).length;
 $('nf-receitas').textContent=money(inc);$('nf-despesas').textContent=money(out);$('nf-saldo').textContent=money(inc-out);$('nf-atrasados').textContent=overdue;
 const tb=$('nf-lista');if(tb)tb.innerHTML=all.slice().sort((a,b)=>(b.criado||0)-(a.criado||0)).map(x=>`<tr><td>${x.tipo==='receber'?'A receber':'A pagar'}</td><td>${esc(x.descricao)}${x.pessoa?' · '+esc(x.pessoa):''}</td><td>${esc(x.categoria)}</td><td>${money(x.valor)}</td><td>${date(x.vencimento)}</td><td>${esc(x.status)}</td><td><button type="button" data-nf-edit="${x.id}">Editar</button> <button type="button" data-nf-paid="${x.id}">${x.status==='pago'?'Reabrir':'Marcar pago'}</button> <button type="button" data-nf-delete="${x.id}">Excluir</button></td></tr>`).join('')||'<tr><td colspan="7">Nenhum lançamento cadastrado.</td></tr>';
 const d=$('neo-dash-receitas');if(d){d.textContent=money(inc);const dd=$('neo-dash-despesas'),ds=$('neo-dash-saldo');if(dd)dd.textContent=money(out);if(ds)ds.textContent=money(inc-out)}
}
function resetFinance(){ $('nf-form').reset();$('nf-id').value='';}
function editFinance(id){const x=read('neo_flux_financeiro').find(x=>x.id===id);if(!x)return;for(const k of ['id','tipo','categoria','descricao','pessoa','valor','vencimento','status','centro'])$('nf-'+k).value=x[k]??'';open('neo-modal-financeiro')}
$('nf-form')?.addEventListener('submit',e=>{e.preventDefault();const a=read('neo_flux_financeiro'),id=$('nf-id').value;const x={id:id||crypto.randomUUID?.()||String(Date.now()),tipo:$('nf-tipo').value,categoria:$('nf-categoria').value,descricao:$('nf-descricao').value.trim(),pessoa:$('nf-pessoa').value.trim(),valor:Number($('nf-valor').value),vencimento:$('nf-vencimento').value,status:$('nf-status').value,centro:$('nf-centro').value.trim(),criado:Date.now()};if(!x.descricao||x.valor<=0)return alert('Informe descrição e valor válido.');const i=a.findIndex(y=>y.id===id);if(i>=0)a[i]=x;else a.push(x);write('neo_flux_financeiro',a);resetFinance();renderFinance()});
$('nf-limpar')?.addEventListener('click',resetFinance);
$('nf-exportar')?.addEventListener('click',()=>{const a=read('neo_flux_financeiro');download('neo-flux-financeiro.csv',csv([['Tipo','Categoria','Descrição','Pessoa','Valor','Vencimento','Status','Centro de custos'],...a.map(x=>[x.tipo,x.categoria,x.descricao,x.pessoa,x.valor,x.vencimento,x.status,x.centro])]));});
$('nf-imprimir')?.addEventListener('click',()=>{const w=window.open('','_blank');if(!w)return alert('Permita pop-ups para gerar o relatório.');w.document.write('<html><head><title>Relatório financeiro</title><style>body{font:14px Arial;padding:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:6px;text-align:left}</style></head><body><h1>Relatório financeiro Neo Flux</h1>'+ $('nf-lista').parentElement.outerHTML+'</body></html>');w.document.close();w.print()});
function renderCRM(){const a=read('neo_flux_crm'),m=new Date().getMonth()+1;$('crm-total').textContent=a.length;$('crm-vip').textContent=a.filter(x=>x.vip).length;$('crm-recorrentes').textContent=a.filter(x=>x.recorrente).length;$('crm-aniversarios').textContent=a.filter(x=>x.aniversario&&Number(x.aniversario.slice(5,7))===m).length;
const q=($('crm-busca')?.value||'').toLowerCase();$('crm-lista').innerHTML=a.filter(x=>[x.nome,x.telefone,x.email,x.origem].join(' ').toLowerCase().includes(q)).map(x=>`<article class="neo-crm-item"><div><strong>${esc(x.nome)}</strong> ${x.vip?'<span class="neo-vip">VIP</span>':''} ${x.recorrente?'<span class="neo-vip">Recorrente</span>':''}<p>${esc(x.telefone||'')} ${esc(x.email||'')}</p><small>Origem: ${esc(x.origem)} · ${esc(x.tipo||'')} · Aniversário: ${date(x.aniversario)}</small><p>${esc(x.historico||'')}</p></div><div><button type="button" data-crm-edit="${x.id}">Editar</button> <button type="button" data-crm-delete="${x.id}">Excluir</button></div></article>`).join('')||'<p>Nenhum cliente encontrado.</p>';
$('crm-campanhas').innerHTML=read('neo_flux_crm_campanhas').map(c=>`<article class="neo-crm-item"><div><strong>${esc(c.nome)}</strong><p>${esc(c.segmento)} · ${esc(c.mensagem)}</p></div><button type="button" data-crm-copy="${c.id}">Copiar modelo</button></article>`).join('')||'<p>Nenhuma campanha salva.</p>'}
function resetCRM(){$('crm-form').reset();$('crm-id').value=''}
function editCRM(id){const x=read('neo_flux_crm').find(x=>x.id===id);if(!x)return;['id','nome','telefone','email','tipo','origem','aniversario','historico'].forEach(k=>$('crm-'+k).value=x[k]||'');$('crm-vip-check').checked=!!x.vip;$('crm-recorrente').checked=!!x.recorrente;open('neo-modal-marketing-crm')}
$('crm-form')?.addEventListener('submit',e=>{e.preventDefault();const a=read('neo_flux_crm'),id=$('crm-id').value,x={id:id||crypto.randomUUID?.()||String(Date.now()),nome:$('crm-nome').value.trim(),telefone:$('crm-telefone').value.trim(),email:$('crm-email').value.trim(),tipo:$('crm-tipo').value.trim(),origem:$('crm-origem').value,aniversario:$('crm-aniversario').value,vip:$('crm-vip-check').checked,recorrente:$('crm-recorrente').checked,historico:$('crm-historico').value.trim()};const i=a.findIndex(y=>y.id===id);if(i>=0)a[i]=x;else a.push(x);write('neo_flux_crm',a);resetCRM();renderCRM()});
$('crm-limpar')?.addEventListener('click',resetCRM);$('crm-busca')?.addEventListener('input',renderCRM);
$('crm-exportar')?.addEventListener('click',()=>download('neo-flux-clientes.csv',csv([['Nome','Telefone','E-mail','Tipo','Origem','Aniversário','VIP','Recorrente','Histórico'],...read('neo_flux_crm').map(x=>[x.nome,x.telefone,x.email,x.tipo,x.origem,x.aniversario,x.vip?'Sim':'Não',x.recorrente?'Sim':'Não',x.historico])])));
$('crm-campanha-form')?.addEventListener('submit',e=>{e.preventDefault();const a=read('neo_flux_crm_campanhas');a.unshift({id:crypto.randomUUID?.()||String(Date.now()),nome:$('crm-campanha').value.trim(),segmento:$('crm-segmento').value,mensagem:$('crm-mensagem').value.trim()});write('neo_flux_crm_campanhas',a);$('crm-campanha-form').reset();renderCRM()});
window.addEventListener('neo-financeiro-atualizado',()=>{renderFinance();if(!$('neo-modal-marketing-crm')?.hidden)renderCRM()});
document.addEventListener('click',e=>{if(e.target.classList?.contains('neo-module-overlay')){e.target.hidden=true;document.body.style.overflow=''}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){close('neo-modal-financeiro');close('neo-modal-marketing-crm')}});
document.addEventListener('DOMContentLoaded',()=>{renderFinance();renderCRM()});
})();

