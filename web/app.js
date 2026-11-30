import {mountRoles} from './roles.js';

import {acessoConectado} from './prototipo.js';

const app=document.querySelector('#app');
let account=null;
let recoveryCode='';
let renderController;
const preview=document.querySelector('meta[name="fio-preview"]')!==null;


async function api(path,options={}) {
  const init={...options,credentials:'same-origin',cache:'no-store',headers:{'Accept':'application/json','X-Fio-Certo':'web',...options.headers}};
  if(options.body!=null && !(options.body instanceof FormData) && typeof options.body!=='string'){
    init.headers['Content-Type']='application/json';
    init.body=JSON.stringify(options.body);
  }
  let response;
  try {response=await fetch('/api'+path,init);}
  catch {throw new Error('O servidor está indisponível. Verifique a conexão e tente novamente.');}
  if(response.status===204)return null;
  const json=response.headers.get('content-type')?.includes('json');
  const data=json?await response.json():null;
  if(!response.ok || !json){
    const fallback={400:'Confira os dados informados.',401:'E-mail, senha ou sessão inválidos.',403:'Acesso indisponível para esta conta.',409:'O registro foi alterado ou já existe.',429:'Muitas tentativas. Tente novamente em alguns minutos.'};
    const error=new Error(data?.detail || data?.message || fallback[response.status] || 'Não foi possível acessar a API. Tente novamente.');
    error.status=response.status;
    if(response.status===401 && account && !path.startsWith('/auth/')){account=null;go('entrar');}
    throw error;
  }
  return data;
}
const post=(path,body)=>api('/auth/'+path,{method:'POST',body});
function go(view){
  if(location.hash==='#'+view)render();
  else location.hash=view;
}
function layout(markup,extra=''){
  app.innerHTML='<div class="access '+extra+'">'+markup+'</div>';
}
function link(id,view){document.getElementById(id)?.addEventListener('click',()=>go(view));}
async function logout(){
  await post('logout',{});
  account=null;
  recoveryCode='';
  go('inicio');
}
function authForm(view){
  const create=view==='cadastro',recover=view==='recuperar';
  const heading=create?'Criar uma conta':recover?'Recuperar acesso':'Bem-vindo ao Fio Certo';
  layout('<section class="entry"><button class="crumb" id="voltar">‹ '+(create||recover?'Entrar':'Boas-vindas')+'</button><h1>'+heading+'</h1><p>'+(create?'Entre na empresa que convidou você ou crie um espaço próprio com dados de exemplo.':recover?'Use o código que você guardou ao criar a conta.':'Sua cadeia têxtil em um só lugar')+'</p>'+
    (!create&&!recover?'<div class="panel"><strong>Do fio à sua porta.</strong><span>Pedidos, lotes e parceiros conectados</span></div>':'')+
    '<form>'+(create?'<label>Nome<input name="name" autocomplete="name" required maxlength="100"></label>':'')+
    '<label>E-mail<input name="email" type="email" autocomplete="email" required maxlength="180"></label>'+
    (create?'<label>Convite da empresa (opcional)<input name="convite" autocomplete="off" maxlength="32" placeholder="Código fornecido pelo atacadista"></label>':'')+
    (recover?'<label>Código de recuperação<input name="recoveryCode" autocomplete="off" required></label>':'')+
    '<label>'+(recover?'Nova senha':'Senha')+'<input name="password" type="password" autocomplete="'+(create||recover?'new-password':'current-password')+'" '+(create||recover?'minlength="10" placeholder="Pelo menos 10 caracteres"':'')+' maxlength="128" required></label>'+
    (!create&&!recover?'<button class="quiet" type="button" id="forgot">Esqueci minha senha</button>':'')+
    '<span role="alert"></span><button class="primary" type="submit">'+(create?'Criar conta':recover?'Redefinir senha':'Entrar')+'</button></form>'+
    (!create&&!recover?'<button id="register" class="secondary">Criar uma conta</button>':'')+'</section>');
  link('voltar',create||recover?'entrar':'inicio');link('forgot','recuperar');link('register','cadastro');
  const form=app.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const button=form.querySelector('[type=submit]');
    const alert=form.querySelector('[role=alert]');
    button.disabled=true;alert.textContent='';
    try{
      account=await post(create?'register':recover?'recover':'login',Object.fromEntries(new FormData(form)));
      recoveryCode=account.recoveryCode||'';
      delete account.recoveryCode;
      go(recoveryCode?'codigo':'perfis');
    }catch(err){alert.textContent=err.message;}finally{button.disabled=false;}
  };
}
function render(){
  renderController?.abort();
  renderController=new AbortController();
  const {signal}=renderController;
  function access(id){
    acessoConectado(app,id,{
      start:()=>go('entrar'),register:()=>go('cadastro'),recover:()=>go('recuperar'),
      login:async values=>{account=await post('login',values);await entrarNaEmpresa();},
      pick:async role=>{account=await post('role',{role});go('painel');},
      roles:account?.roles||[],logout
    },signal).catch(error=>{if(!signal.aborted)app.textContent=error.message;});
  }
  const page=location.hash.slice(1)||'inicio';
  if(account && page==='codigo' && recoveryCode){
    layout('<section class="entry"><h1>Guarde seu código</h1><p>Use este código uma única vez para recuperar sua conta. Ele só aparece agora.</p><code></code><button class="primary" id="guardado">Já guardei o código</button></section>');
    app.querySelector('code').textContent=recoveryCode;
    app.querySelector('#guardado').onclick=async()=>{try{await entrarNaEmpresa();recoveryCode='';}catch(e){app.querySelector('.entry p').textContent=e.message;}};return;
  }
  if(account){
    if(page==='painel' && account.role){
      app.replaceChildren();
      mountRoles(app,{user:account,role:account.role,api,exit:logout,changeRole:()=>go('perfis')});
    }else access('acesso-escolher-perfil');
  }else if(['cadastro','recuperar'].includes(page)){authForm(page);}
  else access(page==='entrar'?'acesso-entrar':'acesso-boas-vindas');
}
async function entrarNaEmpresa(){
  if(account.roles.length===1){
    account=await post('role',{role:account.roles[0]});go('painel');
  }else go('perfis');
}
async function start(){
  try{account=await api('/auth/me');}catch{/* O acesso público começa nas boas-vindas. */}
  if(account && !location.hash)history.replaceState(null,'','#'+(account.role?'painel':'perfis'));
  addEventListener('hashchange',render);
  render();
}
if(preview){
  import('./prototipo.js').then(({abrirPrototipo})=>abrirPrototipo(app))
    .catch(()=>{app.textContent='Não foi possível abrir o protótipo. Recarregue a página.';});
}else start();
