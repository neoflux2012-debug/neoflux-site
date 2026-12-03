
import {auth,db} from "./firebase-config.js";
import {onAuthStateChanged,signOut} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
 doc,getDoc,collection,getDocs,addDoc,updateDoc,deleteDoc,
 serverTimestamp,query,orderBy,limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=id=>document.getElementById(id);
const uid=()=>auth.currentUser?.uid;

let profile={},view="dashboard",cache={},cart=[],selectedOrder=null;

const defs={
 cardapio:{title:"Cardápio e produtos",col:"products",fields:[
  ["name","Nome","text",1],["category","Categoria","text",1],
  ["price","Preço (R$)","number",1],["cost","Custo (R$)","number"],
  ["sku","Código interno","text"],["stockTracked","Controla estoque?","select",0,["Não","Sim"]],
  ["available","Disponível?","select",0,["Sim","Não"]],["description","Descrição","text"]
 ]},
 estoque:{title:"Estoque e ingredientes",col:"ingredients",fields:[
  ["name","Ingrediente","text",1],["unit","Unidade (kg, un, L...)","text",1],
  ["quantity","Quantidade atual","number",1],["minimum","Estoque mínimo","number"],
  ["cost","Custo unitário (R$)","number"],["supplier","Fornecedor","text"],
  ["expiry","Validade","date"]
 ]},
 clientes:{title:"Clientes e fidelização",col:"customers",fields:[
  ["name","Nome","text",1],["phone","Telefone","tel"],["email","E-mail","email"],
  ["birth","Aniversário","date"],["points","Pontos","number"],
  ["cashback","Cashback (R$)","number"],["notes","Preferências / observações","text"]
 ]},
 equipe:{title:"Funcionários e permissões",col:"staff",fields:[
  ["name","Nome","text",1],["email","E-mail","email",1],
  ["role","Perfil","select",1,["Gerente","Caixa","Garçom","Cozinheiro","Entregador"]],
  ["active","Ativo?","select",0,["Sim","Não"]]
 ]},
 financeiro:{title:"Financeiro — receitas e despesas",col:"transactions",fields:[
  ["description","Descrição","text",1],["type","Tipo","select",1,["Receita","Despesa"]],
  ["category","Categoria","text"],["amount","Valor (R$)","number",1],
  ["date","Data","date",1],
  ["method","Forma","select",0,["Dinheiro","PIX","Crédito","Débito","Vale-refeição","Vale-alimentação","Outro"]],
  ["notes","Observação","text"]
 ]},
 delivery:{title:"Delivery e entregas",col:"deliveries",fields:[
  ["customer","Cliente","text",1],["phone","Telefone","tel"],
  ["address","Endereço","text",1],["neighborhood","Bairro","text"],
  ["fee","Taxa (R$)","number"],["courier","Entregador","text"],
  ["status","Status","select",1,["Recebido","Em preparo","Saiu para entrega","Entregue","Cancelado"]],
  ["estimate","Previsão","text"]
 ]},
 pagamentos:{title:"Pagamentos, estornos e conciliação",col:"payments",fields:[
  ["orderId","Pedido / referência","text",1],["amount","Valor (R$)","number",1],
  ["method","Método","select",1,["Dinheiro","PIX","Crédito","Débito","Vale-refeição","Vale-alimentação"]],
  ["status","Situação","select",1,["Pendente","Pago","Estornado","Reembolsado"]],
  ["proof","Comprovante / referência","text"]
 ]},
 config:{title:"Configurações do restaurante",col:"settings",fields:[
  ["restaurantName","Nome do restaurante","text",1],["phone","Telefone","tel"],
  ["address","Endereço","text"],["tax","Taxa de serviço (%)","number"],
  ["tip","Gorjeta (%)","number"],["openingHours","Horário de funcionamento","text"],
  ["receiptFooter","Rodapé do comprovante","text"],["currency","Moeda","select",0,["BRL"]]
 ]}
};

const FOOD_PLANOS={
 food_start:{
  nome:"Cozinha Inicial",
  nivel:1,
  preco:49.90,
  recursos:[
   "dashboard","pdv","mesas","cardapio","cozinha",
   "pagamentos","clientes","relatorios","marketplace","config"
  ]
 },
 food_pro:{
  nome:"Cozinha Plus",
  nivel:2,
  preco:79.99,
  recursos:[
   "dashboard","pdv","mesas","cardapio","cozinha",
   "pagamentos","clientes","relatorios","marketplace","config",
   "estoque","fichas_tecnicas","delivery","equipe",
   "permissoes","relatorios_avancados","promocoes"
  ]
 },
 food_enterprise:{
  nome:"Cozinha Premium",
  nivel:3,
  preco:149.90,
  recursos:[
   "dashboard","pdv","mesas","cardapio","cozinha",
   "pagamentos","clientes","relatorios","marketplace","config",
   "estoque","fichas_tecnicas","delivery","equipe",
   "permissoes","relatorios_avancados","promocoes",
   "financeiro","custos","margens","fornecedores","compras",
   "controle_perdas","controle_validade","fidelizacao",
   "cashback","cupons","campanhas","indicadores_avancados",
   "inteligencia_vendas","multiunidades"
  ]
 }
};

const names={
 orders:"Pedidos",tables:"Mesas",products:"Produtos",
 ingredients:"Ingredientes",customers:"Clientes",
 staff:"Funcionários",transactions:"Movimentações",
 deliveries:"Entregas",payments:"Pagamentos"
};

function foodTemRecurso(recurso){
 const plano=FOOD_PLANOS[profile.food?.plano];
 return Boolean(plano&&plano.recursos.includes(recurso));
}

function aplicarPermissoesFood(){
 document.querySelectorAll("#food-nav [data-view]").forEach(botao=>{
  botao.hidden=!foodTemRecurso(botao.dataset.view);
 });
}

const money=n=>(Number(n)||0).toLocaleString("pt-BR",{
 style:"currency",currency:"BRL"
});

const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({
 "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[c]));

const col=k=>collection(db,"food",uid(),k);

async function list(k){
 const snap=await getDocs(
  query(col(k),orderBy("createdAt","desc"),limit(300))
 ).catch(()=>getDocs(col(k)));

 return snap.docs.map(d=>({id:d.id,...d.data()}));
}

async function save(k,data,id){
 if(id){
  await updateDoc(doc(col(k),id),{
   ...data,updatedAt:serverTimestamp()
  });
 }else{
  await addDoc(col(k),{
   ...data,createdAt:serverTimestamp(),createdBy:uid()
  });
 }
}

function alertMsg(s){
 $("food-alert").textContent=s;
 $("food-alert").hidden=false;
 setTimeout(()=>$("food-alert").hidden=true,5000);
}

function fieldHTML(f){
 let [key,label,type="text",required,opts]=f;
 let input=type==="select"
  ?`<select name="${key}">${(opts||[]).map(x=>`<option>${esc(x)}</option>`).join("")}</select>`
  :`<input name="${key}" type="${type}" ${required?"required":""} ${type==="number"?'step="0.01" min="0"':""}>`;

 return `<label>${esc(label)}${input}</label>`;
}

async function render(){
 $("food-page-title").textContent=({
  dashboard:"Dashboard",
  pdv:"Frente de caixa",
  mesas:"Gestão de mesas",
  cozinha:"Cozinha (KDS)",
  relatorios:"Relatórios",
  ...Object.fromEntries(Object.entries(defs).map(([k,v])=>[k,v.title]))
 })[view]||view;

 const root=$("food-content");

 if(view==="dashboard"){
  let [orders,products,ingredients,transactions]=await Promise.all([
   list("orders"),list("products"),list("ingredients"),list("transactions")
  ]);

  let today=new Date().toISOString().slice(0,10);
  let tod=orders.filter(x=>(x.createdAt?.toDate?.().toISOString().slice(0,10)||x.date)===today);
  let sales=tod.filter(x=>x.status!=="Cancelado").reduce((a,x)=>a+Number(x.total||0),0);
  let pending=orders.filter(x=>!["Entregue","Cancelado","Finalizado"].includes(x.status)).length;
  let low=ingredients.filter(x=>Number(x.quantity||0)<=Number(x.minimum||0));

  root.innerHTML=`
   <div class="food-grid">
    <div class="food-card"><span class="food-kpi-icon">R$</span><small>Faturamento de hoje</small><strong>${money(sales)}</strong></div>
    <div class="food-card"><small>Pedidos hoje</small><strong>${tod.length}</strong></div>
    <div class="food-card"><small>Em andamento</small><strong>${pending}</strong></div>
    <div class="food-card"><small>Produtos cadastrados</small><strong>${products.length}</strong></div>
   </div>
   <div class="food-two">
    <div class="food-panel">
     <div class="food-section-title"><h2>Pedidos recentes</h2><button class="food-btn secondary" data-go="pdv">Novo pedido</button></div>
     ${orders.slice(0,7).map(o=>`
      <div class="food-order-line">
       <span>#${esc(o.number||o.id.slice(0,6))} · ${esc(o.customer||"Balcão")}<br><small>${esc(o.status||"Recebido")}</small></span>
       <b>${money(o.total)}</b>
      </div>`).join("")||'<p class="food-empty">Nenhum pedido registrado.</p>'}
    </div>
    <div class="food-panel">
     <h2>Alertas de estoque</h2>
     ${low.map(x=>`<div class="food-order-line"><span>${esc(x.name)}</span><b>${x.quantity} ${esc(x.unit||"")}</b></div>`).join("")||'<p class="food-empty">Nenhum ingrediente abaixo do mínimo.</p>'}
     <div class="food-section-title"><h2>Operação</h2><span class="food-status">Sistema ativo</span></div>
     <p>Pedidos, estoque, caixa e cozinha conectados ao banco de dados.</p>
    </div>
   </div>`;
  return;
 }

 if(view==="pdv"){
  let products=await list("products");
  let customers=await list("customers");
  cache.products=products;

  root.innerHTML=`
   <div class="food-two">
    <div class="food-panel">
     <div class="food-section-title"><h2>Cardápio disponível</h2><span>${products.length} itens</span></div>
     <div class="food-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      ${products.filter(p=>p.available!=="Não").map(p=>`
       <button class="food-card" data-add="${p.id}" style="text-align:left;cursor:pointer">
        <small>${esc(p.category||"Produto")}</small>
        <strong style="font-size:16px">${esc(p.name)}</strong>
        <b>${money(p.price)}</b>
       </button>`).join("")||'<p class="food-empty">Cadastre produtos no Cardápio antes de vender.</p>'}
     </div>
    </div>
    <div class="food-panel">
     <h2>Novo pedido</h2>
     <form id="order-form">
      <label>Cliente<select name="customer"><option value="">Balcão</option>${customers.map(c=>`<option>${esc(c.name)}</option>`).join("")}</select></label>
      <label>Tipo<select name="type"><option>Balcão</option><option>Mesa</option><option>Retirada</option><option>Delivery</option></select></label>
      <label>Mesa<input name="table" type="text" placeholder="Número da mesa"></label>
      <div id="cart-lines">${cartHTML()}</div>
      <label>Desconto (R$)<input name="discount" type="number" min="0" step=".01" value="0"></label>
      <label>Observações<textarea name="notes"></textarea></label>
      <button class="food-btn" type="submit">Enviar pedido para cozinha</button>
     </form>
    </div>
   </div>`;
  return;
 }

 if(view==="mesas"){
  let tables=await list("tables");
  let orders=await list("orders");

  root.innerHTML=`
   <div class="food-section-title"><h2>Mapa do salão</h2><button class="food-btn" id="add-table">Cadastrar mesa</button></div>
   <div class="food-grid">
    ${tables.map(t=>{
     let o=orders.find(x=>String(x.table)===String(t.number)&&!["Entregue","Cancelado","Finalizado"].includes(x.status));
     return `
      <div class="food-card">
       <small>MESA</small><strong>${esc(t.number)}</strong>
       <span class="food-pill">${o?"Ocupada":esc(t.status||"Livre")}</span>
       <p>${o?`Pedido ${esc(o.number||o.id.slice(0,6))} · ${money(o.total)}`:"Disponível"}</p>
       <button class="food-btn secondary" data-table-status="${t.id}">Alterar status</button>
      </div>`;
    }).join("")||'<p class="food-empty">Cadastre as mesas para montar o mapa do salão.</p>'}
   </div>`;
  return;
 }

 if(view==="cozinha"){
  let orders=await list("orders");

  root.innerHTML=`
   <div class="food-section-title"><h2>Fila de preparo</h2><button class="food-btn secondary" id="refresh-view">Atualizar</button></div>
   <div class="food-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">
    ${["Recebido","Em preparo","Pronto"].map(st=>`
     <div class="food-panel">
      <h2>${st}</h2>
      ${orders.filter(o=>o.status===st).map(o=>`
       <article class="food-card" style="margin-top:10px">
        <b>Pedido #${esc(o.number||o.id.slice(0,6))}</b>
        <p>${esc(o.customer||o.type||"Balcão")} · ${esc(o.table||"")}</p>
        ${(o.items||[]).map(i=>`<div>${i.qty}x ${esc(i.name)}</div>`).join("")}
        <p>${esc(o.notes||"")}</p>
        <button class="food-btn" data-order-next="${o.id}">${st==="Recebido"?"Iniciar preparo":st==="Em preparo"?"Marcar pronto":"Concluir"}</button>
       </article>`).join("")||'<p class="food-empty">Sem pedidos nesta etapa.</p>'}
     </div>`).join("")}
   </div>`;
  return;
 }

 if(view==="relatorios"){
  let orders=await list("orders");
  let valid=orders.filter(o=>o.status!=="Cancelado");
  let total=valid.reduce((a,o)=>a+Number(o.total||0),0);
  let byProduct={};

  valid.forEach(o=>(o.items||[]).forEach(i=>{
   byProduct[i.name]=(byProduct[i.name]||0)+Number(i.qty||0);
  }));

  root.innerHTML=`
   <div class="food-grid">
    <div class="food-card"><small>Vendas acumuladas</small><strong>${money(total)}</strong></div>
    <div class="food-card"><small>Pedidos válidos</small><strong>${valid.length}</strong></div>
    <div class="food-card"><small>Ticket médio</small><strong>${money(valid.length?total/valid.length:0)}</strong></div>
    <div class="food-card"><small>Cancelamentos</small><strong>${orders.length-valid.length}</strong></div>
   </div>
   <div class="food-panel" style="margin-top:16px">
    <h2>Produtos vendidos</h2>
    ${Object.entries(byProduct).sort((a,b)=>b[1]-a[1]).map(([n,q])=>`
     <div class="food-order-line"><span>${esc(n)}</span><b>${q} un.</b></div>
    `).join("")||'<p class="food-empty">Ainda não há vendas.</p>'}
    <button class="food-btn secondary" id="export-report">Exportar CSV</button>
   </div>`;
  return;
 }

 const d=defs[view];
 if(!d)return;

 let rows=await list(d.col);
 cache[d.col]=rows;

 root.innerHTML=`
  <div class="food-section-title"><h2>${d.title}</h2><button class="food-btn" id="new-record">Adicionar registro</button></div>
  <div id="record-form-host"></div>
  <div class="food-panel food-table-wrap">
   <table class="food-table">
    <thead><tr>${d.fields.map(f=>`<th>${esc(f[1])}</th>`).join("")}<th>Ações</th></tr></thead>
    <tbody>
     ${rows.map(r=>`
      <tr>
       ${d.fields.map(f=>`<td>${esc(r[f[0]]??"—")}</td>`).join("")}
       <td><div class="food-actions"><button data-edit="${r.id}">Editar</button><button data-delete="${r.id}">Excluir</button></div></td>
      </tr>`).join("")||`<tr><td colspan="${d.fields.length+1}" class="food-empty">Nenhum registro cadastrado.</td></tr>`}
    </tbody>
   </table>
  </div>`;
}

function cartHTML(){
 return cart.map((i,n)=>`
  <div class="food-order-line">
   <span>${i.qty}x ${esc(i.name)}</span>
   <span>${money(i.qty*i.price)} <button type="button" data-cart-remove="${n}">×</button></span>
  </div>`).join("")+
  `<div class="food-order-line"><b>Total</b><b>${money(cart.reduce((a,i)=>a+i.qty*i.price,0))}</b></div>`;
}

function showForm(edit){
 let d=defs[view];
 let host=$("record-form-host");
 let old=edit?cache[d.col].find(x=>x.id===edit):{};

 host.innerHTML=`
  <div class="food-panel">
   <form id="data-form" data-id="${edit||""}">
    <div class="food-form">
     ${d.fields.map(f=>{
      let h=fieldHTML(f);
      if(old?.[f[0]]!==undefined){
       h=h.replace(/(<input[^>]*|<select[^>]*)(>)/,`$1 value="${esc(old[f[0]])}"$2`)
        .replace(`<option>${esc(old[f[0]])}</option>`,`<option selected>${esc(old[f[0]])}</option>`);
      }
      return h;
     }).join("")}
    </div>
    <button class="food-btn">Salvar</button>
    <button class="food-btn secondary" type="button" id="cancel-form">Cancelar</button>
   </form>
  </div>`;
}

document.addEventListener("click",async e=>{
 const b=e.target.closest("button");
 if(!b)return;

 if(b.dataset.view){
  view=b.dataset.view;
  cart=[];
  document.querySelectorAll("#food-nav button").forEach(x=>x.classList.toggle("active",x===b));
  await render();
 }

 if(b.dataset.go){
  view=b.dataset.go;
  document.querySelector(`[data-view="${view}"]`)?.click();
 }

 if(b.dataset.add){
  let p=cache.products.find(x=>x.id===b.dataset.add);
  let found=cart.find(x=>x.id===p.id);
  if(found)found.qty++;
  else cart.push({id:p.id,name:p.name,price:Number(p.price),qty:1});
  await render();
 }

 if(b.dataset.cartRemove!==undefined){
  cart.splice(Number(b.dataset.cartRemove),1);
  await render();
 }

 if(b.id==="new-record")showForm();
 if(b.dataset.edit)showForm(b.dataset.edit);
 if(b.id==="cancel-form")$("record-form-host").innerHTML="";

 if(b.dataset.delete){
  if(confirm("Excluir este registro?")){
   await deleteDoc(doc(col(defs[view].col),b.dataset.delete));
   await render();
  }
 }

 if(b.id==="add-table"){
  let number=prompt("Número ou identificação da mesa:");
  if(number){
   await save("tables",{number,status:"Livre"});
   await render();
  }
 }

 if(b.dataset.tableStatus){
  let t=(await list("tables")).find(x=>x.id===b.dataset.tableStatus);
  let status=prompt("Novo status (Livre, Ocupada, Reservada):",t.status||"Livre");
  if(status){
   await updateDoc(doc(col("tables"),t.id),{status});
   await render();
  }
 }

 if(b.dataset.orderNext){
  let o=(await list("orders")).find(x=>x.id===b.dataset.orderNext);
  let next=o.status==="Recebido"?"Em preparo":o.status==="Em preparo"?"Pronto":"Entregue";
  await updateDoc(doc(col("orders"),o.id),{status:next,updatedAt:serverTimestamp()});
  await render();
 }

 if(b.id==="refresh-view")await render();

 if(b.id==="export-report"){
  let orders=await list("orders");
  let csv=["Pedido,Cliente,Status,Total",...orders.map(o=>
   [o.number,o.customer,o.status,o.total].map(x=>`"${String(x??"").replaceAll('"','""')}"`).join(",")
  )].join("\n");
  let a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));
  a.download="relatorio-food.csv";
  a.click();
  URL.revokeObjectURL(a.href);
 }
});

document.addEventListener("submit",async e=>{
 if(e.target.id==="data-form"){
  e.preventDefault();
  let d=defs[view];
  let fd=new FormData(e.target);
  let data=Object.fromEntries(fd.entries());

  d.fields.forEach(f=>{
   if(f[2]==="number")data[f[0]]=Number(data[f[0]]||0);
  });

  try{
   await save(d.col,data,e.target.dataset.id||null);
   await render();
   alertMsg("Registro salvo com sucesso.");
  }catch(err){
   alertMsg("Não foi possível salvar: "+err.message);
  }
 }

 if(e.target.id==="order-form"){
  e.preventDefault();

  if(!cart.length)return alertMsg("Adicione ao menos um produto.");

  let fd=new FormData(e.target);
  let discount=Number(fd.get("discount")||0);
  let subtotal=cart.reduce((a,i)=>a+i.qty*i.price,0);
  let total=Math.max(0,subtotal-discount);
  let items=cart.map(x=>({...x}));

  try{
   const order={
    number:"F"+Date.now().toString().slice(-7),
    customer:fd.get("customer"),
    type:fd.get("type"),
    table:fd.get("table"),
    notes:fd.get("notes"),
    items,subtotal,discount,total,
    status:"Recebido",
    date:new Date().toISOString().slice(0,10)
   };

   await save("orders",order);
   await save("payments",{
    orderId:order.number,amount:total,
    method:"Pendente",status:"Pendente"
   });

   cart=[];
   alertMsg("Pedido enviado para a cozinha.");
   view="cozinha";
   document.querySelector('[data-view="cozinha"]').click();
  }catch(err){
   alertMsg("Erro ao criar pedido: "+err.message);
  }
 }
});

$("food-logout").addEventListener("click",()=>signOut(auth));

onAuthStateChanged(auth,async user=>{
 if(!user){
  $("food-loading").hidden=true;
  $("food-denied").hidden=false;
  return;
 }

 try{
  const snap=await getDoc(doc(db,"usuarios",user.uid));
  profile=snap.exists()?snap.data():{};

  const food=profile.food||{};

  if(food.ativo!==true||!FOOD_PLANOS[food.plano]){
   $("food-loading").hidden=true;
   $("food-denied").hidden=false;
   return;
  }

  $("food-loading").hidden=true;
  $("food-app").hidden=false;

  const planoFood=FOOD_PLANOS[food.plano];

  $("food-plan-label").textContent=
   `${planoFood.nome} · ${money(planoFood.preco)}/mês · Ativo`;

  $("food-restaurant-name").textContent=
   food.nomeRestaurante||profile.nome||"Meu restaurante";

  aplicarPermissoesFood();

  await render();

  if(window.lucide)lucide.createIcons();

 }catch(e){
  console.error(e);
  $("food-loading").textContent=
   "Não foi possível validar o acesso. Verifique as regras do Firebase.";
 }
});
