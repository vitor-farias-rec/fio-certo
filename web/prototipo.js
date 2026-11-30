// Navegação dos frames escuros exportados da página “Versão final”.
// O fluxo de demonstração é independente da autenticação da aplicação.
const first='acesso-boas-vindas';
const prefix='./assets/prototipo/';
const accessCache=new Map();
function cached(path,json=false){
  if(!accessCache.has(path)){
    accessCache.set(path,fetch(prefix+path).then(response=>{
      if(!response.ok)throw Error('Falha ao carregar a tela de acesso.');
      return json?response.json():response.text();
    }).catch(error=>{accessCache.delete(path);throw error;}));
  }
  return accessCache.get(path);
}

// As telas de acesso usam o mesmo HTML do desenho. Na aplicação, os controles
// pertencem ao formulário de sessão e recebem as permissões devolvidas pela API.
export async function acessoConectado(root,id,handlers,signal){
  const [html,frames,medidas]=await Promise.all([cached(id+'.html'),cached('telas.json',true),cached('medidas.json',true)]);
  if(signal.aborted)return;
  const f=frames[id];
  root.innerHTML='<div class="prototype-stage"><div class="prototype-viewport"><form class="prototype-frame" aria-label="Acesso ao Fio Certo"></form></div></div>';
  const viewport=root.querySelector('.prototype-viewport'),frame=root.querySelector('form');
  Object.assign(frame.style,{width:f.width+'px',height:f.height+'px'});
  frame.innerHTML=html.split('\n').map(l=>l.trim()).join('');
  const scene=frame.firstElementChild;
  applyMeasurements(scene,medidas[scene.dataset.id]);
  const fit=()=>{
    const width=root.clientWidth;
    const scale=width<650?width/f.width:Math.min(window.innerHeight/f.height,1.15);
    Object.assign(viewport.style,{width:f.width*scale+'px',height:f.height*scale+'px'});
    frame.style.transform='scale('+scale+')';
  };
  fit();window.addEventListener('resize',fit,{signal});
  const alert=document.createElement('p');
  alert.className='fc-access-error';alert.setAttribute('role','alert');frame.append(alert);
  async function perform(fn){
    if(frame.inert)return;
    frame.inert=true;alert.textContent='';
    try{await fn();}catch(e){alert.textContent=e.message;}finally{frame.inert=false;}
  }
  function button(layer,label,fn,submit=false){
    const target=scene.querySelector(layer);
    const r=target.getBoundingClientRect(),b=frame.getBoundingClientRect(),scale=b.width/f.width;
    const btn=document.createElement('button');
    btn.className='tap';btn.type=submit?'submit':'button';btn.setAttribute('aria-label',label);
    Object.assign(btn.style,{left:(r.left-b.left)/scale+'px',top:(r.top-b.top)/scale+'px',width:r.width/scale+'px',height:r.height/scale+'px'});
    if(fn)btn.onclick=()=>perform(fn);
    frame.append(btn);
  }
  if(id==='acesso-boas-vindas'){button('[data-name="actions"]','Entrar',handlers.start);return;}
  if(id==='acesso-entrar'){
    for(const [name,label,type] of [['email','E-mail','email'],['password','Senha','password']]){
      const input=document.createElement('input');
      Object.assign(input,{type,name,required:true,autocomplete:name==='email'?'username':'current-password'});
      input.setAttribute('aria-label',label);
      scene.querySelector('[data-name="input-'+name+'"]').append(input);
    }
    frame.onsubmit=e=>{e.preventDefault();const values=Object.fromEntries(new FormData(frame));perform(()=>handlers.login(values));};
    button('[data-name="btn-entrar"]','Entrar',null,true);
    button('[data-name="btn-cadastrar"]','Criar uma conta',handlers.register);
    button('[data-name="forgot"]','Esqueci minha senha',handlers.recover);
    return;
  }
  for(const link of f.links){
    const role=link.to.split('-')[0];
    if(handlers.roles.includes(role))button('[data-id="'+link.node+'"]',frames[link.to].name.split(' — ')[0],()=>handlers.pick(role));
  }
  const out=document.createElement('button');out.className='fc-leave';out.type='button';
  out.textContent='Sair da conta';out.onclick=()=>perform(handlers.logout);frame.append(out);
}
const shortcuts={
  'Ver carrinho':'lojista-carrinho','Enviar pedido':'lojista-rastrear-pedido',
  'Atualizar produção':'faccao-atualizar-producao','Aprovar pedido':'atacadista-distribuir-producao',
  'Montar pedido para cliente':'representante-montar-pedido','Enviar para aprovação':'representante-vendas-e-comissoes',
  'Sair da conta':'acesso-entrar','Aguardando aprovação':'atacadista-aprovar-pedido',
  'Confirmar entrega ao atacadista':'faccao-entregas-e-ganhos'
};

// Use the layer boxes from the design at its native mobile breakpoint.
// This keeps text metrics from changing the position of neighboring cards.
function applyMeasurements(scene,boxes){
  if(!boxes)return;
  for(const el of scene.querySelectorAll('[data-id]')){
    const box=boxes[el.dataset.id];
    if(!box||box[0]==='vector'||box[0]==='line')continue;
    const parent=el.parentElement.closest('[data-id]');
    const ancestor=boxes[parent?.dataset.id]||['frame',0,0];
    if(parent!==el.parentElement)continue;
    const border=getComputedStyle(parent);
    Object.assign(el.style,{
      position:'absolute',inset:'auto',translate:'none',
      left:(box[1]-ancestor[1]-parseFloat(border.borderLeftWidth||0))+'px',
      top:(box[2]-ancestor[2]-parseFloat(border.borderTopWidth||0))+'px',
      width:box[3]+'px',height:box[4]+'px'
    });
    if(box[0]==='text'){
      const size=parseFloat(getComputedStyle(el).fontSize);
      if(box[4]<size*1.7)el.style.whiteSpace=el.style.whiteSpace==='pre-wrap'?'pre':'nowrap';
      if(el.style.letterSpacing && el.style.textAlign==='center')el.style.textIndent='calc('+el.style.letterSpacing+' / 2)';
    }
  }
}

export async function abrirPrototipo(root){
  const response=await fetch(prefix+'telas.json');
  if(!response.ok)throw Error('Não foi possível carregar as telas.');
  const frames=await response.json();
  const measurements=await (await fetch(prefix+'medidas.json')).json();
  const cache=new Map();
  const stage=document.createElement('div');
  stage.className='prototype-stage';
  const viewport=document.createElement('div');
  viewport.className='prototype-viewport';
  const frame=document.createElement('section');
  frame.className='prototype-frame';
  stage.append(viewport);viewport.append(frame);root.replaceChildren(stage);
  let active,version=0;

  function fit(){
    if(!active)return;
    const width=stage.clientWidth;
    const scale=width<650?width/active.width:Math.min(width/active.width,window.innerHeight/active.height,1.25);
    viewport.style.width=(active.width*scale)+'px';
    viewport.style.height=(active.height*scale)+'px';
    frame.style.transform='scale('+scale+')';
    return scale;
  }
  function tap(bounds,to,name){
    if(!frames[to])return;
    const el=document.createElement('a');
    el.className='tap';
    el.href='#p/'+to;
    el.setAttribute('aria-label',name);
    for(const prop of ['left','top','width','height'])el.style[prop]=bounds[prop]+'px';
    frame.append(el);
  }
  function bounds(node,scale){
    const r=node.getBoundingClientRect(),base=frame.getBoundingClientRect();
    return {left:(r.left-base.left)/scale,top:(r.top-base.top)/scale,width:r.width/scale,height:r.height/scale};
  }
  function hotspots(id,scale){
    const title=active.name.split(' — ')[0];
    for(const link of active.links){
      const target=frame.querySelector('[data-id="'+link.node+'"]');
      if(!target)continue;
      const rect=bounds(target,scale);
      if(rect.top>active.height-100){
        const cell=active.width/5;
        rect.left=Math.floor((rect.left+rect.width/2)/cell)*cell;rect.width=cell;
        rect.top=active.height-96;rect.height=96;
      }
      tap(rect,link.to,frames[link.to].name);
    }
    for(const p of frame.querySelectorAll('p')){
      const label=p.textContent.trim();
      const dest=Object.entries(shortcuts).find(([s])=>label===s || label.startsWith(s+' •') || label==='+ '+s)?.[1];
      if(!dest||dest===id||(!dest.startsWith('acesso')&&frames[dest].name.split(' — ')[0]!==title))continue;
      tap(bounds(p,scale),dest,label);
    }
    if(id==='acesso-entrar'){
      for(const [layer,label] of [['input-email','E-mail'],['input-password','Senha']]){
        const field=frame.querySelector('[data-name="'+layer+'"]');
        if(!field)continue;
        // Campos ilustrativos: nunca transmitem nem persistem o que for digitado.
        const input=document.createElement('input');
        input.type=layer==='input-email'?'email':'password';
        input.autocomplete='off';input.setAttribute('aria-label',label+' de demonstração');
        input.addEventListener('keydown',e=>{if(e.key==='Enter')location.hash='p/acesso-escolher-perfil';});
        field.append(input);
      }
    }
  }
  async function show(){
    const request=++version;
    const key=location.hash.replace(/^#p\//,'');
    const id=Object.hasOwn(frames,key)?key:first;
    if(!cache.has(id)){
      const r=await fetch(prefix+id+'.html');
      if(!r.ok)throw Error('Não foi possível abrir esta tela.');
      cache.set(id,(await r.text()).split('\n').map(l=>l.trim()).join(''));
    }
    if(request!==version)return;
    active=frames[id];
    frame.style.width=active.width+'px';frame.style.height=active.height+'px';
    frame.setAttribute('aria-label',active.name);
    document.title=active.name+' | Fio Certo';
    frame.innerHTML=cache.get(id);
    const scene=frame.firstElementChild;
    applyMeasurements(scene,measurements[scene.dataset.id]);
    const scale=fit();
    await document.fonts.ready;
    if(request!==version)return;
    hotspots(id,scale);window.scrollTo(0,0);
  }
  function onError(){root.textContent='Não foi possível abrir o protótipo. Recarregue a página.';}
  window.addEventListener('hashchange',()=>show().catch(onError));
  window.addEventListener('resize',fit);
  await show();
}
