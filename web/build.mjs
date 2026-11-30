import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=path.dirname(fileURLToPath(import.meta.url));
const output=path.join(root,'.vercel/output');
const site=path.join(output,'static');
await mkdir(site,{recursive:true});
const backend=process.env.BACKEND_ORIGIN?.trim();
const routes=[];
let html=await readFile(path.join(root,'index.html'),'utf8');
if(backend){
  const url=new URL(backend);
  if(url.protocol!=='https:' || url.username || url.password || url.origin!==backend.replace(/\/$/,''))
    throw new Error('BACKEND_ORIGIN deve ser uma origem HTTPS sem caminho ou credenciais.');
  routes.push({src:'/api/(.*)',dest:url.origin+'/api/$1'});
}else{
  html=html.replace('<head>','<head>\n  <meta name="fio-preview" content="read-only">');
}
routes.push({handle:'filesystem'});
await writeFile(path.join(site,'index.html'),html);
for(const file of ['app.js','app.css','roles.js','roles.css','prototipo.js','prototipo.css','assets']){
  await cp(path.join(root,file),path.join(site,file),{recursive:true});
}
await writeFile(path.join(output,'config.json'),JSON.stringify({version:3,routes},null,2));
console.log(backend?'Front-end configurado para a API.':'Prévia para consulta criada com dados fictícios.');
