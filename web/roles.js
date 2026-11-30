const menus = {
  faccao: [['inicio','Início','home'],['lotes','Lotes','layers'],['entregas','Entregas','box'],['ganhos','Ganhos','wallet'],['perfil','Perfil','user']],
  atacadista: [['painel','Painel','grid'],['pedidos','Pedidos','list'],['producao','Produção','factory'],['gestao','Gestão','settings'],['perfil','Perfil','user']],
  representante: [['painel','Painel','grid'],['clientes','Clientes','users'],['pedidos','Pedidos','list'],['vendas','Vendas','chart'],['perfil','Perfil','user']],
  lojista: [['catalogo','Catálogo','shirt'],['carrinho','Carrinho','cart'],['pedidos','Pedidos','list'],['pagamentos','Pagamentos','card'],['perfil','Perfil','user']]
};
const roleNames = {faccao:'Facção',atacadista:'Atacadista',representante:'Representante',lojista:'Lojista'};
const navArt={
  faccao:['0eb01','ac27d','43a49','205e5','38f55'],
  atacadista:['d11be','67110','b28c2','1074d','38f55'],
  representante:['4a51f','56c1c','a40f0','7f47c','38f55'],
  lojista:['d158a','5122b','a40f0','5e4ee','38f55']
};
const paths = {
  home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
  layers:'m3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  box:'m3 7 9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7 5l10 5',
  wallet:'M20 8V5H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h15V8H5 M21 12h-5v4h5z',
  user:'M12 3a4 4 0 1 0 .01 0 M4 21v-2a8 8 0 0 1 16 0v2',
  users:'M9 4a3.5 3.5 0 1 0 .01 0 M2 20a7 7 0 0 1 14 0 M16 5a3 3 0 0 1 0 6 M17 14a6 6 0 0 1 5 6',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  list:'M8 5H5v16h14V5h-3 M9 3h6v4H9z M8 11h8 M8 15h6',
  factory:'M3 21V3h4v12l6-5v5l7-5v11z M7 18h1 M12 18h1 M17 18h1',
  settings:'M12 3l2 2 3-.1 1 3 2.5 1.6-1 2.5 1 2.5-2.5 1.6-1 3-3-.1-2 2-2-2-3 .1-1-3-2.5-1.6 1-2.5-1-2.5L6 8l1-3 3 .1z M12 9a3 3 0 1 0 .01 0',
  chart:'M3 20h18 M6 16v-3 M11 16V9 M16 16v-5 M3 10l6-5 5 2 6-5',
  shirt:'M8 3l-6 4 3 5 3-1v10h8V11l3 1 3-5-6-4c0 4-8 4-8 0z',
  cart:'M2 3h3l3 13h11l3-10H6 M9 20h.1 M18 20h.1',
  card:'M2 5h20v14H2z M2 10h20 M6 15h4'
};
const icon = key => `<svg class="fc-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = value => Number(value || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const count = value => Number(value || 0).toLocaleString('pt-BR');
const date = value => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : 'A definir';
};
const now = new Date();
const localDate = (offset=0) => {
  const d = new Date();
  d.setDate(d.getDate()+offset);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
};
const statuses = {
  RECEBIDO:'Aguardando aprovação',EM_SEPARACAO:'Aprovado',ALERTA_ESTOQUE_BAIXO:'Estoque baixo',
  FATURADO:'Faturado',ENTREGUE:'Entregue',RECUSADO:'Recusado',ALOCADA:'Aguardando início',
  EM_PRODUCAO:'Em produção',CONCLUIDA:'Concluído',PENDENTE:'Pendente',PAGO:'Pago',PAGA:'Paga',
  EM_ANALISE:'Em análise',CONFIRMADO:'Confirmado'
};
const status = s => statuses[s] || s || 'A definir';
const code = (prefix,id)=>`${prefix}-${String(id).padStart(prefix==='LT'?3:4,'0')}`;
const same = (a,b)=>String(a)===String(b);
const find = (rows,id)=>rows.find(row=>same(row.id,id));
const sum = (rows,f)=>rows.reduce((n,row)=>n+Number(f(row)||0),0);
const pending = order=>['RECEBIDO','ALERTA_ESTOQUE_BAIXO'].includes(order.status);
const approved = order=>['EM_SEPARACAO','FATURADO','ENTREGUE'].includes(order.status);
const activeLot = lot=>!lot.entregue && lot.status!=='CONCLUIDA';
const empty = message=>`<p class="fc-empty">${esc(message)}</p>`;
const small = value=>`<small>${esc(value)}</small>`;
const badge = value=>`<span class="fc-tag">${esc(value)}</span>`;
const card = content=>`<section class="fc-card">${content}</section>`;
const heading = t=>`<h2>${esc(t)}</h2>`;
const stack = html=>`<div class="fc-stack">${html}</div>`;
const line = (a,b)=>`<div class="fc-line"><span>${esc(a)}</span><strong>${esc(b)}</strong></div>`;
const metrics = entries=>`<div class="fc-metrics">${entries.map(([label,value])=>`<div class="fc-metric"><strong class="fc-value">${esc(value)}</strong>${small(label)}</div>`).join('')}</div>`;
const options = (rows,label,selected)=>rows.map(row=>`<option value="${esc(row.id)}" ${same(row.id,selected)?'selected':''}>${esc(label(row))}</option>`).join('');
const field = (label,control)=>`<label class="fc-field">${esc(label)}${control}</label>`;
const input = (name,type,value='',attrs='')=>`<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}>`;
const quantity = (name,value=0,min=0)=>input(name,'number',value,`required min="${min}" max="1000000" step="1" inputmode="numeric"`);
const select = (name,opts)=>`<select name="${name}" required>${opts}</select>`;
const submit = title=>`<button type="submit" class="fc-btn">${esc(title)}</button>`;
const form = (name,html)=>`<form class="fc-form" data-form="${name}">${html}</form>`;
const list = (items,render,none)=>items.length ? stack(items.map(render).join('')) : empty(none);
const progress = (done,total)=>`<progress value="${Math.max(0,Number(done)||0)}" max="${Math.max(1,Number(total)||1)}" aria-label="Quantidade produzida"></progress>`;

export async function mountRoles(root,{user,role,api,exit,changeRole}) {
  const shell=document.createElement('div');
  shell.className='fc-work';
  shell.dataset.role=role;
  root.replaceChildren(shell);
  const tabs=menus[role];
  const token=`fio-certo:cart:${user?.id ?? user?.email ?? user?.login ?? ''}:${role}`;
  let cart=[];
  try {const saved=JSON.parse(sessionStorage.getItem(token)||'[]'); if(Array.isArray(saved)) cart=saved;} catch {}
  let db,view=tabs[0][0],selectedOrder,selectedLot,editorProduct,gradeProduct,gradeEdit=false;
  let clientId,category='Todos',search='',lotFilter='Todos',management='Produtos',clientTab='Clientes';
  let loading=false,notice='',busy=false;
  let novoConvite=null;
  let actions=[],forms={};
  function saveCart(){try {sessionStorage.setItem(token,JSON.stringify(cart));}catch {}}
  function action(fn){actions.push(fn);return actions.length-1;}
  function button(title,fn,style='',disabled=false){
    return `<button type="button" class="fc-btn ${style}" data-do="${action(fn)}" ${disabled?'disabled':''}>${esc(title)}</button>`;
  }
  function row(title,details,fn){
    return `<button class="fc-rowlink" type="button" data-do="${action(fn)}"><strong class="fc-line">${esc(title)}</strong>${details.map(small).join('')}</button>`;
  }
  function chips(labels,selected,onSelect){
    return `<div class="fc-tabs">${labels.map(label=>`<button type="button" class="fc-chip" aria-pressed="${label===selected}" data-do="${action(()=>onSelect(label))}">${esc(label)}</button>`).join('')}</div>`;
  }
  function go(next){
    novoConvite=null;
    view=next; gradeProduct=null; editorProduct=null; notice=''; render(); window.scrollTo(0,0);
  }
  function showOrder(id,next='pedidos'){selectedOrder=id; go(next);}
  function showLot(id,next='lote'){selectedLot=id; go(next);}
  function currentOrder(){return find(db.pedidos,selectedOrder)||db.pedidos[0];}
  function currentLot(){return find(db.lotes,selectedLot)||db.lotes[0];}
  function chooseOrder(order){return `${code('PED',order.id)} • ${order.cliente||order.atacadista}`;}
  function orderSelect(next='pedidos',orders=db.pedidos){
    if(!orders.length) return '';
    return field('Pedido',`<select data-order="${next}">${options(orders,chooseOrder,currentOrder()?.id)}</select>`);
  }
  function onForm(name,handler,html){
    forms[name]=handler;return form(name,html);
  }
  async function fetchData(){
    const data=await api('/workspace');
    db={perfil:{},produtos:[],pedidos:[],lotes:[],clientes:[],faccoes:[],servicos:[],comissoes:[],...data};
  }
  async function mutate(path,body,message,next,method='POST'){
    await api(path,{method,body});
    if(next) view=next;
    try {await fetchData();notice=message;} catch {
      notice=message+' Atualize a página para recarregar os dados.';
    }
    render();
  }
  function setStatus(message){
    notice=message;
    const live=shell.querySelector('.fc-status');
    if(live){live.textContent=message;live.scrollIntoView({block:'nearest'});}
  }
  async function run(fn){
    if(busy || !fn) return;
    busy=true;
    const controls=[...shell.querySelectorAll('button:enabled,input[type="file"]:enabled')];
    controls.forEach(el=>el.disabled=true);
    try {await fn();} catch(e){setStatus(e.message || 'Não foi possível concluir a operação.');}
    finally{busy=false;controls.forEach(el=>el.disabled=false);}
  }
  shell.addEventListener('click',event=>{
    const target=event.target.closest('[data-do]');
    if(target) run(actions[Number(target.dataset.do)]);
  });
  shell.addEventListener('submit',event=>{
    event.preventDefault();
    const el=event.target;
    const data=Object.fromEntries(new FormData(el));
    run(()=>forms[el.dataset.form]?.(data));
  });
  shell.addEventListener('change',event=>{
    const target=event.target;
    if(target.dataset.order) {showOrder(target.value,target.dataset.order);}
  });
  shell.addEventListener('input',event=>{
    if(event.target.name==='catalog-search'){
      search=event.target.value;
      const results=shell.querySelector('.fc-results');
      if(results) results.innerHTML=productsGrid();
    }
  });
  async function reload(){
    loading=true;
    try {await fetchData(); notice='';}
    catch(e){notice=e.message || 'Falha ao carregar seus dados.';}
    finally{loading=false;render();}
  }
  function display(title,sub,body,solid=false){return {title,sub,body,solid};}
  function render(){
    if(!shell.isConnected) return;
    actions=[]; forms={};
    const content=!db ? display(roleNames[role],'Fio Certo',loading?'<p>Carregando…</p>':button('Tentar novamente',reload)) : getScreen();
    const section=({lote:'lotes',ficha:'lotes',atualizar:'entregas',produto:'catalogo',compor:'pedidos',confirmacao:'pedidos',comissao:'gestao'})[view]||view;
    const trail=content.solid?'FIO CERTO':'Perfis › '+roleNames[role]+' › '+(tabs.find(tab=>tab[0]===section)?.[1]||content.title);
    shell.innerHTML=`<header class="fc-top ${content.solid?'fc-solid':''}"><div class="fc-top-inner"><div class="fc-brand"><span>${esc(trail)}</span></div><h1>${esc(content.title)}</h1><p>${esc(content.sub)}</p></div></header>
      <div class="fc-body"><div class="fc-status" role="status">${esc(notice)}</div>${content.body}</div>
      ${db?`<nav class="fc-nav" aria-label="Menu de ${roleNames[role]}"><div class="fc-nav-inner">${tabs.map(([key,label],idx)=>`<button type="button" data-do="${action(()=>go(key))}" ${key===section?'aria-current="page"':''}><i><span class="fc-nav-glyph" style="--glyph:url('./assets/prototipo/arte/${navArt[role][idx]}.svg')"></span></i>${esc(label)}</button>`).join('')}</div></nav>`:''}`;
  }
  function getScreen(){
    if(view==='convites'){
      const parceiros=db.parceiros||[];
      const campos=field('Parceiro',select('parceiro',parceiros.map((p,i)=>'<option value="'+i+'">'+esc(p.nome+' • '+roleNames[p.papel])+'</option>').join('')))+
        field('E-mail do novo participante',input('email','email','','required maxlength="254" autocomplete="off"'))+submit('Gerar convite');
      const convite=onForm('invite',async v=>{
        const parceiro=parceiros[Number(v.parceiro)];
        const res=await api('/convites',{method:'POST',body:{papel:parceiro.papel,ator:parceiro.id,email:v.email}});
        novoConvite={codigo:res.codigo,email:v.email};render();
      },campos);
      return display('Minha rede de parceiros',db.perfil.nome,
        card(heading('Convidar para a empresa')+small('O participante pode criar uma conta com o e-mail indicado e acessar o cadastro selecionado.')+
          (parceiros.length?convite:empty('Nenhum parceiro cadastrado.')))+
        (novoConvite?card(heading('Convite para '+novoConvite.email)+small('Compartilhe este código com o destinatário. Ele vale por 48 horas e permite um cadastro.')+
          '<code class="fc-code">'+esc(novoConvite.codigo)+'</code>'+button('Copiar código',async()=>{await navigator.clipboard.writeText(novoConvite.codigo);setStatus('Código copiado.');},'secondary')):'')+
        button('Voltar ao perfil',()=>go('perfil'),'secondary'),true);
    }
    if(view==='confirmacao'){
      const order=find(db.pedidos,selectedOrder);
      if(!order)return display('Pedido enviado',code('PED',selectedOrder),button('Consultar pedidos',reload));
      return display('Pedido enviado',code('PED',order.id)+' • '+order.cliente,
        card(heading('Resumo do pedido')+orderItems(order)+line('Total',money(order.total))+line('Prazo solicitado',date(order.prazo))+badge(status(order.status)))+
        button(role==='lojista'?'Rastrear pedido':'Ver vendas e comissões',()=>go(role==='lojista'?'pedidos':'vendas')));
    }
    if(view==='perfil') return profile();
    if(role==='faccao') return workshop();
    if(role==='atacadista') return wholesaler();
    if(role==='representante') return representative();
    return retailer();
  }
  function profile(){
    const p=db.perfil||{};
    const name=p.nome||user?.nome||'Minha conta';
    const data=Object.entries({Cidade:p.cidade,Estado:p.estado,'Percentual de comissão':p.percentual==null?'':count(p.percentual)+'%'}).filter(([,v])=>v);
    const account=onForm('profile',values=>mutate('/perfil',values,'Perfil atualizado.','perfil','PATCH'),
      field(role==='atacadista'||role==='lojista'?'Nome da empresa':'Nome',input('nome','text',name,'required maxlength="150"'))+
      (role==='atacadista'?field('Chave Pix',input('chavePix','text',p.chavePix||'','maxlength="150"')):'')+submit('Salvar alterações'));
    const links={faccao:['Meus serviços e ganhos','ganhos'],atacadista:['Produtos, estoque e recebimentos','gestao'],lojista:['Meus pagamentos','pagamentos'],representante:['Minha carteira','clientes']};
    const [label,next]=links[role];
    return display('Meu perfil',name+' • '+roleNames[role],heading('Minha conta')+card(`<details><summary>${role==='atacadista'||role==='lojista'?'Dados da empresa':'Dados pessoais'}</summary>${account}</details>`+data.map(([k,v])=>line(k,v)).join(''))+
      (role==='atacadista'?row('Minha rede de parceiros',['Convites de acesso à empresa'],()=>go('convites')):'')+
      row(label,[],()=>go(next))+(user.roles.length>1?button('Escolher perfil',changeRole,'secondary'):'')+button('Sair da conta',exit,'text'),true);
  }
  function upload(name,title,path,kind){
    const accepted=kind==='foto'?'image/jpeg,image/png':'application/pdf,image/jpeg,image/png';
    return onForm(name,async values=>{
      const file=values.arquivo;
      if(!file?.size || !accepted.split(',').includes(file.type)) throw Error('Selecione um arquivo em um dos formatos indicados.');
      if(file.size>1024*1024) throw Error('Escolha um arquivo de até 1 MB.');
      const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Erro ao ler o arquivo.'));reader.readAsDataURL(file);});
      await mutate(path,{tipo:file.type,base64},'Arquivo enviado.');
    },field(title,`<input type="file" name="arquivo" accept="${accepted}" required>`)+small(kind==='foto'?'JPG ou PNG, até 1 MB.':'PDF, JPG ou PNG, até 1 MB.')+submit('Enviar arquivo'));
  }
  function download(title,path){
    return button(title,async()=>{
      const file=await api(path);
      const types={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png'};
      if(!types[file.tipo]) throw Error('Formato de arquivo indisponível.');
      const bytes=Uint8Array.from(atob(file.base64),ch=>ch.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:file.tipo}));
      const link=document.createElement('a');
      link.href=url;link.download=`fio-certo-${path.split('/').slice(-2).join('-')}.${types[file.tipo]}`;
      link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    },'secondary');
  }
  function lotList(lots,selectLot){
    return list(lots,l=>row(code('LT',l.id)+' • '+l.produto,[count(l.produzida)+' de '+count(l.quantidade)+' peças • '+status(l.status),'Prazo: '+date(l.prazo)],()=>selectLot(l)),'Nenhum lote encontrado.');
  }
  function workshop(){
    const lots=db.lotes,lot=currentLot(),active=lots.filter(activeLot);
    if(view==='inicio'||view==='lotes'){
      const filtered=lotFilter==='Todos'?lots:lots.filter(l=>l.status==='EM_PRODUCAO');
      const due=active.filter(l=>l.prazo).sort((a,b)=>a.prazo.localeCompare(b.prazo))[0];
      const week=active.filter(l=>l.prazo>=localDate() && l.prazo<=localDate(6));
      return display(view==='inicio'?'Olá, '+(db.perfil.nome||'Facção').split(' ')[0]:'Meus lotes','Facção • '+(db.perfil.nome||''), 
        (view==='inicio'?metrics([['Lotes ativos',active.length],['Entregas nos próximos 7 dias',week.length]]):'')+
        heading('Lotes em andamento')+chips(['Todos','Em produção'],lotFilter,v=>{lotFilter=v;render();})+
        lotList(filtered,l=>showLot(l.id))+(due && view==='inicio'?card(heading('Atenção ao prazo')+small(code('LT',due.id)+' deve ser entregue em '+date(due.prazo))):''));
    }
    if(view==='lote'||view==='atualizar'||view==='ficha'){
      if(!lot)return display('Meus lotes','Facção',empty('Nenhum lote disponível.'));
      const ref=code('LT',lot.id);
      if(view==='ficha')return display('Ficha técnica',ref+' • '+lot.produto,
        card(heading('Serviço de produção')+line('Serviço',lot.servico)+line('Peças alocadas',count(lot.quantidade))+line('Prazo',date(lot.prazo))+line('Valor por peça',money(lot.valor)))+
        card(heading('Grade do item do pedido')+line('P',count(lot.p))+line('M',count(lot.m))+line('G',count(lot.g)))+
        card(heading('Instruções do atacadista')+'<p>'+esc(lot.instrucoes||'Sem instruções adicionais.')+'</p>')+button('Voltar ao lote',()=>go('lote'),'secondary'));
      if(view==='atualizar'){
        const steps=[...new Set([lot.etapa,'Costura','Acabamento','Conferência'].filter(Boolean))];
        const update=onForm('production',v=>mutate('/lotes/'+lot.id,{quantidade:Number(v.quantidade),etapa:v.etapa,previsao:v.previsao||null,observacoes:v.observacoes},'Produção atualizada.','lote','PATCH'),
          field('Etapa atual',select('etapa',steps.map(s=>`<option>${esc(s)}</option>`).join('')))+
          field('Quantidade concluída (acumulada)',input('quantidade','number',lot.produzida,`min="${Number(lot.produzida)||0}" max="${Number(lot.quantidade)}" required`))+
          field('Previsão de entrega',input('previsao','date',lot.previsao||lot.prazo||''))+
          field('Observações / problema encontrado',`<textarea name="observacoes" maxlength="1000">${esc(lot.observacoes)}</textarea>`)+submit('Atualizar produção'));
        return display('Atualização da produção',ref+' • Alterações afetam somente este lote.',card(update)+card(upload('photo','Foto da produção','/lotes/'+lot.id+'/foto','foto'))+button('Voltar ao lote',()=>go('lote'),'secondary'));
      }
      const body=badge(status(lot.status))+card(heading(lot.produto+' • '+count(lot.quantidade)+' peças')+line('Entrega combinada',date(lot.prazo))+line('Serviço por peça',money(lot.valor))+progress(lot.produzida,lot.quantidade)+small(count(lot.produzida)+' de '+count(lot.quantidade)+' peças concluídas'))+
        card(heading('Instruções da produção')+`<p>${esc(lot.instrucoes||'Sem instruções adicionais.')}</p>`+small(lot.servico||'Serviço de costura')+(lot.observacoes?small('Observação: '+lot.observacoes):'')+(lot.foto?download('Baixar foto da produção','/lotes/'+lot.id+'/foto'):''))+
        button('Abrir ficha técnica',()=>go('ficha'),'secondary')+(!lot.entregue?button('Atualizar produção',()=>go('atualizar')):'')+button('Voltar aos lotes',()=>go('lotes'),'text');
      return display('Lote '+ref,'Pedido vinculado: '+code('PED',lot.pedidoId),body);
    }
    const ready=lots.filter(l=>!l.entregue && l.status==='CONCLUIDA');
    const delivered=lots.filter(l=>l.entregue);
    return display('Entregas e ganhos','Serviços de produção',metrics([['Produzido a receber',money(sum(lots.filter(l=>!l.pago),l=>l.produzida*l.valor))],['Recebido',money(sum(lots.filter(l=>l.pago),l=>l.produzida*l.valor))]])+
      heading('Registrar entrega')+list(ready,l=>card(heading(code('LT',l.id)+' • '+l.produto)+small(count(l.produzida)+' peças • '+date(l.previsao||l.prazo))+button('Confirmar entrega ao atacadista',()=>mutate('/lotes/'+l.id+'/entregar',{},'Entrega registrada.'))),'Os lotes concluídos aparecem aqui para confirmação.')+
      heading('Histórico de entregas')+list(delivered,l=>row(code('LT',l.id)+' • '+money(l.produzida*l.valor),[l.pago?'Pagamento recebido':'Aguardando pagamento'],()=>showLot(l.id)),'Nenhuma entrega registrada.'));
  }
  function wholesaler(){
    const orders=db.pedidos,needs=orders.filter(pending),lots=db.lotes;
    if(view==='painel'){
      const monthOrders=orders.filter(o=>String(o.data).startsWith(localDate().slice(0,7)) && approved(o));
      return display('Visão do negócio',(db.perfil.nome||'Atacadista')+' • '+now.toLocaleString('pt-BR',{month:'long'}),card(small('Vendas do mês')+`<strong class="fc-value">${money(sum(monthOrders,o=>o.total))}</strong>`+small(monthOrders.length+' pedidos aprovados'))+
        metrics([['Pedidos para aprovar',needs.length],['Lotes em produção',lots.filter(activeLot).length]])+
        heading('Pendências prioritárias')+list(needs,o=>row(chooseOrder(o),[money(o.total)+' • '+status(o.status)],()=>showOrder(o.id)),'Nenhum pedido aguardando aprovação.')+
        (lots.some(activeLot)?row('Acompanhar produção',[lots.filter(activeLot).length+' lotes ativos'],()=>go('producao')):''),
        true);
    }
    if(view==='pedidos'){
      const o=currentOrder();
      if(!o) return display('Aprovar pedido','Pedidos recebidos',empty('Nenhum pedido recebido.'),true);
      let body=orderSelect()+card(badge(status(o.status))+heading(chooseOrder(o))+line('Total do pedido',money(o.total))+small([o.cidade,o.estado].filter(Boolean).join(' / '))+small(o.representante?'Representante: '+o.representante:'Pedido direto do lojista')+orderItems(o)+line('Previsão de entrega',date(o.prazo)));
      if(pending(o)){
        body+=button('Aprovar pedido',()=>mutate('/pedidos/'+o.id+'/aprovar',{},'Pedido aprovado.'))+
          card('<details><summary>Solicitar ajuste / recusar</summary>'+onForm('refuse',v=>mutate('/pedidos/'+o.id+'/recusar',{motivo:v.motivo},'Motivo registrado.'),
            field('Motivo',input('motivo','text','','required maxlength="250"'))+submit('Recusar pedido'))+'</details>');
      }else if(o.status==='EM_SEPARACAO'){
        body+=button('Distribuir produção',()=>showOrder(o.id,'producao'))+button('Faturar pedido',()=>mutate('/pedidos/'+o.id+'/faturar',{},'Pedido faturado.'),'secondary');
      }else if(o.motivo){body+=card(small('Motivo: '+o.motivo));}
      return display(pending(o)?'Aprovar pedido':'Detalhes do pedido',code('PED',o.id)+' • Recebido em '+date(o.data),body,true);
    }
    if(view==='producao'){
      const eligible=orders.filter(o=>o.status==='EM_SEPARACAO');
      const o=find(eligible,selectedOrder)||eligible[0];
      let body='';
      if(o){
        const items=(o.itens||[]).filter(item=>Number(item.produzir)>0);
        body+=field('Pedido',`<select data-order="producao">${options(eligible,chooseOrder,o.id)}</select>`);
        if(db.faccoes.length && db.servicos.length && items.length){
          body+=card(onForm('allocate',v=>mutate('/pedidos/'+o.id+'/lotes',{...v,itemId:Number(v.itemId),faccaoId:Number(v.faccaoId),servicoId:Number(v.servicoId),quantidade:Number(v.quantidade)},'Lote criado.'),
            field('Item do pedido',select('itemId',options(items,i=>i.nome+' • '+count(i.produzir)+' a distribuir')))+
            field('Facção responsável',select('faccaoId',options(db.faccoes,f=>f.nome)))+
            field('Tipo de serviço',select('servicoId',options(db.servicos,s=>s.nome+' • '+money(s.valor))))+
            field('Quantidade do novo lote',quantity('quantidade',Math.max(1,items[0].produzir??items[0].quantidade),1))+
            field('Prazo de retorno',input('prazo','date',o.prazo||localDate(7),'required'))+
            field('Instruções', '<textarea name="instrucoes" maxlength="1000"></textarea>')+
            submit('Criar lote e enviar instruções')));
        } else body+=empty(items.length?'Cadastre uma facção e um tipo de serviço para distribuir a produção.':'Todas as peças deste pedido estão reservadas ou distribuídas.');
      } else body+=empty('Aprove um pedido para distribuir a produção.');
      body+=heading('Acompanhamento dos lotes')+list(lots,l=>card(heading(code('LT',l.id)+' • '+l.faccao)+small(l.produto+' • '+count(l.produzida)+' / '+count(l.quantidade)+' peças')+line('Prazo',date(l.prazo))+badge(status(l.status))+(l.entregue&&!l.pago?button('Registrar pagamento do serviço',()=>mutate('/lotes/'+l.id+'/pagar',{},'Pagamento registrado.')):'')+(l.foto?download('Baixar foto','/lotes/'+l.id+'/foto'):'')),'Nenhum lote distribuído.');
      return display('Distribuir produção','Produção • '+(db.perfil.nome||'Atacadista'),body,true);
    }
    return managementScreen();
  }
  function orderItems(o){
    return (o.itens||[]).map(i=>`<div>${line(i.nome,money(i.subtotal))}${small(count(i.quantidade)+' peças × '+money(i.preco))}</div>`).join('');
  }
  function managementScreen(){
    let body=chips(['Produtos','Estoque','Financeiro'],management,v=>{management=v;editorProduct=null;render();});
    if(management==='Financeiro'){
      body+=metrics([['Recebimentos pendentes',money(sum(db.pedidos.filter(o=>approved(o)&&o.pagamento!=='CONFIRMADO'),o=>o.total))],['Serviços a pagar',money(sum(db.lotes.filter(l=>!l.pago),l=>l.valor*l.produzida))]])+
        list(db.pedidos.filter(approved),o=>card(heading(chooseOrder(o))+line('Valor',money(o.total))+badge(status(o.pagamento||'PENDENTE'))+
          (o.comprovante?download('Conferir comprovante','/pedidos/'+o.id+'/comprovante'):'')+
          (o.pagamento==='EM_ANALISE'&&o.comprovante?button('Registrar pagamento',()=>mutate('/pedidos/'+o.id+'/pagamento',{},'Pagamento registrado.')):'')),'Nenhum pedido aprovado.')+
        heading('Comissões dos representantes')+list(db.comissoes,c=>card(heading(code('PED',c.pedidoId))+line('Comissão',money(c.valor))+line('Vencimento',date(c.vencimento))+badge(status(c.status))+
          (c.status==='PENDENTE'?button('Registrar comissão paga',()=>mutate('/pedidos/'+c.pedidoId+'/comissao-paga',{},'Pagamento da comissão registrado.'),'secondary'):'')),'As comissões aparecem após o faturamento.');
    }else{
      if(editorProduct!=null){
        const p=find(db.produtos,editorProduct)||{};
        body+=card(heading(p.id?'Editar produto':'Cadastrar produto')+onForm('product',async v=>{
          await mutate(p.id?'/produtos/'+p.id:'/produtos',{...v,preco:Number(v.preco),estoque:Number(v.estoque),minimo:Number(v.minimo)},'Produto salvo.',null,p.id?'PATCH':'POST');
          editorProduct=null; render();
        },field('Nome do produto',input('nome','text',p.nome,'required maxlength="150"'))+field('Referência (SKU)',input('sku','text',p.sku,'required maxlength="60"'))+
          field('Preço por peça',input('preco','number',p.preco??'','min="0.01" step="0.01" required'))+
          `<div class="fc-columns">${field('Estoque',quantity('estoque',p.estoque||0))}${field('Mínimo',quantity('minimo',p.minimo||0))}</div>`+
          submit('Salvar produto'))+button('Fechar edição',()=>{editorProduct=null;render();},'text'));
      }else body+=button('+ Cadastrar produto',()=>{editorProduct='novo';render();});
      body+=list(db.produtos,p=>row(p.nome+' • '+p.sku,[money(p.preco)+' • Estoque: '+count(p.estoque)+' peças',management==='Estoque'?'Estoque mínimo: '+count(p.minimo):'Editar produto'],()=>{editorProduct=p.id;render();window.scrollTo(0,0);}),'Nenhum produto cadastrado.');
    }
    return display('Catálogo e financeiro','Gestão de produtos, estoque e recebimentos',body,true);
  }
  function cartLines(){
    return cart.map(entry=>({...entry,product:find(db.produtos,entry.produtoId),qty:entry.p+entry.m+entry.g})).filter(i=>i.product);
  }
  function editGrade(p,edit=false){
    gradeProduct=p.id; gradeEdit=edit; notice='';
    view=role==='representante'?'compor':'produto'; render(); window.scrollTo(0,0);
  }
  function gradeForm(p){
    const existing=cart.find(i=>same(i.produtoId,p.id));
    const line=gradeEdit && existing ? existing : {p:0,m:0,g:0};
    const sizes=['p','m','g'].map(s=>field(s.toUpperCase(),input(s,'number',line[s],'required min="0" max="100000" step="1" inputmode="numeric"'))).join('');
    return card(heading(p.nome)+small('Referência '+p.sku)+`<strong class="fc-highlight">${money(p.preco)} por peça</strong>`+onForm('grade',v=>{
      const next={produtoId:p.id,p:Number(v.p),m:Number(v.m),g:Number(v.g)};
      if(next.p+next.m+next.g<1)throw Error('Informe ao menos uma peça na grade.');
      if(existing && !gradeEdit) for(const s of ['p','m','g']) next[s]+=existing[s];
      if(['p','m','g'].some(s=>next[s]>100000)) throw Error('A grade aceita até 100.000 peças por tamanho.');
      if(cartLines().some(i=>!same(i.product.atacadistaId,p.atacadistaId))) throw Error('O carrinho aceita produtos de um único fornecedor.');
      cart=cart.filter(i=>!same(i.produtoId,p.id));cart.push(next);saveCart();
      gradeProduct=null;view=role==='representante'?'pedidos':'carrinho';notice='Grade salva.';render();
    },heading('Grade de tamanhos')+`<div class="fc-grade">${sizes}</div>`+submit(gradeEdit?'Salvar grade':role==='representante'?'Adicionar ao pedido':'Adicionar ao carrinho')));
  }
  function checkout(assisted){
    const lines=cartLines(),qty=sum(lines,i=>i.qty),total=sum(lines,i=>i.qty*i.product.preco);
    const clients=db.clientes;
    if(assisted && !find(clients,clientId)) clientId=clients[0]?.id;
    let body='';
    if(assisted){
      body+=clients.length?field('Cliente',`<select data-client>${options(clients,c=>c.nome,clientId)}</select>`):
        empty('Cadastre um cliente para montar um pedido.')+button('Cadastrar cliente',()=>go('clientes'),'secondary');
    }
    if(lines.length) body+=list(lines,i=>card(heading(i.product.nome)+small(`P: ${i.p} • M: ${i.m} • G: ${i.g}`)+small(count(i.qty)+' peças × '+money(i.product.preco))+
      `<strong class="fc-highlight">Subtotal: ${money(i.product.preco*i.qty)}</strong><div class="fc-columns">${button('Editar grade',()=>editGrade(i.product,true),'secondary')}${button('Remover',()=>{cart=cart.filter(entry=>!same(entry.produtoId,i.produtoId));saveCart();render();},'text')}</div>`),'');
    else body+=empty(assisted?'Selecione os produtos para a venda assistida.':'Seu carrinho está vazio.');
    body+=button(assisted?'+ Adicionar produto':'Escolher produtos',()=>go(assisted?'compor':'catalogo'),'secondary');
    if(lines.length){
      const owner=assisted?find(clients,clientId):db.perfil;
      body+=card(heading('Forma de pagamento')+small('Pix • Pagamento antecipado'))+
        card(heading('Endereço de entrega')+small([owner?.nome,owner?.endereco,owner?.cidade,owner?.estado].filter(Boolean).join(' • ')||'A combinar'))+
        card(heading('Resumo do pedido')+line(count(qty)+' peças',money(total))+
          (assisted?small('Comissão prevista ('+count(db.perfil.percentual)+'%): '+money(total*Number(db.perfil.percentual||0)/100)):'')+
          small('O atacadista analisará o pedido após o envio.')+
          ((!assisted||clientId!=null)?onForm('purchase',async v=>{
            const body={itens:lines.map(({produtoId,p,m,g})=>({produtoId,p,m,g})),prazo:v.prazo};
            if(assisted)body.clienteId=Number(clientId);
            const res=await api('/pedidos',{method:'POST',body});
            cart=[];saveCart();selectedOrder=res.id;view='confirmacao';
            try {await fetchData();notice='Pedido enviado para aprovação.';}
            catch{notice='Pedido enviado. Recarregue para consultar o histórico.';}
            render();window.scrollTo(0,0);
          },field('Prazo solicitado',input('prazo','date',localDate(7),`required min="${localDate()}"`))+submit(assisted?'Enviar para aprovação':'Enviar pedido')):''));
    }
    return display(assisted?'Montar pedido':'Meu carrinho',assisted?'Venda assistida • '+(db.produtos[0]?.atacadista||'Catálogo'):'Confira a grade antes de enviar o pedido.',body);
  }
  shell.addEventListener('change',event=>{
    if(event.target.matches('[data-client]')) {clientId=event.target.value;render();}
  });
  function representative(){
    const clients=db.clientes,orders=db.pedidos,comm=db.comissoes,rep=db.perfil;
    if(view==='pedidos')return checkout(true);
    if(view==='compor'){
      const p=find(db.produtos,gradeProduct);
      const content=p?gradeForm(p):list(db.produtos,p=>row(p.nome,[money(p.preco)+' • '+p.sku],()=>editGrade(p)),'O fornecedor ainda não cadastrou produtos.');
      return display('Escolher produto','Venda assistida',content+button('Voltar ao pedido',()=>go('pedidos'),'secondary'));
    }
    if(view==='clientes'){
      const partners=[...new Set(db.produtos.map(p=>p.atacadista).filter(Boolean))];
      let body=chips(['Clientes','Parceiros'],clientTab,v=>{clientTab=v;render();});
      if(clientTab==='Parceiros'){
        body+=list(partners,name=>card(heading(name)+small('Atacadista parceiro')),'Nenhum parceiro associado a este catálogo.');
      }else{
        body+=card(heading('Cadastrar cliente')+onForm('client',v=>mutate('/clientes',{...v,estado:v.estado.toUpperCase(),documento:v.documento.replace(/\D/g,'')},'Cliente cadastrado na carteira.'),
          field('Razão social / nome da loja',input('nome','text','','required maxlength="150"'))+
          field('CPF ou CNPJ',input('documento','text','','required inputmode="numeric" maxlength="18"'))+
          field('Telefone',input('telefone','tel','','maxlength="20"'))+
          `<div class="fc-columns">${field('Cidade',input('cidade','text','','required maxlength="100"'))}${field('UF',input('estado','text','','required minlength="2" maxlength="2" pattern="[a-zA-Z]{2}"'))}</div>`+
          field('Endereço',input('endereco','text','','maxlength="250"'))+submit('Salvar cliente')))+
          heading('Minha carteira')+list(clients,c=>row(c.nome,[[c.cidade,c.estado].filter(Boolean).join(' / '),'Montar pedido'],()=>{clientId=c.id;go('pedidos');}),'Sua carteira ainda está vazia.');
      }
      return display('Clientes e parceiros','Cadastro da sua carteira comercial',body);
    }
    if(view==='vendas'){
      const paid=comm.filter(c=>c.status==='PAGO'),waiting=comm.filter(c=>c.status!=='PAGO');
      return display('Vendas e comissões','Histórico comercial',metrics([['Comissões pagas',money(sum(paid,c=>c.valor))],['Comissões pendentes',money(sum(waiting,c=>c.valor))]])+heading('Histórico de pedidos')+
        list(orders,o=>{
          const c=comm.find(c=>same(c.pedidoId,o.id));
          const estimate=o.status==='RECUSADO'?0:o.total*Number(rep.percentual||0)/100;
          return card(heading(chooseOrder(o))+line('Venda',money(o.total))+line(c?'Comissão registrada':'Comissão prevista',money(c?.valor??estimate))+badge(status(o.status))+(c?small(status(c.status)+' • Vencimento '+date(c.vencimento)):''));
        },'Nenhum pedido registrado por este representante.'));
    }
    const month=orders.filter(o=>String(o.data).startsWith(localDate().slice(0,7)) && o.status!=='RECUSADO');
    const sales=sum(month,o=>o.total);
    return display('Olá, '+(rep.nome||'Representante').split(' ')[0],'Representante • Carteira comercial',metrics([['Vendas do mês',money(sales)],['Comissões previstas',money(sales*Number(rep.percentual||0)/100)]])+
      button('+ Montar pedido para cliente',()=>go('pedidos'))+heading('Minha carteira')+
      list(clients,c=>{
        const o=orders.find(o=>same(o.clienteId,c.id));
        return row(c.nome+' • '+c.cidade,o?['Último pedido: '+code('PED',o.id),status(o.status)]:['Sem pedidos registrados'],()=>{clientId=c.id;go('pedidos');});
      },'Nenhum cliente na carteira.')+small(count(clients.length)+' clientes cadastrados'));
  }
  function productsGrid(){
    const needle=search.trim().toLocaleLowerCase('pt-BR');
    const filtered=db.produtos.filter(p=>{
      const name=p.nome.toLocaleLowerCase('pt-BR');
      return (name+' '+String(p.sku).toLocaleLowerCase('pt-BR')).includes(needle) && (category==='Todos'||(category==='Camisetas'?name.includes('camiseta'):name.includes('short')));
    });
    if(!filtered.length)return empty('Nenhum produto encontrado.');
    return `<div class="fc-products">${filtered.map(p=>{
      const sku=String(p.sku).toUpperCase();
      const photo=/^CB(?:-|$)/.test(sku)?'prototipo/arte/bbb0a.png':/^CP(?:-|$)/.test(sku)?'prototipo/arte/8c79b.png':'';
      return `<article class="fc-card fc-product-card">${photo?`<img class="fc-product-image" src="assets/${photo}" alt="${esc(p.nome)}">`:`<div class="fc-product-swatch" aria-hidden="true">${icon('shirt')}</div>`}<h3>${esc(p.nome)}</h3><strong class="fc-highlight">${money(p.preco)}</strong>${button('Ver grade e detalhes',()=>editGrade(p),'secondary')}</article>`;
    }).join('')}</div>`;
  }
  function retailer(){
    const profile=db.perfil;
    if(view==='catalogo'){
      const qty=sum(cartLines(),i=>i.qty);
      return display('Catálogo',[profile.nome,db.produtos[0]?.atacadista?'Fornecedor: '+db.produtos[0].atacadista:''].filter(Boolean).join(' • '),
        field('Buscar produto ou referência',input('catalog-search','search',search,'placeholder="Digite o nome ou SKU"'))+
        chips(['Todos','Camisetas','Shorts'],category,v=>{category=v;render();})+`<div class="fc-results">${productsGrid()}</div>`+
        card(heading('Compra por grade')+small('Escolha os tamanhos e as quantidades no produto.'))+button('Ver carrinho • '+count(qty)+' peças',()=>go('carrinho')));
    }
    if(view==='produto'){
      const p=find(db.produtos,gradeProduct);
      return display('Detalhes do produto',p?.atacadista||'Catálogo',(p?gradeForm(p):empty('Produto indisponível.'))+button('Voltar ao catálogo',()=>go('catalogo'),'secondary'));
    }
    if(view==='carrinho')return checkout(false);
    const o=currentOrder();
    if(!o)return display(view==='pagamentos'?'Pagamentos':'Rastrear pedido',profile.nome,empty('Seus pedidos aparecerão aqui depois da primeira compra.')+button('Abrir catálogo',()=>go('catalogo')));
    if(view==='pagamentos'){
      let body=orderSelect('pagamentos')+card(heading(code('PED',o.id)+' • '+o.atacadista)+`<strong class="fc-value">${money(o.total)}</strong>`+small('Pix • '+status(o.pagamento||'PENDENTE'))+
        (approved(o)?small(o.chavePix?'Chave Pix: '+o.chavePix:'O fornecedor ainda não informou a chave Pix.'):small('Dados de pagamento após aprovação.')));
      if(approved(o)){
        if(o.chavePix)body+=button('Copiar chave Pix',async()=>{await navigator.clipboard.writeText(o.chavePix);setStatus('Chave Pix copiada.');});
        if(o.pagamento!=='CONFIRMADO')body+=card(upload('receipt','Anexar comprovante','/pedidos/'+o.id+'/comprovante','comprovante'));
        if(o.comprovante)body+=download('Baixar comprovante','/pedidos/'+o.id+'/comprovante');
      }
      body+=heading('Histórico de compras')+list(db.pedidos,order=>row(code('PED',order.id)+' • '+money(order.total),[date(order.data)+' • '+status(order.pagamento||'PENDENTE')],()=>showOrder(order.id,'pagamentos')),'Nenhuma compra registrada.');
      return display('Pagamentos','Comprovantes e histórico de compras',body);
    }
    const finished=['FATURADO','ENTREGUE'].includes(o.status);
    const hasLots=Number(o.lotesTotal)>0;
    const productionDone=hasLots && Number(o.lotesEntregues)>=Number(o.lotesTotal);
    const stage=o.status==='ENTREGUE'?5:o.status==='FATURADO'?4:productionDone?3:hasLots?2:approved(o)?1:0;
    const steps=[['Pedido recebido',date(o.data)],['Aprovado','Análise do atacadista'],['Em produção',hasLots?count(o.lotesTotal)+' lote(s)':'Quando o estoque requer produção'],['Conferência','Verificação das peças'],['Expedição','Pedido faturado para envio'],['Concluído','Recebimento confirmado pela loja']];
    let body=orderSelect()+card(heading(code('PED',o.id)+' • '+count(sum(o.itens||[],i=>i.quantidade))+' peças')+badge(o.status==='EM_SEPARACAO'&&hasLots?productionDone?'Conferência':'Em produção':status(o.status))+small('Previsão de entrega: '+date(o.prazo)));
    if(o.status==='RECUSADO') body+=card(heading('Pedido recusado')+small(o.motivo||'Consulte o atacadista.'));
    else body+=`<ol class="fc-timeline">${steps.map(([label,detail],i)=>`<li class="${i<=stage?'done':''}" ${i===stage?'aria-current="step"':''}><strong>${esc(label)}</strong><br>${small(detail)}</li>`).join('')}</ol>`+
      (o.status!=='ENTREGUE'?button(finished?'Confirmar recebimento':'Confirmar recebimento • indisponível',()=>mutate('/pedidos/'+o.id+'/receber',{},'Recebimento confirmado.'),'',!finished):'');
    return display('Rastrear pedido','Acompanhe cada etapa até a sua loja.',body);
  }
  loading=true;render();
  await reload();
}
