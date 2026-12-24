{
const $=i=>document.getElementById(i),app=$('app');
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const dn=d=>Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5),real=()=>dn(new Date());
const fd=(n,o={day:'2-digit',month:'short'})=>new Date(n*864e5).toLocaleDateString('pt-BR',{timeZone:'UTC',...o}).replace('.','');
const iso=n=>new Date(n*864e5).toISOString().slice(0,10),un=s=>Math.round(Date.parse(s+'T00:00:00Z')/864e5);
const R$=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const pl=(n,a,b)=>n+' '+(n==1?a:b),sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const VIEWS={inicio:'Visão geral',agenda:'Calendário',casal:'Tarefas do casal',presentes:'Lista de presentes',fornecedores:'Fornecedores',tarefas:'Pendências',gastos:'Financeiro',convidados:'Convidados',whatsapp:'WhatsApp',mesas:'Mesas',dia:'Dia da festa'};
const GROUPS=['Família da noiva','Família do noivo','Amigos','Trabalho'],CAP=8;
const ST={novo:'Não enviado',enviado:'Sem resposta',sim:'Confirmado',nao:'Não vai'};
const AUTO=[
['invite','Convidar quem entra na lista','Ao adicionar um convidado, o convite sai na hora.',0,'invite'],
['rem','Lembrar quem não respondeu','No máximo dois lembretes por convite.','dias sem resposta','rem'],
['diet','Perguntar restrição alimentar','Depois do sim, a resposta vai para a lista do buffet.'],
['faq','Responder dúvidas comuns','Endereço, horário, traje e presentes. O resto é encaminhado ao casal.'],
['free','Liberar o lugar de quem desiste','Tira da mesa, refaz a conta do buffet e avisa o casal.'],
['pay','Avisar parcelas a vencer','A mensagem vai para o casal.','dias antes'],
['sup','Cobrar confirmação dos fornecedores','Envia ao contato o ponto que ainda falta confirmar.','dias antes do prazo'],
['eve','Enviar mesa e endereço','Só para quem confirmou.','dias antes da festa','eve'],
['thx','Agradecer a presença','Só para quem confirmou.','dias depois da festa','thx']];
let S,at=null,prev=null,view='inicio',filter='todos',query='',tt;
const T=()=>at??real()+S.off;
const norm=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const log=t=>{S.log.unshift({d:T(),t});S.log.length=Math.min(S.log.length,60)};
const say=(g,t,me)=>{g.msgs.push({d:T(),t,me:me?1:0})};
const fill=(t,g)=>t.replace(/\{(\w+)\}/g,(m,k)=>({nome:g.name.split(' ')[0],casal:S.couple,data:fd(S.date,{day:'numeric',month:'long',year:'numeric'}),hora:S.time,local:S.place,lugares:pl(g.seats,'lugar','lugares'),mesa:g.table?'mesa '+g.table:'mesa indicada na entrada'})[k]??m);
const invite=g=>{say(g,fill(S.tpl.invite,g));g.status='enviado';g.step='rsvp';g.last=T();g.rem=0};
const used=n=>sum(S.guests,g=>g.table==n&&g.status=='sim'?g.going:0);
const setGoing=(g,n)=>{g.going=n;if(g.table&&used(g.table)>CAP){log(`${g.name} não cabe mais na mesa ${g.table} e precisa de outra.`);g.table=0}};
const finish=g=>{g.step='done';say(g,`Tudo certo! Presença confirmada para ${pl(g.going,'pessoa','pessoas')}. Se algo mudar, é só escrever aqui.`)};
const askDiet=g=>{if(S.auto.diet.on){g.step='diet';say(g,'Alguém tem restrição alimentar?')}else finish(g)};
const decline=g=>{const was=g.status=='sim',n=g.going;g.status='nao';g.going=0;g.step='done';g.diet='';say(g,'Que pena! Obrigado por avisar. Se os planos mudarem, responda "vou sim".');
 if(was&&S.auto.free.on){g.table=0;log(`${g.name} desistiu. ${pl(n,'lugar liberado','lugares liberados')}.`)}else log(`${g.name} não poderá ir.`)};
const reply=(g,text)=>{say(g,text,1);g.last=T();const t=norm(text);
 const faq=[[/endereco|onde|local|chegar/,`A festa será em: ${S.place}.`],[/traje|roupa|vestir/,'O traje é esporte fino.'],[/presente/,'A lista de presentes está com o casal. Vou pedir que enviem para você.'],[/\bhoras?\b|horario/,`A cerimônia começa às ${S.time}. Chegue 30 minutos antes.`]].find(x=>x[0].test(t));
 if(faq&&S.auto.faq.on){say(g,faq[1]);if(/presente/.test(t))log(`${g.name} pediu a lista de presentes.`);return}
 const no=/\bnao (vou|vamos|posso|podemos|consigo|poderei|irei)|infelizmente|cancel|desist/.test(t);
 if(no||(g.step=='rsvp'&&/\bnao\b/.test(t)))return decline(g);
 if(g.step=='diet'){g.diet=/nenhuma|^nao$|ninguem/.test(t)?'':text;log(`${g.name} confirmou ${pl(g.going,'pessoa','pessoas')}${g.diet?` (${g.diet.toLowerCase()})`:''}.`);return finish(g)}
 if(g.step=='qty'){const w={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6},n=+(t.match(/\d+/)||[])[0]||w[t.split(/\W+/).find(x=>w[x])];
  if(!n)return say(g,'Pode me dizer só o número de pessoas?');if(n>g.seats)return say(g,`Este convite vale para ${pl(g.seats,'pessoa','pessoas')}. Quantas irão?`);setGoing(g,n);if(!S.auto.diet.on)log(`${g.name} confirmou ${pl(n,'pessoa','pessoas')}.`);return askDiet(g)}
 if(/\b(sim|vou|vamos|confirmo|confirmado|claro)\b/.test(t)&&g.status!='sim'){g.status='sim';setGoing(g,g.seats);if(g.seats>1){g.step='qty';return say(g,'Que alegria! Quantas pessoas irão?')}if(!S.auto.diet.on)log(`${g.name} confirmou 1 pessoa.`);return askDiet(g)}
 if(g.step=='rsvp')return say(g,'Não entendi. Você poderá ir? Responda sim ou não.');
 say(g,'Encaminhei sua mensagem ao casal.');log(`${g.name} escreveu: “${text}”`)};
const seatAll=()=>{let n=0;for(const g of S.guests.filter(g=>g.status=='sim'&&!g.table).sort((a,b)=>GROUPS.indexOf(a.group)-GROUPS.indexOf(b.group)||b.going-a.going)){
 const ok=[...Array(S.tables)].map((_,i)=>i+1).filter(i=>used(i)+g.going<=CAP);
 const k=ok.find(i=>used(i)&&S.guests.some(x=>x.table==i&&x.group==g.group))??ok.find(i=>!used(i))??ok[0];if(k){g.table=k;n++}}return n};
const heads=()=>sum(S.guests,g=>g.status=='sim'?g.going:g.status=='nao'?0:g.seats);
const total=x=>x.head?x.head*heads():x.total;
const paid=x=>sum(x.pays,p=>p.ok?p.v:0);
const dues=()=>S.costs.flatMap(c=>{const l=c.pays.map((p,i)=>({...p,c,i}));if(c.head){const r=total(c)-sum(c.pays,p=>p.v);if(r>0)l.push({v:r,d:S.date-7,c,i:-1})}return l}).filter(p=>!p.ok).sort((a,b)=>a.d-b.d);
const day=()=>{S.off++;const t=T(),A=S.auto;
 for(const g of S.guests){
  if(g.status=='enviado'&&t<S.date){const h=(g.id*37+t*11)%8;
   if(h==0&&t>g.last){if(g.id%5==0)reply(g,'Não vou poder ir');else{reply(g,'Vou sim');if(g.step=='qty')reply(g,String(g.seats));if(g.step=='diet')reply(g,'Nenhuma')}}
   else if(A.rem.on&&g.rem<2&&t-g.last>=A.rem.n){say(g,fill(S.tpl.rem,g));g.rem++;g.last=t;log(`Lembrete enviado para ${g.name}.`)}}
  if(g.status=='sim'){if(A.eve.on&&t==S.date-A.eve.n)say(g,fill(S.tpl.eve,g));if(A.thx.on&&t==S.date+A.thx.n)say(g,fill(S.tpl.thx,g))}}
 if(A.eve.on&&t==S.date-A.eve.n)log('Mesa e endereço enviados aos confirmados.');
 if(A.thx.on&&t==S.date+A.thx.n)log('Agradecimentos enviados.');
 if(A.sup.on)for(const c of S.costs)for(const m of miss(c))if(m.k!='con'&&m.d-t==A.sup.n)log(`Cobrança enviada a ${c.name}: ${m.t.toLowerCase()}.`);
 if(A.pay.on)for(const p of dues())if(p.d-t==A.pay.n)log(`Aviso ao casal: ${R$(p.v)} de ${p.c.name} vence em ${fd(p.d)}.`)};
const newGuest=(name,phone,group,seats)=>({id:S.next++,name,phone,group,seats,status:'novo',going:0,diet:'',table:0,step:'',msgs:[],last:0,rem:0});
const seed=()=>{const W=un('2027-05-22'),t=real();
 S={off:0,next:1,couple:'Marina e Rafael',date:W,time:'16h30',place:'Fazenda Boa Vista, estrada do Lago, km 4',budget:72000,tables:9,chat:1,log:[],guests:[],draft:{},
 auto:{invite:{on:1},rem:{on:1,n:7},diet:{on:1},faq:{on:1},free:{on:1},pay:{on:1,n:3},eve:{on:1,n:2},thx:{on:1,n:2}},
 tpl:{invite:'Oi, {nome}! {casal} vão se casar em {data}, às {hora}.\nLocal: {local}.\nSeu convite tem {lugares}. Você poderá ir?',rem:'Oi, {nome}! Estamos fechando a lista do casamento de {casal}. Você consegue confirmar se vai?',eve:'{nome}, está chegando! Esperamos você às {hora}, em {local}. Seu lugar: {mesa}.',thx:'{nome}, obrigado por comemorar com a gente! Com carinho, {casal}.'},
 costs:[['Espaço','Fazenda Boa Vista',14000,[7000,1],[3500,95],[3500,30]],['Buffet','Buffet Alecrim',0,[4000,1],[5000,60]],['Decoração','Ateliê Florada',11500,[3500,1],[4000,80],[4000,20]],['Trajes','Vestido e terno',7200,[7200,1]],['Fotografia','Lume Fotografia',6800,[3400,1],[1700,110],[1700,15]],['Cerimonial','Clara Assessoria',5200,[1300,1],[1300,120],[1300,70],[1300,10]],['Música','Banda Maré',3900,[1000,1],[2900,12]],['Papelaria','Convites e menus',900,[900,1]]].map(([cat,name,total,...p],i)=>({id:i+1,cat,name,total,head:total?0:190,pays:p.map(([v,d])=>({v,ok:d==1,d:d==1?t-30:W-d}))})),
 tasks:[['Reservar o espaço',300,1],['Contratar buffet',240,1],['Contratar fotógrafo',220,1],['Escolher padrinhos',190,1],['Enviar os convites',148],['Dar entrada no cartório',90],['Fazer a prova do menu',85],['Definir a decoração',80],['Comprar as alianças',75],['Provar o vestido e o terno',45],['Escolher as músicas da cerimônia',40],['Fechar o número do buffet',15],['Fechar o mapa de mesas',10],['Confirmar horário com fornecedores',7],['Separar documentos e alianças',1]].map(([t,d,ok],i)=>({id:i+1,t,d:W-d,ok:!!ok}))};
 [['Helena Prado',0,2,'e'],['Otávio Prado',0,4,4,'Vegetariana'],['Lúcia Menezes',0,2,2],['Tio Jorge Prado',0,3,'e'],['Beatriz Menezes',0,1,1,'Sem glúten'],['Família Azevedo',0,5,4],['Sônia Prado',0,2,'n'],['Augusto Teles',1,4,4],['Regina Teles',1,2,2,'Sem lactose'],['Família Barros',1,5,'e'],['Vó Cecília',1,2,2],['Marcelo Teles',1,3,3],['Irene Barros',1,2,''],['Camila Duarte',2,2,2],['Pedro Nakamura',2,2,'e'],['Joana Ribeiro',2,1,1,'Vegetariana'],['Lucas Ferraz',2,2,2],['Aline Costa',2,2,'e'],['Thiago Moura',2,2,'n'],['Bruna Sales',2,1,''],['Fábio Lemos',3,2,2],['Renata Pires',3,2,'e'],['Carlos Vidal',3,1,1],['Denise Rocha',3,2,'']].forEach(([n,g,s,p,d],i)=>{
  const x=newGuest(n,`(11) 5550-01${String(i+10)}`,GROUPS[g],s);S.guests.push(x);if(p==='')return;at=t-5-i%3;invite(x);if(p==='e')return;at=t-1-i%4;
  if(p==='n')return reply(x,'Não vou poder ir');reply(x,'Vou sim');if(x.step=='qty')reply(x,String(p));reply(x,d||'Nenhuma')});
 at=null;S.log.sort((a,b)=>b.d-a.d);S.guests.filter(g=>g.group!=GROUPS[3]).forEach(g=>g.hold=0);seatAll();S.guests.filter(g=>g.group==GROUPS[3]).forEach(g=>g.table=0);migrate()};
let wed=null;
const save=()=>{if(!wed)return;dirty=true;clearTimeout(tmr);tmr=setTimeout(push,600);stat()};
const toast=(m,undo)=>{$('toast').innerHTML=`<span>${esc(m)}</span>${undo?'<button class="x" data-a="undo">Desfazer</button>':''}`;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,7000)};
const act=(fn,m)=>{prev=JSON.stringify(S);const r=fn();save();draw();const x=typeof m=='function'?m(r):m;if(x)toast(x,1)};

const stats=()=>{const s=sum(S.guests,g=>g.seats),y=sum(S.guests,g=>g.status=='sim'?g.going:0),w=sum(S.guests,g=>g.status=='enviado'||g.status=='novo'?g.seats:0);return{s,y,w,n:s-y-w}};
const logs=n=>S.log.slice(0,n).map(l=>`<li class="l"><span>${esc(l.t)}</span><small>${fd(l.d)}</small></li>`).join('')||'<li class="l">Nada por aqui ainda.</li>';
const STG={cot:'Em cotação',neg:'Negociando',con:'Contratado'};
const CATS=['Espaço','Buffet','Fotografia','Filmagem','Decoração','Música','Cerimonial','Celebrante','Bolo e doces','Beleza','Trajes','Transporte','Papelaria','Lembrancinhas','Outros'];
const C=i=>S.costs.find(c=>c.id==i);
const miss=c=>[...(c.stage=='con'?[]:[{k:'con',t:c.stage=='cot'?'Escolher proposta e contratar':'Fechar contrato',d:S.date-110}]),...c.checks.map((x,i)=>({...x,k:'chk',i})),...c.docs.map((x,i)=>({...x,k:'doc',i,t:'Receber '+x.t[0].toLowerCase()+x.t.slice(1)}))].filter(x=>!x.ok).sort((a,b)=>a.d-b.d);
const badge=c=>{const n=miss(c).length,a=apr(c);return a?`<span class="tag apr">${a} para aprovar</span>`:c.stage!='con'?`<span class="tag">${STG[c.stage]}</span>`:n?`<span class="tag enviado">${n==1?'Falta 1':'Faltam '+n}</span>`:'<span class="tag sim">Confirmado</span>'};
const when=d=>`<small class="${d<T()?'late':''}">${d<T()?'Atrasado, ':''}${fd(d)}</small>`;
const supRow=c=>{const m=miss(c);return `<button class="sr" data-a="open" data-i="${c.id}"><span><b>${esc(c.name)}</b><small>${esc(c.cat)}</small></span><span>${badge(c)}</span><span>${m.length?when(m[0].d):'<small>Nada pendente</small>'}</span><b>${R$(total(c))}</b></button>`};
const supHead='<div class="sr hd"><span>Fornecedor</span><span>Situação</span><span>Próximo prazo</span><span>Valor</span></div>';
const late=h=>h<'05:00'?'3'+h:h;
let sel=0,sq='',sf='todos',pf='todos';
const slist=()=>supHead+(S.costs.filter(c=>norm(c.name+' '+c.cat+' '+c.contact).includes(norm(sq))&&(sf=='todos'||(sf=='falta'?miss(c).length:sf=='apr'?apr(c):sf=='ok'?!miss(c).length:c.stage==sf))).map(supRow).join('')||'<p>Nenhum fornecedor encontrado.</p>');
const pends=()=>{const k=stats();return [...S.costs.flatMap(c=>miss(c).map(m=>({...m,c,ty:'forn'}))),...dues().map(p=>({k:'pay',ty:'pag',t:`Pagar ${R$(p.v)}`,d:p.d,c:p.c,i:p.i})),...S.tasks.filter(t=>!t.ok).map(t=>({k:'task',ty:t.o=='casal'?'casal':'tar',t:t.t,d:t.d,i:t.id})),...(k.w?[{k:'gst',ty:'conv',t:`${pl(k.w,'pessoa','pessoas')} sem resposta`,d:S.date-20}]:[])].sort((a,b)=>a.d-b.d)};
const gest=()=>pends().filter(p=>p.ty!='casal'),casal=()=>pends().filter(p=>p.ty=='casal');
const groups=P=>{const t=T();return [['Atrasadas',p=>p.d<t],['Próximos 30 dias',p=>p.d>=t&&p.d<=t+30],['De 31 a 90 dias',p=>p.d>t+30&&p.d<=t+90],['Mais adiante',p=>p.d>t+90]].map(([n,f])=>{const l=P.filter(f);return l.length?`<section><h2>${n}: ${l.length}</h2><ul>${l.map(pRow).join('')}</ul></section>`:''}).join('')||'<p>Nada pendente aqui.</p>'};
const doneL=D=>D.length?`<details><summary>${pl(D.length,'tarefa concluída','tarefas concluídas')}</summary><ul>${D.map(taskRow).join('')}</ul></details>`:'';
const pRow=p=>{const sub=p.c?`${esc(p.c.name)}, ${esc(p.c.cat.toLowerCase())}`:p.k=='gst'?'Convidados':p.ty=='casal'?'':'Tarefa da gestão';
const tx=`<span>${esc(p.k=='chk'?lab(p):p.t)}<small>${sub}</small></span>`;
const act=p.k=='chk'||p.k=='doc'?['chk',`data-i="${p.c.id}" data-k="${p.k}" data-n1="${p.i}"`]:p.k=='task'?['task',`data-i="${p.i}"`]:0;
return `<li class="l">${act?`<label class="ck"><input type="checkbox" id="p-${p.k}-${p.c?.id||0}-${p.i}" data-a="${act[0]}" ${act[1]}>${tx}</label>`:tx}${when(p.d)}${p.k=='pay'&&p.i>=0?`<button data-a="pay" data-i="${p.c.id}" data-k="${p.i}">Paguei</button>`:p.k=='con'?`<button data-a="open" data-i="${p.c.id}">Abrir</button>`:p.k=='gst'?'<a class="btn" href="#whatsapp">Ver</a>':p.k=='task'?`<button class="x" data-a="edtask" data-i="${p.i}" aria-label="Editar ${esc(p.t)}">Editar</button>`:''}</li>`};
const taskRow=t=>`<li class="l"><label class="ck"><input type="checkbox" id="t${t.id}" data-a="task" data-i="${t.id}" checked><span class="done">${esc(t.t)}</span></label></li>`;
const dueRow=p=>`<li class="l"><span><b>${esc(p.c.name)}</b><small class="${p.d<T()?'late':''}">${p.i<0?'Saldo estimado, ':''}${p.d<T()?'venceu':'vence'} em ${fd(p.d)}</small></span><b>${R$(p.v)}</b>${p.i<0?'':`<button data-a="pay" data-i="${p.c.id}" data-k="${p.i}">Paguei</button>`}</li>`;
const supMsg=c=>{const m=miss(c).filter(x=>x.k!='con');return `Oi, ${(c.contact||c.name).split(' ')[0]}! Sobre o casamento de ${S.couple}, em ${fd(S.date,{day:'numeric',month:'long',year:'numeric'})}, ${m.length?`ainda precisamos confirmar:\n${m.map(x=>`- ${x.t}: ${x.k=='chk'&&x.v?`${fv(x)}, confirma?`:x.k=='chk'&&x.kd!='sim'?{hora:'qual horário?',data:'qual data?',num:'qual quantidade?',texto:'pode informar?'}[x.kd]:'pode confirmar?'} (até ${fd(x.d)})`).join('\n')}\nPode me responder por aqui?`:'está tudo confirmado do nosso lado. Mudou algo por aí?'}`};
const waTo=(ph,t)=>{const n=(ph||'').replace(/\D/g,'');return `https://wa.me/${n.length>=10&&!n.includes('5550')?(n.length<12?'55':'')+n:''}?text=${encodeURIComponent(t)}`};
const detail=c=>{const n=miss(c).length,left=total(c)-(c.head?total(c):sum(c.pays,p=>p.v));return `<div class="w"><div><button class="x" data-a="back" style="padding-left:0">Voltar aos fornecedores</button><div class="top"><div><h1>${esc(c.name)}</h1><p class="s">${esc(c.cat)}</p></div><div class="row">${badge(c)}<button class="p" data-a="ext" data-i="${c.id}">Ver tela do fornecedor</button><button data-a="editsup" data-i="${c.id}">Editar dados</button><button class="x" data-a="delcost" data-i="${c.id}">Excluir</button></div></div></div>
<dl class="info"><div><dt>Contato</dt><dd>${esc(c.contact||'Não informado')}</dd></div><div><dt>WhatsApp</dt><dd>${esc(c.phone||'Não informado')}</dd></div><div><dt>Etapa</dt><dd>${STG[c.stage]}</dd></div><div><dt>Chegada no dia</dt><dd>${esc(c.arr||'A definir')}</dd></div><div><dt>Valor</dt><dd>${R$(total(c))}</dd></div><div><dt>Já pago</dt><dd>${R$(paid(c))}</dd></div></dl>
<section><div class="top"><h2>${n?`${n==1?'Falta 1 ponto':`Faltam ${n} pontos`}`:'Tudo confirmado'}</h2><div class="row"><button data-a="sug" data-i="${c.id}">Ver pontos sugeridos</button><button data-a="add" data-k="chk" data-i="${c.id}">Incluir ponto</button></div></div><ul>${c.stage!='con'?`<li class="l"><span>${c.stage=='cot'?'Escolher proposta e contratar':'Fechar contrato'}</span><button data-a="hire" data-i="${c.id}">Marcar como contratado</button></li>`:''}${c.checks.map((x,i)=>[x,i]).sort((a,b)=>a[0].ok-b[0].ok||a[0].d-b[0].d).map(([x,i])=>cRow(c,x,i)+ansBox(c,x,'checks',i)).join('')}</ul></section>
<div class="two"><section><div class="top"><h2>Pagamentos</h2><button data-a="add" data-k="pay" data-i="${c.id}">Incluir parcela</button></div><ul>${c.pays.map((p,i)=>`<li class="l"><label class="ck"><input type="checkbox" id="y${i}" data-a="payt" data-i="${c.id}" data-n1="${i}" ${p.ok?'checked':''}><span>${R$(p.v)}</span></label>${p.ok?'<small>Pago</small>':when(p.d)}<button class="x" data-a="rm" data-i="${c.id}" data-k="pays" data-n1="${i}" aria-label="Remover parcela de ${R$(p.v)}">Remover</button></li>`).join('')}${left>0?`<li class="l"><span>${R$(left)} sem data de pagamento</span></li>`:''}${c.head?`<li class="l"><span>Saldo de ${R$(Math.max(0,total(c)-sum(c.pays,p=>p.v)))}, conforme as confirmações</span></li>`:''}</ul></section>
<section><div class="top"><h2>Documentos</h2><button data-a="add" data-k="doc" data-i="${c.id}">Incluir documento</button></div><ul>${c.docs.map((x,i)=>`<li class="l"><label class="ck"><input type="checkbox" id="d${i}" data-a="chk" data-i="${c.id}" data-k="doc" data-n1="${i}" ${x.ok?'checked':''}><span>${esc(x.t)}</span></label>${x.ok?'<small>Recebido</small>':when(x.d)}<button class="x" data-a="rm" data-i="${c.id}" data-k="docs" data-n1="${i}" aria-label="Remover ${esc(x.t)}">Remover</button></li>${ansBox(c,x,'docs',i)}`).join('')||'<li class="l">Nenhum documento listado.</li>'}</ul></section>
<section>${c.recado?`<h2>Recado do fornecedor</h2><p class="msg">${esc(c.recado)}</p>`:''}<h2>Anotações internas</h2><textarea id="nota" data-note="${c.id}" aria-label="Anotações" placeholder="Combinados, preferências, detalhes da proposta" style="margin-top:10px">${esc(c.notes)}</textarea></section></div>
<section><h2>Mensagem pronta para ${esc((c.contact||c.name).split(' ')[0])}</h2><p class="msg" id="sm">${esc(supMsg(c))}</p><div class="row"><a class="btn p" id="sw" target="_blank" rel="noopener" href="${waTo(c.phone,supMsg(c))}">Abrir no WhatsApp</a><button data-a="copy">Copiar mensagem</button></div></section></div>`};
const V={
inicio(){const k=stats(),d=S.date-T(),P=gest(),K=casal(),n=S.costs.length,ok=S.costs.filter(c=>!miss(c).length).length,f=P.filter(p=>p.ty=='forn').length,tot=sum(S.costs,total),pg=sum(S.costs,paid),kt=S.tasks.filter(t=>t.o=='casal'),kd=kt.filter(t=>t.ok).length,ap=sum(S.costs,apr);
const tile=(h,t,big,v,s)=>`<a class="tile" href="#${h}"><span>${t}</span><b class="big">${big}</b><div class="bar" aria-hidden="true"><i class="yes" style="width:${Math.min(100,v*100||0)}%"></i></div><small>${s}</small></a>`;
return `<div class="w"><div class="top"><div><h1>${esc(S.couple)}</h1><p class="s">${fd(S.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, ${esc(S.place)}</p></div><b class="big">${d>0?`${d==1?'Falta 1 dia':`Faltam ${d} dias`}`:d==0?'É hoje':'Realizado'}</b></div>
<section class="area"><div class="top"><div><h2>Gestão do casamento</h2><p class="s">Fornecedores, pagamentos e convidados</p></div><a href="#tarefas">Ver ${pl(P.length,'pendência','pendências')}</a></div>
${ap&&role!='casal'?`<div class="ans" style="margin:0"><p><b>${pl(ap,'resposta de fornecedor','respostas de fornecedores')} para aprovar</b></p><button class="p" data-a="toapr">Ver respostas</button></div>`:''}
<div class="tiles">${tile('fornecedores','Fornecedores confirmados',`${ok} de ${n}`,ok/n,f?pl(f,'ponto pendente','pontos pendentes'):'Nada pendente')}${tile('gastos','Total previsto',R$(tot),pg/tot,`${R$(pg)} pagos, ${R$(tot-pg)} a pagar`)}${tile('convidados','Presenças confirmadas',`${k.y} de ${k.s}`,k.y/k.s,`${k.w} sem resposta, ${k.n} não vão`)}</div>
<div><h3>Próximos prazos da gestão</h3><ul>${P.slice(0,4).map(p=>`<li class="l"><span>${esc(p.t)}<small>${p.c?esc(p.c.name):p.k=='gst'?'Convidados':'Tarefa da gestão'}</small></span>${when(p.d)}${p.c?`<button class="x" data-a="open" data-i="${p.c.id}" aria-label="Abrir ${esc(p.c.name)}">Abrir</button>`:''}</li>`).join('')||'<li class="l">Nada pendente.</li>'}</ul></div></section>
<section class="area own"><div class="top"><div><h2>Tarefas do casal</h2><p class="s">${kd} de ${kt.length} concluídas</p></div><a href="#casal">Ver todas</a></div><div class="bar" aria-hidden="true"><i class="yes" style="width:${kd/kt.length*100||0}%"></i></div><ul>${K.slice(0,4).map(pRow).join('')||'<li class="l">Nada pendente para vocês.</li>'}</ul></section>${note()}</div>`},
fornecedores(){const c=C(sel);if(c)return detail(c);return `<div class="w"><div class="top"><div><h1>Fornecedores</h1><p class="s">Abra um fornecedor para ver contato, pendências, pagamentos e documentos.</p></div><button class="p" data-a="add" data-k="sup">Incluir fornecedor</button></div><div class="row"><input id="sq" type="search" placeholder="Buscar por nome, categoria ou contato" aria-label="Buscar fornecedor" value="${esc(sq)}" style="flex:1 1 240px;width:auto"><select id="sf" aria-label="Filtrar por situação" style="flex:0 1 220px;width:auto">${Object.entries({todos:'Todas as situações',apr:'Com resposta para aprovar',falta:'Com algo faltando',ok:'Tudo confirmado',...STG}).map(([a,b])=>`<option value="${a}" ${sf==a?'selected':''}>${b}</option>`).join('')}</select></div><div id="sl">${slist()}</div></div>`},
convidados(){const k=stats(),n=S.guests.filter(g=>g.status=='novo').length;return `<div class="w"><div class="top"><div><h1>Convidados</h1><p class="s">${pl(S.guests.length,'convite','convites')} para ${k.s} pessoas</p></div><div class="row">${n?`<button data-a="sendall">Enviar ${pl(n,'convite','convites')}</button>`:''}<button class="p" data-a="edit">Adicionar convidado</button></div></div>
<div class="row"><input id="q" type="search" placeholder="Buscar por nome" aria-label="Buscar por nome" value="${esc(query)}" style="flex:1 1 220px;width:auto"><select id="flt" aria-label="Filtrar por resposta" style="flex:0 1 200px;width:auto"><option value="todos">Todas as respostas</option>${Object.entries(ST).map(([a,b])=>`<option value="${a}" ${filter==a?'selected':''}>${b}</option>`).join('')}</select></div><div id="gl">${glist()}</div>
<section><h2>Restrições para o buffet</h2><ul>${S.guests.filter(g=>g.status=='sim'&&g.diet).map(g=>`<li class="l"><span>${esc(g.name)}</span><b>${esc(g.diet)}</b></li>`).join('')||'<li class="l">Nenhuma informada.</li>'}</ul></section></div>`},
whatsapp(){const g=S.guests.find(x=>x.id==S.chat)||S.guests[0];return `<div class="w"><div class="top"><div><h1>Confirmações no WhatsApp</h1><p class="s">Responda no celular como se fosse o convidado. A lista, o buffet e as mesas mudam na hora.</p></div></div>
<div class="wa"><section><h2>Automações</h2>${AUTO.map(([k,t,d,n,m])=>`<div class="au"><input type="checkbox" role="switch" id="a-${k}" data-a="auto" data-i="${k}" ${S.auto[k].on?'checked':''}><div><label for="a-${k}"><h3>${t}</h3></label><p class="s">${d}</p>${n?`<label class="s"><input class="n" type="number" min="1" max="60" id="n-${k}" data-n="${k}" value="${S.auto[k].n}">${n}</label>`:''}${m?`<details><summary>Editar mensagem</summary><textarea id="m-${m}" data-m="${m}" aria-label="Mensagem: ${t}">${esc(S.tpl[m])}</textarea><small>Campos: {nome} {casal} {data} {hora} {local} {lugares} {mesa}</small></details>`:''}</div></div>`).join('')}
<h2 style="margin-top:28px">Atividade</h2><p class="s">Hoje na simulação: ${fd(T(),{day:'numeric',month:'long',year:'numeric'})}</p><ul>${logs(12)}</ul></section>${g?phone(g):'<p>Adicione um convidado para conversar.</p>'}</div>${note()}</div>`},
gastos(){const tot=sum(S.costs,total),pg=sum(S.costs,paid),b=S.costs.find(c=>c.head),m=Math.max(tot,S.budget,1),nc=sum(S.costs.filter(c=>c.stage!='con'),total);return `<div class="w"><div class="top"><div><h1>Financeiro</h1></div><button class="p" data-a="add" data-k="pay">Incluir parcela</button></div>
<div class="sum"><div class="top"><div><small>Total previsto</small><div class="big">${R$(tot)}</div></div><p>Orçamento de ${R$(S.budget)}<br>${R$(pg)} já pagos${nc?`<br>${R$(nc)} ainda sem contrato`:''}</p></div><div class="bar" role="img" aria-label="Pago ${R$(pg)} de ${R$(tot)}"><i class="yes" style="width:${pg/m*100}%"></i><i class="wait" style="width:${(tot-pg)/m*100}%"></i></div>${b?`<p class="s">O buffet cobra ${R$(b.head)} por pessoa. A conta usa ${heads()} pessoas: confirmadas e ainda sem resposta. Cada recusa reduz o total.</p>`:''}</div>
<div class="two"><section><h2>Por fornecedor</h2><ul>${S.costs.map(c=>`<li class="l"><span><b>${esc(c.name)}</b><small>${esc(c.cat)}, ${R$(paid(c))} pagos</small></span><b>${R$(total(c))}</b><button class="x" data-a="open" data-i="${c.id}" aria-label="Abrir ${esc(c.name)}">Abrir</button></li>`).join('')}</ul></section><section><h2>Parcelas a pagar</h2><ul>${dues().map(dueRow).join('')||'<li class="l">Tudo pago.</li>'}</ul></section></div></div>`},
casal(){const P=casal(),l=S.tasks.filter(t=>t.o=='casal'),D=l.filter(t=>t.ok);return `<div class="w"><div class="top"><div><h1>Tarefas do casal</h1><p class="s">${role=='casal'?'Só o que depende de vocês dois. Fornecedores e pagamentos ficam na gestão.':'O que depende do casal. Você pode incluir e editar, mas só eles marcam como concluído.'}</p></div><button class="p" data-a="add" data-k="task">Incluir tarefa do casal</button></div>
<div><p style="margin-bottom:8px"><b>${D.length} de ${l.length}</b> concluídas</p><div class="bar" aria-hidden="true"><i class="yes" style="width:${D.length/l.length*100||0}%"></i></div></div>${groups(P)}${doneL(D)}</div>`},
tarefas(){const P=gest().filter(p=>pf=='todos'||p.ty==pf);return `<div class="w"><div class="top"><div><h1>Pendências da gestão</h1><p class="s">Fornecedores, pagamentos, convidados e tarefas da organização. As do casal ficam em <a href="#casal">Tarefas do casal</a>.</p></div><div class="row"><select id="pf" aria-label="Tipo de pendência" style="width:auto">${Object.entries({todos:'Todos os tipos',forn:'Fornecedores',pag:'Pagamentos',tar:'Tarefas da gestão',conv:'Convidados'}).map(([a,b])=>`<option value="${a}" ${pf==a?'selected':''}>${b}</option>`).join('')}</select><button class="p" data-a="add" data-k="gtask">Incluir tarefa da gestão</button></div></div>
${groups(P)}${pf=='todos'||pf=='tar'?doneL(S.tasks.filter(t=>t.ok&&t.o!='casal')):''}</div>`},
dia(){const srt=(a,b)=>late(a.h).localeCompare(late(b.h)),hs=S.costs.flatMap(c=>c.checks.filter(x=>x.kd=='hora'&&x.v&&!/chegada/i.test(x.t)).map(x=>({h:x.v,t:`${x.t}: ${c.name}`,c,x,key:`c${c.id}-${norm(x.t)}`}))),
ev=hs.filter(x=>x.x.dy).sort(srt),l=[...S.run.map((r,i)=>({h:r.h,t:r.t,i,del:'delrun',key:`r${r.h}-${norm(r.t)}`})),...hs.filter(x=>!x.x.dy),...S.costs.filter(c=>c.arr).map(c=>({h:c.arr,t:'Chegada: '+c.name,c,key:'a'+c.id}))].sort(srt),
g=S.dck.map((t,i)=>({h:'',t,i,del:'deldck',key:'g-'+norm(t)})),all=[...g,...ev,...l],n=all.filter(x=>S.dok[x.key]?.ok).length,pb=all.filter(x=>S.dok[x.key]?.pb).length,f=S.costs.filter(c=>!c.arr);
const line=x=>{const s=S.dok[x.key]||{};return `<div class="tl ${s.ok?'isok':''}"><label class="ck"><input type="checkbox" id="dk-${esc(x.key.replace(/[^\w-]/g,'_'))}" data-a="dchk" data-key="${esc(x.key)}" ${s.ok?'checked':''} aria-label="Conferir ${esc(x.t)}">${x.h?`<b>${esc(x.h)}</b>`:''}</label><span>${esc(x.t)}${x.c?`<small>${esc(x.x?.who||x.c.contact||'Sem contato')} ${esc(x.c.phone||'')}${x.x?.obs?`. ${esc(x.x.obs)}`:''}</small>`:''}${s.ok?`<small>Conferido às ${esc(s.at)}</small>`:s.pb?`<small class="late">Problema às ${esc(s.at)}: ${esc(s.pb)}</small>`:''}</span><span class="row">${x.x&&!x.x.ok&&!s.ok?'<span class="tag enviado">Horário a confirmar</span>':''}${s.ok?'':`<button class="x" data-a="dpb" data-key="${esc(x.key)}" data-t="${esc(x.t)}">${s.pb?'Editar problema':'Problema'}</button>`}${x.c?`<button class="x" data-a="open" data-i="${x.c.id}">Abrir</button>`:`<button class="x" data-a="${x.del}" data-n1="${x.i}" aria-label="Remover ${esc(x.t)}">Remover</button>`}</span></div>`};
const sec=(t,q)=>{const z=q.filter(x=>df=='todos'||(df=='pb'?S.dok[x.key]?.pb:!S.dok[x.key]?.ok));return z.length?`<section><h2>${t}</h2>${z.map(line).join('')}</section>`:''};
return `<div class="w"><div class="top"><div><h1>Dia da festa</h1><p class="s">Marque cada item quando estiver tudo certo.</p></div><div class="row"><button data-a="add" data-k="dck">Incluir item</button><button class="p" data-a="add" data-k="run">Incluir horário</button></div></div>
<div class="sum"><div class="top"><div class="big">${n} de ${all.length} conferidos</div><b class="${pb?'late':''}">${pb?pl(pb,'problema em aberto','problemas em aberto'):n==all.length&&n?'Tudo certo':'Nenhum problema registrado'}</b></div><div class="bar" aria-hidden="true"><i class="yes" style="width:${n/all.length*100||0}%"></i><i class="wait" style="width:${pb/all.length*100||0}%"></i></div><div class="row"><select id="df" aria-label="O que mostrar" style="width:auto">${[['todos','Mostrar tudo'],['falta','Só o que falta'],['pb','Só problemas']].map(([a,b])=>`<option value="${a}" ${df==a?'selected':''}>${b}</option>`).join('')}</select>${n||pb?'<button class="x" data-a="dzero">Zerar conferência</button>':''}</div></div>
${sec('Conferência geral',g)}${sec('Véspera',ev)}${sec('Roteiro do dia',l)}${df!='todos'&&!all.some(x=>df=='pb'?S.dok[x.key]?.pb:!S.dok[x.key]?.ok)?'<p>Nada para mostrar aqui.</p>':''}
${f.length?`<section><h2>Sem horário de chegada</h2><ul>${f.map(c=>`<li class="l"><span><b>${esc(c.name)}</b><small>${esc(c.cat)}</small></span><button data-a="editsup" data-i="${c.id}">Definir horário</button></li>`).join('')}</ul></section>`:''}</div>`},
mesas(){const f=S.guests.filter(g=>g.status=='sim'&&!g.table);return `<div class="w"><div class="top"><div><h1>Mesas</h1><p class="s">${S.tables} mesas de ${CAP} lugares. Toque em um nome para tirá-lo da mesa.</p></div><div class="row"><button data-a="addtable">Adicionar mesa</button><button class="p" data-a="seat">Distribuir automaticamente</button></div></div>
<section><h2>${f.length?`${pl(f.length,'convite confirmado','convites confirmados')} sem mesa`:'Todos os confirmados têm mesa'}</h2><ul>${f.map(g=>`<li class="l"><span><b>${esc(g.name)}</b><small>${pl(g.going,'pessoa','pessoas')}, ${esc(g.group)}</small></span><select id="s${g.id}" data-s="${g.id}" aria-label="Mesa de ${esc(g.name)}" style="width:auto"><option value="0">Escolher mesa</option>${[...Array(S.tables)].map((_,i)=>used(i+1)+g.going<=CAP?`<option value="${i+1}">Mesa ${i+1} (${CAP-used(i+1)} livres)</option>`:'').join('')}</select></li>`).join('')}</ul></section>
<div class="tabs">${[...Array(S.tables)].map((_,i)=>{const n=i+1,u=used(n);return `<section><svg viewBox="0 0 150 150" role="img" aria-label="Mesa ${n}, ${u} de ${CAP} lugares ocupados">${[...Array(CAP)].map((_,j)=>{const a=j/CAP*6.2832;return `<circle cx="${75+58*Math.sin(a)}" cy="${75-58*Math.cos(a)}" r="12" style="fill:${j<u?'var(--btn)':'var(--bg)'};stroke:var(--line);stroke-width:2"/>`}).join('')}<circle cx="75" cy="75" r="40" style="fill:var(--pink)"/><text x="75" y="86" text-anchor="middle" style="fill:var(--ink);font:600 28px Instrument Sans,sans-serif">${n}</text></svg>${S.guests.filter(g=>g.table==n&&g.status=='sim').map(g=>`<button data-a="unseat" data-i="${g.id}"><span>${esc(g.name)}</span><span>${g.going}</span></button>`).join('')||'<p class="s" style="text-align:center">Mesa vazia</p>'}</section>`}).join('')}</div></div>`}};
const note=()=>`<p class="s">As conversas de WhatsApp ainda são uma simulação: nenhuma mensagem é enviada aos convidados.</p>`;
const glist=()=>S.guests.filter(g=>(filter=='todos'||g.status==filter)&&norm(g.name).includes(norm(query))).map(g=>`<div class="g"><div><b>${esc(g.name)}</b><small>${esc(g.phone)}</small></div><div><small>${esc(g.group)}</small></div><div><span class="tag ${g.status}">${ST[g.status]}</span> <small style="display:inline">${g.status=='sim'?`${g.going} de ${g.seats}`:pl(g.seats,'lugar','lugares')}</small></div><div class="row"><button class="x" data-a="chat" data-i="${g.id}">Conversa</button><button class="x" data-a="edit" data-i="${g.id}">Editar</button></div></div>`).join('')||'<p>Nenhum convidado encontrado.</p>';
const phone=g=>{const q={rsvp:['Vou sim','Não vou poder ir','Onde vai ser?'],qty:[...Array(Math.min(g.seats,8))].map((_,i)=>String(i+1)),diet:['Nenhuma','Vegetariana','Sem glúten','Sem lactose'],done:g.status=='sim'?['Qual é o traje?','Não vou poder ir']:['Vou sim']}[g.step]||[];let d;
return `<aside><label class="f" style="max-width:420px;margin:0 auto 12px">Convidado<select id="who">${S.guests.map(x=>`<option value="${x.id}" ${x==g?'selected':''}>${esc(x.name)} (${ST[x.status].toLowerCase()})</option>`).join('')}</select></label><div class="phone"><div><header><b style="padding:0;font-size:20px">Casamento de ${esc(S.couple)}</b><small>Celular de ${esc(g.name)}</small></header><div class="msgs" id="msgs">${g.msgs.map(m=>`${m.d!=d?`<small>${fd(d=m.d)}</small>`:''}<p class="${m.me?'me':''}">${esc(m.t)}</p>`).join('')||'<small>O convite ainda não foi enviado.</small>'}</div>${g.status=='novo'?`<div class="q"><button class="p" data-a="send" data-i="${g.id}">Enviar convite</button></div>`:`<div class="q">${q.map(t=>`<button data-a="say" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div><form data-f="say"><input id="msg" autocomplete="off" required placeholder="Escreva como convidado" aria-label="Mensagem do convidado"><button class="p">Enviar</button></form>`}</div></div><p class="s" style="max-width:420px;margin:12px auto">Quer ver a mensagem no seu WhatsApp? <a href="https://wa.me/?text=${encodeURIComponent(fill(S.tpl.invite,g))}" target="_blank" rel="noopener" style="color:inherit">Abrir convite para enviar a um contato</a></p></aside>`};
const draw=()=>{const f=document.activeElement?.id;$('nav').innerHTML=Object.entries(VIEWS).filter(([k])=>see(k)).map(([k,v])=>`${k=='casal'?'<h2>Casal</h2>':k=='fornecedores'?'<h2>Gestão do casamento</h2>':''}<a href="#${k}" ${k==view?'aria-current="page"':''}>${v}${k=="tarefas"?`<i>${gest().length}</i>`:k=="casal"?`<i>${casal().length}</i>`:k=="fornecedores"&&role!="casal"&&sum(S.costs,apr)?`<i>${pl(sum(S.costs,apr),'nova','novas')}</i>`:""}</a>`).join('');const vw=role||view=='resposta'?view:'login';document.body.classList.toggle('ext',vw=='resposta'||vw=='login');document.body.classList.toggle('casal',role=='casal');me();app.innerHTML=(role=='casal'&&['fornecedores','gastos','dia'].includes(vw)?`<p class="ro">Somente acompanhamento. Quem atualiza esta parte é ${esc(planner())}, a cerimonialista.</p>`:'')+V[vw]();lock();const m=$('msgs');if(m)m.scrollTop=m.scrollHeight;if(f)$(f)?.focus({preventScroll:true})};
const go=()=>{const h=location.hash.slice(1);view=(VIEWS[h]&&see(h))||(h=='resposta'&&C(S.ext))?h:'inicio';if(view!='fornecedores')sel=0;draw();scrollTo(0,0);const c=document.querySelector('nav [aria-current]');if(c)$('nav').scrollLeft=c.offsetLeft-60};
const open=(title,body,f,i='')=>{$('dlg').innerHTML=`<form data-f="${f}" data-i="${esc(i)}"><h2>${title}</h2>${body}<div class="row"><button class="p">Salvar</button><button type="button" data-a="close">Cancelar</button>${f=='guest'&&i?`<button type="button" class="x" data-a="delguest" data-i="${i}">Excluir</button>`:''}</div></form>`;$('dlg').showModal()};
const fld=(l,id,v='',x='')=>`<label class="f">${l}<input id="${id}" value="${esc(v)}" required ${x}></label>`;
const val=i=>$(i).value.trim(),G=i=>S.guests.find(g=>g.id==i);
const A={
undo(){if(prev){S=JSON.parse(prev);prev=null;save();draw();$('toast').hidden=true}},
close(){$('dlg').close()},

setup(){open('Dados da festa',fld('Casal','f1',S.couple)+fld('Data','f2',iso(S.date),'type="date"')+fld('Horário','f3',S.time)+fld('Local','f4',S.place)+fld('Orçamento (R$)','f5',S.budget,'type="number" min="0"'),'setup')},
edit(b){const g=G(b.dataset.i)||{group:GROUPS[0],seats:2};open(g.id?'Editar convidado':'Novo convidado',fld('Nome','f1',g.name)+fld('WhatsApp','f2',g.phone,'inputmode="tel" placeholder="(11) 5550-0100"')+`<label class="f">Grupo<select id="f3">${GROUPS.map(x=>`<option ${x==g.group?'selected':''}>${x}</option>`).join('')}</select></label>`+fld('Lugares no convite','f4',g.seats,`type="number" min="${Math.max(1,g.going||0)}" max="${CAP}"`),'guest',g.id||'')},
delguest(b){const g=G(b.dataset.i);$('dlg').close();act(()=>S.guests=S.guests.filter(x=>x!=g),`${g.name} saiu da lista.`)},
chat(b){S.chat=+b.dataset.i;save();location.hash='whatsapp'},
send(b){act(()=>invite(G(b.dataset.i)))},
sendall(){act(()=>{const l=S.guests.filter(g=>g.status=='novo');l.forEach(invite);log(`${pl(l.length,'convite enviado','convites enviados')}.`);return l.length},n=>`${pl(n,'convite enviado','convites enviados')} na simulação.`)},
say(b){act(()=>reply(G(S.chat)||S.guests[0],b.dataset.t))},
week(){act(()=>{const y=stats().y;for(let i=0;i<7;i++)day();return stats().y-y},n=>`7 dias simulados. ${n>0?pl(n,'nova presença confirmada','novas presenças confirmadas'):'Nenhuma nova confirmação'}.`)},
auto(b){S.auto[b.dataset.i].on=b.checked?1:0;save()},
task(b){act(()=>{const t=S.tasks.find(t=>t.id==b.dataset.i);t.ok=!t.ok})},
pay(b){act(()=>{const c=S.costs.find(c=>c.id==b.dataset.i);c.pays[b.dataset.k].ok=true;return c.name},n=>`Parcela de ${n} marcada como paga.`)},
cost(){open('Novo gasto',fld('Fornecedor','f1')+fld('Categoria','f2')+fld('Valor (R$)','f3','','type="number" min="1"')+fld('Vencimento','f4',iso(T()+30),'type="date"'),'cost')},
delcost(b){const c=S.costs.find(c=>c.id==b.dataset.i);act(()=>S.costs=S.costs.filter(x=>x!=c),`${c.name} foi excluído.`)},
seat(){act(seatAll,n=>n?`${pl(n,'convite acomodado','convites acomodados')}.`:'Ninguém novo para acomodar.')},
unseat(b){act(()=>G(b.dataset.i).table=0)},
addtable(){act(()=>S.tables++)}};
const F={
say(){const t=val('msg');if(t){act(()=>reply(G(S.chat)||S.guests[0],t));$('msg')?.focus({preventScroll:true})}},
task(){const t=val('nt'),d=un($('nd').value);if(t)act(()=>S.tasks.push({id:Math.max(0,...S.tasks.map(x=>x.id))+1,t,d,ok:false}),'Tarefa adicionada.')},
setup(){const v=[1,2,3,4,5].map(i=>val('f'+i));act(()=>{S.couple=v[0];S.date=un(v[1]);S.time=v[2];S.place=v[3];S.budget=+v[4]},'Dados atualizados.')},
guest(f){const v=[1,2,3,4].map(i=>val('f'+i)),i=f.dataset.i;act(()=>{if(i)Object.assign(G(i),{name:v[0],phone:v[1],group:v[2],seats:+v[3]});else{const g=newGuest(v[0],v[1],v[2],+v[3]);S.guests.push(g);if(S.auto.invite.on){invite(g);log(`Convite enviado para ${g.name}.`)}}},i?'Convidado atualizado.':S.auto.invite.on?'Convidado adicionado e convite enviado na simulação.':'Convidado adicionado.')},
cost(){const v=[1,2,3,4].map(i=>val('f'+i));act(()=>S.costs.push({id:Math.max(0,...S.costs.map(c=>c.id))+1,name:v[0],cat:v[1],total:+v[2],head:0,pays:[{v:+v[2],d:un(v[3]),ok:false}]}),'Gasto adicionado.')}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&can(b))A[b.dataset.a]?.(b)});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;F[f.dataset.f]?.(f);if($('dlg').open)$('dlg').close()});
document.addEventListener('input',e=>{const x=e.target;if(x.id=='q'){query=x.value;$('gl').innerHTML=glist()}if(x.dataset.m){S.tpl[x.dataset.m]=x.value;save()}});
document.addEventListener('change',e=>{const x=e.target;if(x.id=='flt'){filter=x.value;$('gl').innerHTML=glist()}if(x.id=='who'){S.chat=+x.value;save();draw()}if(x.dataset.n){S.auto[x.dataset.n].n=Math.min(60,Math.max(1,+x.value||1));x.value=S.auto[x.dataset.n].n;save()}if(x.dataset.s&&+x.value)act(()=>G(x.dataset.s).table=+x.value)});
const INFO={
'Fazenda Boa Vista':['Paula Viana','con','07:30',[['Horário de acesso para montagem',30],['Plano para chuva',45],['Gerador reserva',30],['Vagas de estacionamento',20]],[['Contrato assinado',0,1],['Alvará do local',60]]],
'Buffet Alecrim':['Renato Alves','con','12:00',[['Data da prova do menu',95],['Bebidas incluídas',60],['Opções para restrições alimentares',30],['Número de garçons',20]],[['Contrato assinado',0,1]]],
'Ateliê Florada':['Lívia Rocha','con','08:00',[['Paleta de cores',80,1],['Arranjos das mesas',60],['Horário de montagem',20]],[['Contrato assinado',0,1],['Projeto da decoração',70]]],
'Vestido e terno':['Dona Alba','con','',[['Última prova',20],['Data de retirada das peças',5]],[]],
'Lume Fotografia':['Caio Brandão','con','13:00',[['Data do ensaio',90],['Prazo de entrega do álbum',60],['Lista de fotos da família',15],['Segundo fotógrafo',100]],[['Contrato assinado',115]]],
'Clara Assessoria':['Clara Nunes','con','08:00',[['Reunião final',15]],[['Contrato assinado',0,1]]],
'Banda Maré':['Davi Reis','con','14:00',[['Repertório da cerimônia',40],['Estrutura de som e energia',45],['Horário da passagem de som',10]],[['Contrato assinado',0,1]]],
'Convites e menus':['Gráfica Papel & Cor','con','',[['Arte dos convites',150,1],['Entrega dos convites',148,1]],[]]};
const MORE=[['Filmagem','Plano Filmes',5200,'Nina Castro','neg','13:00',[['Duração do vídeo final',100],['Uso de drone no local',100]]],['Bolo e doces','Doce Amora',2600,'Júlia Matos','cot','',[['Degustação',100],['Quantidade de doces por pessoa',45]]],['Beleza','Studio Íris',1800,'Íris Campos','con','10:00',[['Teste de cabelo e maquiagem',35],['Quantas madrinhas serão atendidas',40]]],['Transporte','Via Nobre',1200,'Sérgio Pinto','cot','15:45',[['Modelo do carro',60]]],['Celebrante','Marcos Lobo',1500,'Marcos Lobo','neg','15:45',[['Texto da cerimônia',30]]]];
const mig2=()=>{if(S.v>=2)return;const W=S.date,mk=l=>l.map(([t,d,ok])=>({t,d:W-d,ok:!!ok})),demo=S.costs.some(c=>c.name=='Fazenda Boa Vista');
 S.costs.forEach((c,i)=>{const x=INFO[c.name];Object.assign(c,{contact:x?x[0]:'',phone:x?`(11) 5550-02${10+i}`:'',stage:x?x[1]:'con',arr:x?x[2]:'',checks:mk(x?x[3]:[]),docs:mk(x?x[4]:[]),notes:c.name=='Lume Fotografia'?'Pacote de 10 horas com álbum de 30 páginas.':''})});
 if(demo)MORE.forEach(([cat,name,tot,contact,stage,arr,ch],i)=>S.costs.push({id:Math.max(0,...S.costs.map(c=>c.id))+1,cat,name,total:tot,head:0,pays:[],contact,phone:`(11) 5550-02${30+i}`,stage,arr,checks:mk(ch),docs:[],notes:''}));
 S.run=[['16:00','Recepção dos convidados'],['16:30','Cerimônia'],['17:15','Coquetel e fotos'],['18:30','Jantar'],['20:00','Primeira dança e pista'],['22:00','Corte do bolo'],['23:30','Encerramento']].map(([h,t])=>({h,t}));
 S.auto.sup={on:1,n:7};S.v=2};
const TY={sup:'Fornecedor',chk:'Ponto a confirmar com fornecedor',pay:'Parcela ou pagamento',doc:'Documento',task:'Tarefa do casal',gtask:'Tarefa da gestão do casamento',guest:'Convidado',run:'Horário do dia da festa',dck:'Item da checklist do dia da festa'};
const opt=(...a)=>fld(...a).replace(' required','');
const pick=(l,id,o,v)=>`<label class="f">${l}<select id="${id}">${o.map(([a,b])=>`<option value="${esc(a)}" ${a==v?'selected':''}>${esc(b)}</option>`).join('')}</select></label>`;
const supF=(c={})=>fld('Nome','f1',c.name)+pick('Categoria','f2',[...new Set([...CATS,c.cat||'Outros'])].map(x=>[x,x]),c.cat||'Fotografia')+opt('Pessoa de contato','f3',c.contact)+opt('WhatsApp','f4',c.phone,'inputmode="tel"')+fld(c.head?'Valor por pessoa (R$)':'Valor (R$)','f5',c.head||c.total,'type="number" min="0" step="any"')+pick('Etapa','f6',Object.entries(STG),c.stage||'cot')+opt('Chegada no dia','f7',c.arr,'type="time"');
const fields=(k,i)=>{const s=()=>pick('Fornecedor','f1',S.costs.map(c=>[c.id,c.name]),i),d=(id,l='Prazo')=>fld(l,id,iso(addD||T()+14),'type="date"');
return {sup:()=>supF()+'<label class="ck"><input type="checkbox" id="sg" checked><span>Já incluir os pontos sugeridos da categoria</span></label>',chk:()=>s()+chkF(),pay:()=>s()+fld('Valor (R$)','f2','','type="number" min="1" step="any"')+d('f3','Vencimento'),doc:()=>s()+fld('Documento','f2','','placeholder="Contrato, proposta, recibo"')+d('f3','Receber até'),task:()=>fld('Tarefa','f1')+d('f2'),gtask:()=>fld('Tarefa','f1')+d('f2'),guest:()=>fld('Nome','f1')+opt('WhatsApp','f2','','inputmode="tel"')+pick('Grupo','f3',GROUPS.map(x=>[x,x]))+fld('Lugares no convite','f4',2,`type="number" min="1" max="${CAP}"`),dck:()=>fld('O que precisa ser conferido','f1'),run:()=>fld('Horário','f1','','type="time"')+fld('O que acontece','f2')}[k]()};
Object.assign(A,{
add(b){const k=b.dataset.k||(view=='casal'||role=='casal'?'task':view=='fornecedores'&&sel?'chk':'sup'),i=b.dataset.i||sel;if(!S.costs.length&&['chk','pay','doc'].includes(k))return toast('Inclua um fornecedor primeiro.');addD=+b.dataset.d||0;open('Adicionar',pick('O que você quer incluir?','ty',Object.entries(TY).filter(([x])=>(role!='casal'||x=='task'||x=='guest')&&(S.costs.length||!['chk','pay','doc'].includes(x))),k)+`<div id="fs" style="display:grid;gap:14px">${fields(k,i)}</div>`,'add')},
open(b){sel=+b.dataset.i;if(view=='fornecedores'){draw();scrollTo(0,0)}else location.hash='fornecedores'},
back(){sel=0;draw();scrollTo(0,0)},
editsup(b){open('Editar fornecedor',supF(C(b.dataset.i)),'sup',b.dataset.i)},
chk(b){const y=C(b.dataset.i).checks[b.dataset.n1];if(b.dataset.k=='chk'&&!y.ok&&y.kd!='sim'&&!y.v){b.checked=false;const v=$('v'+b.dataset.n1);if(v&&view=='fornecedores')v.focus();else A.edchk(b);return toast(`Preencha ${({hora:'o horário',data:'a data',num:'a quantidade',texto:'a informação'})[y.kd]} antes de confirmar.`)}
act(()=>{const c=C(b.dataset.i),x=c[b.dataset.k=='doc'?'docs':'checks'][b.dataset.n1];x.ok=!x.ok;delete x.rs;if(b.dataset.k=='chk')arrive(c,x);return x},x=>x.ok?`${x.kd?lab(x):x.t}. Confirmado.`:`${x.t}: voltou para pendente.`)},
payt(b){act(()=>{const p=C(b.dataset.i).pays[b.dataset.n1];p.ok=!p.ok})},
rm(b){act(()=>{C(b.dataset.i)[b.dataset.k].splice(b.dataset.n1,1)},'Item removido.')},
hire(b){act(()=>{C(b.dataset.i).stage='con'},'Fornecedor contratado.')},
delrun(b){act(()=>{S.run.splice(b.dataset.n1,1)},'Horário removido.')},
copy(){navigator.clipboard?.writeText($('sm').textContent).then(()=>toast('Mensagem copiada.'),()=>toast('Não foi possível copiar. Selecione o texto da mensagem.'))}});
const supSave=c=>{Object.assign(c,{name:val('f1'),cat:val('f2'),contact:val('f3'),phone:val('f4'),stage:val('f6'),arr:val('f7')});if(c.head)c.head=+val('f5');else c.total=+val('f5')};
Object.assign(F,{
sup(f){act(()=>supSave(C(f.dataset.i)),'Fornecedor atualizado.')},
add(f){const k=val('ty');if(k=='guest')return F.guest(f);act(()=>{
 if(k=='sup'){const c={id:Math.max(0,...S.costs.map(c=>c.id))+1,head:0,pays:[],checks:[],docs:[],notes:''};supSave(c);if($('sg').checked)addSug(c,sug(c.cat));S.costs.push(c)}
 else if(k=='task'||k=='gtask')S.tasks.push({o:k=='task'?'casal':'gestao',id:Math.max(0,...S.tasks.map(x=>x.id))+1,t:val('f1'),d:un(val('f2')),ok:false});
 else if(k=='dck')S.dck.push(val('f1'));
 else if(k=='run')S.run.push({h:val('f1'),t:val('f2')});
 else if(k=='chk')C(val('f1')).checks.push({...chkR(),ok:false});
 else{const c=C(val('f1')),d=un(val('f3'));if(k=='pay'){const v=+val('f2');c.pays.push({v,d,ok:false});if(!c.head)c.total=Math.max(c.total,sum(c.pays,p=>p.v))}else c.docs.push({t:val('f2'),d,ok:false})}},`${TY[k]}: incluído.`)}});
document.addEventListener('input',e=>{const x=e.target;if(x.id=='sq'){sq=x.value;$('sl').innerHTML=slist()}if(x.dataset.note){C(x.dataset.note).notes=x.value;save()}});
document.addEventListener('change',e=>{const x=e.target;if(x.id=='ty')$('fs').innerHTML=fields(x.value,sel);if(x.id=='sf'){sf=x.value;$('sl').innerHTML=slist()}if(x.id=='pf'){pf=x.value;draw()}});
$('nav').addEventListener('click',e=>{if(e.target.closest('a')?.hash=='#fornecedores'&&sel){sel=0;draw()}});
const KD={hora:'Horário',data:'Data',num:'Quantidade',texto:'Texto',sim:'Só confirmar'},IT={hora:'time',data:'date',num:'number',texto:'text'};
const kind=t=>/hor[áa]rio/i.test(t)?'hora':/n[úu]mero|quant|vagas|pessoas/i.test(t)?'num':/^data|[úu]ltima prova|degusta|reuni[ãa]o|teste de/i.test(t)?'data':/gerador|segundo fot|drone|convites/i.test(t)?'sim':'texto';
const fv=x=>!x.v?'':x.kd=='data'?fd(un(x.v),{day:'2-digit',month:'2-digit',year:'numeric'}):x.kd=='hora'&&x.dy?`${x.v} na véspera`:x.v;
const lab=x=>x.t+(fv(x)?`: ${fv(x)}`:'');
const mkc=(t,kd,d,v='',ok=false)=>({t,kd,d:S.date-d,v:String(v),ok:!!ok,dy:0,who:'',obs:''});
const GERAL=[['Horário de chegada','hora',20],['Horário de montagem','hora',20],['Horário de desmontagem','hora',20],['Quantidade de pessoas na equipe','num',20],['Responsável no dia e telefone','texto',15],['Refeições para a equipe','num',15],['Pontos de energia necessários','texto',30]];
const SUG={'Espaço':[['Horário de liberação do espaço','hora',30],['Horário limite do evento','hora',60],['Horário limite de som','hora',60],['Capacidade máxima de pessoas','num',90],['Plano para chuva','texto',45]],Buffet:[['Horário de início do serviço','hora',20],['Número final de convidados','num',10],['Data da prova do menu','data',85],['Número de garçons','num',20],['Bebidas incluídas','texto',60],['Opções para restrições alimentares','texto',30]],Fotografia:[['Horário de saída','hora',20],['Horas de cobertura','num',60],['Data do ensaio','data',90],['Quantidade de fotos entregues','num',60],['Prazo de entrega do álbum','texto',60],['Lista de fotos da família','texto',15]],Filmagem:[['Horário de saída','hora',20],['Duração do vídeo final','texto',60],['Uso de drone autorizado','sim',45],['Prazo de entrega do vídeo','texto',60]],'Decoração':[['Quantidade de arranjos','num',60],['Paleta de cores','texto',80],['Flores escolhidas','texto',60],['Data da visita ao local','data',45]],'Música':[['Horário da passagem de som','hora',15],['Horário de início do show','hora',20],['Horas de apresentação','num',60],['Repertório da cerimônia','texto',40]],Cerimonial:[['Data da reunião final','data',15],['Horário do ensaio','hora',10]],Celebrante:[['Duração da cerimônia em minutos','num',30],['Texto da cerimônia','texto',30]],'Bolo e doces':[['Horário de entrega','hora',20],['Data da degustação','data',90],['Quantidade de doces','num',45],['Sabor do bolo','texto',45]],Beleza:[['Horário de início da noiva','hora',30],['Data do teste','data',35],['Pessoas atendidas','num',40]],Trajes:[['Data da última prova','data',20],['Data de retirada','data',5]],Transporte:[['Horário de embarque','hora',20],['Endereço de embarque','texto',20],['Modelo do carro','texto',60]]};
const sug=cat=>[...(SUG[cat]||[]),...(['Trajes','Papelaria','Lembrancinhas'].includes(cat)?[['Horário de entrega','hora',10]]:GERAL)];
const addSug=(c,l)=>l.forEach(([t,k,d])=>c.checks.some(x=>norm(x.t)==norm(t))||c.checks.push(mkc(t,k,d)));
const mig3=()=>{if(S.v>=3)return;const VAL={'Horário de acesso para montagem':'07:00','Horário de montagem':'08:00','Paleta de cores':'Branco, vinho e laranja','Número de garçons':'6','Vagas de estacionamento':'40'},
 EX={'Ateliê Florada':[['Horário de desmontagem','hora',20],['Quantidade de pessoas na equipe','num',20,5,1],['Quantidade de arranjos','num',60,12]],'Buffet Alecrim':[['Horário de montagem','hora',20,'12:30'],['Horário de início do serviço','hora',20,'17:15']],'Banda Maré':[['Horário de montagem','hora',20,'14:30',1],['Pontos de energia necessários','texto',30]],'Lume Fotografia':[['Horário de saída','hora',20],['Horas de cobertura','num',60,10,1]]};
 S.costs.forEach(c=>{const demo=INFO[c.name]||MORE.some(m=>m[1]==c.name);c.checks.forEach(x=>Object.assign(x,{kd:kind(x.t),v:demo&&VAL[x.t]||'',dy:0,who:'',obs:''}));
  (EX[c.name]||[]).forEach(a=>c.checks.push(mkc(...a)));const m=c.name=='Ateliê Florada'&&c.checks.find(x=>x.t=='Horário de montagem');if(m)Object.assign(m,{who:'Lívia Rocha',obs:'Entrada de carga pelo portão lateral.'})});S.v=3};
const migrate=()=>{mig2();mig3();mig4();mig5();mig6()};
const vF=(k,x={})=>k=='sim'?'':opt({hora:'Horário',data:'Data',num:'Quantidade',texto:'Resposta ou detalhe'}[k],'gv',x.v,`type="${IT[k]}"${k=='num'?' min="0" step="any"':''}`)+(k=='hora'?pick('Quando','gdy',[[0,'No dia da festa'],[1,'Na véspera']],x.dy||0):'');
const chkF=(x={})=>fld('O que precisa ser confirmado','g1',x.t,'placeholder="Horário de montagem"')+pick('Tipo de informação','cty',Object.entries(KD),x.kd||'hora')+`<div id="cv" style="display:grid;gap:14px">${vF(x.kd||'hora',x)}</div>`+fld('Prazo para confirmar','g3',iso(x.d||T()+14),'type="date"')+opt('Responsável','g4',x.who)+opt('Observação (o fornecedor também vê)','g5',x.obs)
;
const chkR=()=>{const kd=val('cty');return {t:val('g1'),kd,v:$('gv')?val('gv'):'',dy:$('gdy')?+val('gdy'):0,d:un(val('g3')),who:val('g4'),obs:val('g5')}};
const arrive=(c,x)=>{if(x.ok&&x.kd=='hora'&&x.v&&!x.dy&&/chegada/i.test(x.t))c.arr=x.v};
const cRow=(c,x,i)=>`<li class="cr"><label class="ck"><input type="checkbox" id="c${i}" data-a="chk" data-i="${c.id}" data-k="chk" data-n1="${i}" ${x.ok?'checked':''}><span>${esc(x.t)}${x.who||x.obs?`<small>${esc([x.who&&'Responsável: '+x.who,x.obs].filter(Boolean).join('. '))}</small>`:''}</span></label><div>${x.ok?`<b>${esc(fv(x)||'Sim')}</b>`:x.kd=='sim'?'<small>Só marcar quando confirmar</small>':`<input id="v${i}" type="${IT[x.kd]}" data-cv="${c.id}" data-n1="${i}" value="${esc(x.v)}" aria-label="${KD[x.kd]} de ${esc(x.t)}" ${x.kd=='texto'?'placeholder="Preencher"':x.kd=='num'?'placeholder="Quantidade" min="0" step="any"':''}>${x.dy?'<small>Na véspera</small>':''}`}</div><div>${x.ok?'<small>Confirmado</small>':when(x.d)}</div><div class="row"><button class="x" data-a="edchk" data-i="${c.id}" data-n1="${i}" aria-label="Editar ${esc(x.t)}">Editar</button><button class="x" data-a="rm" data-i="${c.id}" data-k="checks" data-n1="${i}" aria-label="Remover ${esc(x.t)}">Remover</button></div></li>`;
Object.assign(A,{
edchk(b){const x=C(b.dataset.i).checks[b.dataset.n1];open('Editar ponto',chkF(x)+`<label class="ck"><input type="checkbox" id="gok" ${x.ok||b.dataset.a=='chk'?'checked':''}><span>Já está confirmado</span></label>`,'chk',b.dataset.i+':'+b.dataset.n1)},
sug(b){const c=C(b.dataset.i),l=sug(c.cat).filter(([t])=>!c.checks.some(x=>norm(x.t)==norm(t)));if(!l.length)return toast('Todas as sugestões já estão na lista.');open('Pontos sugeridos',`<p class="s">Desmarque o que não se aplica a ${esc(c.name)}.</p><div>${l.map(([t,k,d],i)=>`<label class="ck"><input type="checkbox" id="u${i}" data-u="${esc(t)}" checked><span>${esc(t)} <small style="display:inline">${KD[k].toLowerCase()}</small></span></label>`).join('')}</div>`,'sug',c.id)}});
Object.assign(F,{
chk(f){const [i,n]=f.dataset.i.split(':'),r=chkR();act(()=>{const c=C(i),x=c.checks[n];Object.assign(x,r,{ok:$('gok').checked});if(x.ok)delete x.rs;if(x.ok
&&x.kd!='sim'&&!x.v)x.ok=false;arrive(c,x)},'Ponto atualizado.')},
sug(f){const on=[...f.querySelectorAll('[data-u]:checked')].map(x=>x.dataset.u);act(()=>{const c=C(f.dataset.i);addSug(c,sug(c.cat).filter(([t])=>on.includes(t)))},`${pl(on.length,'ponto incluído','pontos incluídos')}.`)}});
document.addEventListener('input',e=>{const x=e.target;if(x.dataset.cv){const c=C(x.dataset.cv);c.checks[x.dataset.n1].v=x.value;save();$('sm').textContent=supMsg(c);$('sw').href=waTo(c.phone,supMsg(c))}});
document.addEventListener('change',e=>{if(e.target.id=='cty')$('cv').innerHTML=vF(e.target.value)});
const mig4=()=>{if(S.v>=4)return;S.rd={};const ex=(n,t,v,obs)=>{const x=S.costs.find(c=>c.name==n)?.checks.find(x=>x.t==t);if(x&&!x.ok&&!x.v)x.rs={v,dy:0,obs}};
 ex('Lume Fotografia','Horário de saída','23:30','Posso ficar mais uma hora, se avisarem antes.');ex('Banda Maré','Pontos de energia necessários','4 tomadas de 220 V perto do palco','');S.v=4};
let sent=0;
const rsv=x=>fv({...x,v:x.rs.v,dy:x.rs.dy});
const apr=c=>c.checks.filter(x=>x.rs&&!x.ok).length+c.docs.filter(x=>x.rs&&!x.ok).length;
const aprBtn=(c,k,i)=>`<div class="row"><button class="p" data-a="yes" data-i="${c.id}" data-k="${k}" data-n1="${i}">${k=='docs'?'Recebi':'Aprovar'}</button><button data-a="no" data-i="${c.id}" data-k="${k}" data-n1="${i}">${k=='docs'?'Não recebi':'Pedir outra resposta'}</button></div>`;
const ansBox=(c,x,k,i)=>x.rs&&!x.ok?`<li class="ans"><p><b>${k=='docs'?'O fornecedor informou que já enviou':`${x.v?'Propôs mudar para':'Respondeu'}: ${esc(rsv(x))}`}</b>${x.v&&k!='docs'?`<br><small>Antes: ${esc(fv(x))}</small>`:''}${x.rs.obs?`<br>${esc(x.rs.obs)}`:''}</p>${aprBtn(c,k,i)}</li>`:'';
const rdr=()=>(S.rd??={})[S.ext]??={};
const rIn=(x,i,d)=>`<div class="rin"><label class="f">${{hora:'Horário',data:'Data',num:'Quantidade',texto:'Resposta'}[x.kd]}<input id="r${i}v" type="${IT[x.kd]}" data-rd="${i}" data-f="v" value="${esc(d.v||'')}" ${x.kd=='num'?'min="0" step="any"':''}></label>${x.kd=='hora'?`<label class="f">Quando<select id="r${i}d" data-rd="${i}" data-f="dy"><option value="0">No dia da festa</option><option value="1" ${+(d.dy??x.dy)?'selected':''}>Na véspera</option></select></label>`:''}</div>`;
const rCard=(x,i)=>{const d=rdr()[i]||{},ask=x.kd=='sim'||x.v;
if(x.rs)return `<li class="rc"><h3>${esc(x.t)}</h3><p>Você respondeu: <b>${esc(rsv(x))}</b></p><p class="s">Aguardando aprovação da organização.</p></li>`;
const op=(m,l)=>`<label class="op"><input type="radio" name="r${i}" id="r${i}${m}" data-rm="${i}" value="${m}" ${d.m==m?'checked':''}><span>${l}</span></label>`;
return `<li class="rc"><div><h3>${esc(x.t)}</h3><small>Responder até ${fd(x.d)}${x.obs?`. ${esc(x.obs)}`:''}</small></div>${ask?`${x.v?`<p class="big">${esc(fv(x))}</p>`:''}<div class="ops">${op('ok','Confirmo')}${op('mud',x.kd=='sim'?'Não posso confirmar':'Preciso mudar')}</div>${d.m=='mud'&&x.kd!='sim'?rIn(x,i,d):''}`:rIn(x,i,d)}<label class="f">Comentário${x.kd=='sim'&&d.m=='mud'?'':' (opcional)'}<input id="r${i}o" data-rd="${i}" data-f="obs" value="${esc(d.obs||'')}"></label></li>`};
V.resposta=()=>{const c=C(S.ext),o=c.checks.map((x,i)=>[x,i]).filter(([x])=>!x.ok).sort((a,b)=>!!a[0].rs-!!b[0].rs||a[0].d-b[0].d),ok=c.checks.filter(x=>x.ok),dc=c.docs.map((x,i)=>[x,i]).filter(([x])=>!x.ok),d=rdr(),open=o.filter(([x])=>!x.rs).length+dc.filter(([x])=>!x.rs).length;
return `<div class="proto"><span>Prévia do que ${esc(c.name)} veria pelo link</span><button data-a="unext">Voltar ao painel</button></div>
<div class="rh"><div class="rw"><p>${esc(c.name)}</p><h1>Casamento de ${esc(S.couple)}</h1><p>${fd(S.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, às ${esc(S.time)}<br>${esc(S.place)}</p></div></div>
<div class="rw rb">${sent?`<div class="ans"><p><b>${pl(sent,'resposta enviada','respostas enviadas')}.</b> A organização já recebeu.</p></div>`:''}
<div><h2>${open?`${c.contact?esc(c.contact.split(' ')[0])+', c':'C'}onfirme ${pl(open,'ponto','pontos')}`:o.length||dc.length?'Suas respostas estão com a organização':'Tudo confirmado, obrigado'}</h2>${open?'<p class="s">Você pode responder só uma parte agora e voltar depois.</p>':''}</div>
<form data-f="resp"><ul>${o.map(([x,i])=>rCard(x,i)).join('')}</ul>
${dc.length?`<section><h2>Documentos pedidos</h2><ul>${dc.map(([x,i])=>`<li class="l">${x.rs?`<span>${esc(x.t)}</span><small>Aguardando conferência</small>`:`<label class="ck"><input type="checkbox" id="rd${i}" data-rk="${i}" ${d['d'+i]?'checked':''}><span>${esc(x.t)}<small>Marque se já enviou</small></span></label>`}</li>`).join('')}</ul></section>`:''}
${open?`<label class="f">Algo mais que precisamos saber?<textarea id="rmsg" data-rd="m" data-f="t" style="min-height:80px">${esc(d.m?.t||'')}</textarea></label><button class="p send">Enviar respostas</button>`:''}</form>
${ok.length?`<section><h2>Já confirmado</h2><ul>${ok.map(x=>`<li class="l"><span>${esc(x.t)}</span><b>${esc(fv(x)||'Sim')}</b></li>`).join('')}</ul></section>`:''}</div>`};
Object.assign(A,{
toapr(){sf='apr';location.hash='fornecedores'},
ext(b){S.ext=+b.dataset.i;sent=0;save();location.hash='resposta'},
unext(){sel=S.ext;sent=0;location.hash='fornecedores'},
yes(b){act(()=>{const c=C(b.dataset.i),x=c[b.dataset.k][b.dataset.n1];if(b.dataset.k=='checks'){if(x.kd!='sim'){x.v=x.rs.v;x.dy=x.rs.dy}if(x.rs.obs)x.obs=[x.obs,x.rs.obs].filter(Boolean).join(' ')}x.ok=true;delete x.rs;if(b.dataset.k=='checks')arrive(c,x);return x},x=>`${x.kd?lab(x):x.t}. Confirmado.`)},
no(b){act(()=>{const c=C(b.dataset.i),x=c[b.dataset.k][b.dataset.n1];delete x.rs;log(`Nova resposta pedida a ${c.name}: ${x.t.toLowerCase()}.`)},'O ponto voltou para o fornecedor responder.')}});
F.resp=()=>{const c=C(S.ext),d=rdr();let ok=0,ap=0,falta=0;const todo=[];
c.checks.forEach((x,i)=>{const r=d[i];if(x.ok||x.rs||!r)return;const obs=(r.obs||'').trim(),v=String(r.v||'').trim(),ask=x.kd=='sim'||x.v;
 if(ask&&r.m=='ok'){ok++;todo.push(()=>{x.ok=true;if(obs)x.obs=[x.obs,obs].filter(Boolean).join(' ');arrive(c,x)})}
 else if(x.kd=='sim'&&r.m=='mud'){if(obs){ap++;todo.push(()=>{x.rs={v:'Não pode confirmar',dy:0,obs}})}else falta=falta||`r${i}o`}
 else if((ask&&r.m=='mud')||(!ask&&(v||obs))){if(v){ap++;todo.push(()=>{x.rs={v,dy:+(r.dy??x.dy)||0,obs}})}else falta=falta||`r${i}v`}});
c.docs.forEach((x,i)=>{if(!x.ok&&!x.rs&&d['d'+i]){ap++;todo.push(()=>{x.rs={v:'',obs:''}})}});
const m=(d.m?.t||'').trim();
if(falta){$(falta)?.focus();return toast('Complete este ponto antes de enviar.')}
if(!todo.length&&!m)return toast('Responda pelo menos um ponto antes de enviar.');
sent=todo.length;act(()=>{todo.forEach(f=>f());if(m){c.recado=m;log(`Recado de ${c.name}: “${m}”`)}if(todo.length)log(`${c.name} respondeu ${pl(todo.length,'ponto','pontos')}: ${ok} ${ok==1?'confirmado':'confirmados'} e ${ap} para aprovar.`);S.rd[S.ext]={}},'Respostas enviadas.');scrollTo(0,0)};
document.addEventListener('input',e=>{const x=e.target;if(x.dataset.rd){(rdr()[x.dataset.rd]??={})[x.dataset.f]=x.value;save()}});
document.addEventListener('change',e=>{const x=e.target;if(x.dataset.rm){(rdr()[x.dataset.rm]??={}).m=x.value;save();draw()}if(x.dataset.rk){rdr()['d'+x.dataset.rk]=x.checked;save()}});
const mig5=()=>{if(S.v>=5)return;const g=['Reservar o espaço','Contratar buffet','Contratar fotógrafo','Enviar os convites','Definir a decoração','Fechar o número do buffet','Fechar o mapa de mesas','Confirmar horário com fornecedores'];S.tasks.forEach(t=>t.o=g.includes(t.t)?'gestao':'casal');S.v=5};
const OWN=[['casal','Do casal'],['gestao','Da gestão do casamento']];
A.edtask=b=>{const t=S.tasks.find(t=>t.id==b.dataset.i);open('Editar tarefa',fld('Tarefa','f1',t.t)+fld('Prazo','f2',iso(t.d),'type="date"')+pick('De quem é esta tarefa?','f3',OWN,t.o)+`<button type="button" class="x" data-a="deltask" data-i="${t.id}" style="justify-self:start">Excluir tarefa</button>`,'tsk',t.id)};
A.deltask=b=>{$('dlg').close();act(()=>{S.tasks=S.tasks.filter(t=>t.id!=b.dataset.i)},'Tarefa excluída.')};
F.tsk=f=>{const t=S.tasks.find(t=>t.id==f.dataset.i),o=t.o;act(()=>Object.assign(S.tasks.find(t=>t.id==f.dataset.i),{t:val('f1'),d:un(val('f2')),o:val('f3')}),o==val('f3')?'Tarefa atualizada.':val('f3')=='casal'?'Tarefa passada para o casal.':'Tarefa passada para a gestão.')};

let role='',addD=0,cM=0,cD=0,cF='todos';
const planner=()=>wed?.planner||'Cerimonialista';
const who=()=>ses?.user.name||ses?.user.email||'';
const COUPLE=['inicio','agenda','casal','fornecedores','gastos','convidados','dia'];
const see=k=>k=='presentes'?role=='casal':role!='casal'||COUPLE.includes(k);
const COK=new Set(['undo','close','reset','setup','edit','delguest','deltask','open','back','leave','enter','cday','cmon','ics','unext']);
const can=b=>{const a=b.dataset.a,t=/^(task|edtask)$/.test(a)&&S.tasks.find(t=>t.id==b.dataset.i);
 if(/^z/.test(a)||a=='close')return true;if(!role)return false;
 if(role=='casal')return a=='add'?!b.dataset.k||['task','guest'].includes(b.dataset.k):t?t.o=='casal':COK.has(a);
 return !(a=='task'&&t&&t.o=='casal')};
const lock=()=>{if(!role||view=='resposta')return;app.querySelectorAll('[data-a]').forEach(b=>{if(!can(b))b.type=='checkbox'?b.disabled=true:b.remove()});
 if(role=='casal'){app.querySelectorAll('[data-cv]').forEach(x=>x.disabled=true);app.querySelectorAll('a[href="#tarefas"],a[href="#whatsapp"]').forEach(x=>x.remove());const n=$('nota');if(n){n.previousElementSibling.remove();n.remove()}$('sm')?.closest('section').remove()}};
const watch=new MutationObserver(lock);watch.observe(app,{childList:true,subtree:true});
const me=()=>{$('me').innerHTML=role?`<span><small>${role=='casal'?'Casal':'Cerimonialista'}</small><b>${esc(who())}</b><small id="sv" role="status"></small></span><div class="row">${role=='casal'?'':'<button class="x" data-a="zacc">Acessos</button>'}${role!='casal'||wl.length>1?'<button class="x" data-a="zlist">Casamentos</button>':''}</div><button class="sair" data-a="zout">Sair da conta</button>`:'';stat()};
V.login=()=>`<div class="login"><div><b class="big">Enlace Matrimonial</b><h1>Quem está entrando?</h1><p>Casamento de ${esc(S.couple)}, ${fd(S.date,{day:'numeric',month:'long',year:'numeric'})}</p></div><div class="doors"><button data-a="enter" data-i="casal"><b>Entrar como casal</b><span>${esc(S.couple)}</span><small>Cuida das próprias tarefas e dos convidados. Acompanha fornecedores, valores e o dia da festa.</small></button><button data-a="enter" data-i="cerimonial"><b>Entrar como cerimonialista</b><span>${esc(planner())}</span><small>Gerencia fornecedores, pagamentos, confirmações, mesas e roteiro. Acompanha as tarefas do casal.</small></button></div><p class="s">Demonstração sem senha: serve para mostrar o que cada perfil vê. Na versão real, cada pessoa terá a própria conta protegida.</p></div>`;
const evs=()=>[...pends(),...S.costs.flatMap(c=>c.checks.filter(x=>x.kd=='data'&&x.v).map(x=>({k:'ev',ty:'forn',t:x.t.replace(/^Data d[aeo]s? /,'').replace(/^./,m=>m.toUpperCase())+(x.ok?'':' (a confirmar)'),d:un(x.v),c}))),{k:'ev',ty:'festa',t:'Casamento de '+S.couple,d:S.date}].filter(p=>cF=='todos'||p.ty=='festa'||(cF=='casal')==(p.ty=='casal'));
const ttl=p=>(p.k=='chk'?lab(p):p.t)+(p.c?` - ${p.c.name}`:'');
const ymd=n=>iso(n).replace(/-/g,'');
const gcal=p=>`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(ttl(p))}&dates=${ymd(p.d)}/${ymd(p.d+1)}&details=${encodeURIComponent('Casamento de '+S.couple)}`;
const ics=l=>{const q=t=>t.replace(/[\\;,]/g,'\\$&').replace(/\r?\n/g,'\\n'),st=new Date().toISOString().replace(/[-:]|\.\d+/g,''),fold=s=>{const o=[];let r='',n=0;for(const ch of s){const z=new TextEncoder().encode(ch).length;if(n+z>73){o.push(r);r=' ';n=1}r+=ch;n+=z}o.push(r);return o.join('\r\n')};
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Enlace//Casamento//PT','CALSCALE:GREGORIAN',...l.flatMap(p=>['BEGIN:VEVENT',`UID:${p.k}-${p.c?.id||0}-${norm(p.t).replace(/[^a-z0-9]+/g,'-')}-${p.k=='pay'?p.d:''}@enlace`,`DTSTAMP:${st}`,`DTSTART;VALUE=DATE:${ymd(p.d)}`,`DTEND;VALUE=DATE:${ymd(p.d+1)}`,`SUMMARY:${q(ttl(p))}`,`DESCRIPTION:${q('Casamento de '+S.couple)}`,'END:VEVENT']),'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n'};
V.agenda=()=>{const t=T();if(!cD){cD=t;const x=new Date(t*864e5);cM=x.getUTCFullYear()*12+x.getUTCMonth()}
const y=Math.floor(cM/12),m=cM%12,f=Math.round(Date.UTC(y,m,1)/864e5),e=Math.round(Date.UTC(y,m+1,1)/864e5),s=f-(f+4)%7,N=Math.ceil((e-s)/7)*7,E=evs(),l=E.filter(p=>p.d==cD),D=S.tasks.filter(x=>x.ok&&x.d==cD&&(cF=='todos'||(x.o=='casal')==(cF=='casal'))),cl=p=>p.ty=='festa'?'fe':p.ty=='casal'?'ca':'ge';
return `<div class="w"><div class="top"><div><h1>Calendário</h1><p class="s">Clique em um dia para ver o que precisa ser feito.</p></div><div class="row"><select id="cf" aria-label="O que mostrar" style="width:auto">${[['todos','Casal e gestão'],['casal','Só tarefas do casal'],['gestao','Só gestão']].map(([a,b])=>`<option value="${a}" ${cF==a?'selected':''}>${b}</option>`).join('')}</select><button data-a="ics">Baixar para o Google Agenda</button></div></div>
<div class="cal"><section><div class="top" style="flex-wrap:nowrap"><h2>${fd(f,{month:'long',year:'numeric'}).replace(/^./,x=>x.toUpperCase())}</h2><div class="row" style="flex-wrap:nowrap"><button data-a="cmon" data-i="-1" aria-label="Mês anterior">‹</button><button data-a="cmon" data-i="0">Hoje</button><button data-a="cmon" data-i="1" aria-label="Próximo mês">›</button></div></div>
<div class="grid">${['dom','seg','ter','qua','qui','sex','sáb'].map(x=>`<small>${x}</small>`).join('')}${[...Array(N)].map((_,i)=>{const n=s+i,z=E.filter(p=>p.d==n);return `<button id="k${n}" data-a="cday" data-i="${n}" class="${n<f||n>=e?'out':''} ${n==t?'now':''}" aria-pressed="${n==cD}" aria-label="${fd(n,{day:'numeric',month:'long'})}, ${pl(z.length,'item','itens')}"><b>${new Date(n*864e5).getUTCDate()}</b>${z.slice(0,2).map(p=>`<span class="${cl(p)}">${esc(p.t)}</span>`).join('')}${z.length>2?`<em>mais ${z.length-2}</em>`:''}</button>`}).join('')}</div>
<p class="s keyc"><span class="ca">Casal</span><span class="ge">Gestão</span><span class="fe">Casamento</span></p></section>
<section id="cday"><h2>${fd(cD,{weekday:'long',day:'numeric',month:'long'}).replace(/^./,x=>x.toUpperCase())}</h2>${[['Tarefas do casal',l.filter(p=>p.ty=='casal')],['Gestão do casamento',l.filter(p=>p.ty!='casal')]].map(([h,q])=>q.length?`<h3>${h}</h3><ul>${q.map(p=>pRow(p)+`<li class="gl"><a href="${esc(gcal(p))}" target="_blank" rel="noopener">Pôr no Google Agenda</a></li>`).join('')}</ul>`:'').join('')||(D.length?'':'<p>Nada marcado para este dia.</p>')}${D.length?`<h3>Concluídas</h3><ul>${D.map(taskRow).join('')}</ul>`:''}<button data-a="add" data-k="${role=='casal'?'task':'gtask'}" data-d="${cD}">Incluir tarefa neste dia</button></section></div>
<details><summary>Como levar tudo para o Google Agenda</summary><p>No computador, baixe o arquivo e abra o Google Agenda. Em Configurações, escolha Importar e exportar, selecione o arquivo e confirme. Mudanças feitas aqui depois não atualizam sozinhas o que já foi importado.</p></details></div>`};
Object.assign(A,{

cday(b){cD=+b.dataset.i;const x=new Date(cD*864e5);cM=x.getUTCFullYear()*12+x.getUTCMonth();draw();if(innerWidth<1080)$('cday').scrollIntoView({block:'nearest'})},
cmon(b){const i=+b.dataset.i;if(i)cM+=i;else cD=0;draw()},
async ics(){const l=evs().filter(p=>p.k!='gst');try{const u=URL.createObjectURL(new Blob([ics(l)],{type:'text/calendar'})),x=Object.assign(document.createElement('a'),{href:u,download:'casamento.ics'});x.click();setTimeout(()=>URL.revokeObjectURL(u),5000);toast(`${pl(l.length,'prazo','prazos')} no arquivo. Agora importe no Google Agenda.`)}catch{toast('O arquivo não foi baixado. Tente de novo ou envie item por item.')}}});
document.addEventListener('change',e=>{if(e.target.id=='cf'){cF=e.target.value;draw()}});
let df='todos';
const mig6=()=>{if(S.v>=6)return;S.dok={};S.dck=['Alianças com o responsável','Documentos separados','Mesas e lugares conferidos','Som e microfones testados','Bolo e doces no lugar','Banheiros e iluminação conferidos','Kit de emergência à mão'];S.v=6};
const hm=()=>new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
Object.assign(A,{
dchk(b){act(()=>{const k=b.dataset.key;if(S.dok[k]?.ok)delete S.dok[k];else S.dok[k]={ok:1,at:hm()}})},
dpb(b){const k=b.dataset.key;open('Registrar problema',`<p>${esc(b.dataset.t)}</p>`+opt('O que aconteceu?','f1',S.dok[k]?.pb,'placeholder="Atraso de 20 minutos"')+'<p class="s">Deixe em branco para retirar o problema.</p>','dpb',k)},
deldck(b){act(()=>{S.dck.splice(b.dataset.n1,1)},'Item removido.')},
dzero(){act(()=>{S.dok={}},'Conferência zerada.')}});
F.dpb=f=>{const v=val('f1');act(()=>{if(v)S.dok[f.dataset.i]={pb:v,at:hm()};else delete S.dok[f.dataset.i]},v?'Problema registrado.':'Problema retirado.')};
document.addEventListener('change',e=>{if(e.target.id=='df'){df=e.target.value;draw()}});
// Contas, permissões e gravação no servidor (Supabase). As regras de acesso ficam em banco.sql.
const CFG=window.ENLACE||{},SK='enlace-sessao',IK='enlace-convite',WK='enlace-casamento';
let pres=null,ses=null,wl=[],ver=0,dirty=false,busy=false,fail=false,tmr,scr='carregando',mail='',refreshing=null;
const ls=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch{}return null};
const MSG={invalid_credentials:'E-mail ou senha incorretos.',email_not_confirmed:'Confirme seu e-mail antes de entrar. Procure a mensagem na caixa de entrada ou no spam.',user_already_exists:'Já existe uma conta com este e-mail. Entre ou recupere a senha.',email_exists:'Já existe uma conta com este e-mail. Entre ou recupere a senha.',weak_password:'Escolha uma senha mais forte, com pelo menos 10 caracteres, com letras e números.',same_password:'A nova senha precisa ser diferente da atual.',over_email_send_rate_limit:'Muitos e-mails enviados. Espere alguns minutos e tente de novo.',over_request_rate_limit:'Muitas tentativas. Espere alguns minutos e tente de novo.',email_address_not_authorized:'O envio de e-mails ainda não foi configurado para este endereço.',email_address_invalid:'Confira o e-mail digitado.',signup_disabled:'O cadastro está fechado no momento.',sem_acesso:'Você não tem mais acesso a este casamento.',convite_invalido:'Este convite venceu ou já foi usado. Peça um novo à cerimonialista.',limite:'Limite atingido. Fale com o suporte.',dados_invalidos:'Não foi possível salvar estes dados.'};
const err=(m,k)=>Object.assign(Error(m),{k});
const call=async(path,method,body,token)=>{let r;
 try{r=await fetch(CFG.url.replace(/\/$/,'')+path,{method,cache:'no-store',headers:{apikey:CFG.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined})}catch{throw err('Sem conexão. Confira a internet e tente de novo.','rede')}
 const j=await r.json().catch(()=>null);if(r.ok)return j;
 const k=[j?.error_code,j?.message].find(x=>MSG[x]);throw err(MSG[k]||'Algo deu errado. Tente de novo em instantes.',k||(r.status==401?'sessao':r.status<500?'recusado':'servidor'))};
const setSes=s=>{const u=s.user||ses?.user||{};ses={access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(+s.expires_in||3600),user:{id:u.id,email:u.email,name:u.user_metadata?.name||u.name||''}};ls(SK,JSON.stringify(ses))};
const drop=()=>{ses=null;ls(SK,null);closeW();scr='entrar'};
const fresh=async()=>{if(!ses)throw err('Entre na sua conta para continuar.','sessao');if(ses.expires_at-60>Date.now()/1000)return;
 return refreshing??=(async()=>{try{const o=JSON.parse(ls(SK)||'null');if(o&&o.user.id==ses.user.id&&o.expires_at-60>Date.now()/1000){ses=o;return}
  setSes(await call('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:ses.refresh_token}))}
  catch(e){if(!['rede','servidor','over_request_rate_limit'].includes(e.k)){drop();draw();throw err('Sua sessão terminou. Entre de novo.','sessao')}throw e}finally{refreshing=null}})()};
const auth=async(path,method,body)=>{await fresh();return call(path,method,body,ses.access_token)};
const rpc=(fn,body={})=>auth('/rest/v1/rpc/'+fn,'POST',body);
const here=()=>location.origin+location.pathname;

// Dados vindos de outra pessoa: números continuam números e situações só as conhecidas.
const clean=d=>{const n=(o,...k)=>k.forEach(x=>o[x]=+o[x]||0),A=x=>Array.isArray(x)?x:[];n(d,'off','next','date','budget','tables','chat');d.off=0;d.tables=Math.min(d.tables,200);
 d.guests=A(d.guests);d.guests.forEach(g=>{n(g,'id','seats','going','table','last','rem');g.name=String(g.name||'Sem nome');g.phone=String(g.phone||'');if(!ST[g.status])g.status='novo';g.msgs=A(g.msgs);g.msgs.forEach(m=>n(m,'d'))});
 d.tasks=A(d.tasks);d.tasks.forEach(t=>{n(t,'id','d');t.o=t.o=='casal'?'casal':'gestao';t.t=String(t.t||'');t.ok=!!t.ok});d.log=A(d.log);d.log.forEach(l=>n(l,'d'));return d};
const stat=()=>{const x=$('sv');if(x)x.textContent=fail?'Não salvo, tentando de novo':dirty||busy?'Salvando':'Tudo salvo'};
const closeW=()=>{clearTimeout(tmr);wed=null;pres=null;role='';ver=0;dirty=false;fail=false;prev=null;sel=0;$('toast').hidden=true;if($('dlg').open)$('dlg').close();seed()};
const toList=async m=>{closeW();ls(WK,null);await list(true);if(m)toast(m)};
const push=async()=>{clearTimeout(tmr);if(busy||!dirty||!wed)return;const id=wed.id;busy=true;dirty=false;stat();let again=false;
 try{const r=await rpc('save_wedding',{p_id:id,p_version:ver,p_data:S});if(wed?.id!=id)return;fail=false;
  if(r.ok){ver=r.version;again=dirty}else{dirty=false;await pull(true);toast('Outra pessoa mudou os dados ao mesmo tempo. Sua última alteração não foi salva: confira e refaça.')}}
 catch(e){if(wed?.id!=id)return;if(['sem_acesso'].includes(e.k)){await toList(e.message);return}if(e.k=='sessao')return toast(e.message);dirty=true;if(e.k=='dados_invalidos'||e.k=='recusado'){dirty=false;await pull(true).catch(()=>{});toast('Não foi possível salvar a última alteração.');return}fail=true;toast(e.message);tmr=setTimeout(push,8000)}
 finally{busy=false;stat();if(again)push()}};
const pull=async force=>{if(!wed)return;const id=wed.id,off=()=>!force&&(dirty||busy||$('dlg').open||document.hidden);if(off())return;
 const r=await rpc('get_wedding',{p_id:id,p_known:force?0:ver});if(wed?.id!=id||off()||!r.data)return;
 S=clean(r.data);migrate();ver=r.version;role=r.role;wed.planner=r.planner;prev=null;if(sel&&!C(sel))sel=0;draw()};
const openW=async id=>{scr='carregando';draw();const r=await rpc('get_wedding',{p_id:id});S=clean(r.data);migrate();ver=r.version;role=r.role;wed={id,planner:r.planner};cF=role=='casal'?'casal':'todos';cD=0;sel=0;ls(WK,id);go()};
const list=async stay=>{scr='carregando';draw();wl=await rpc('my_weddings');const last=ls(WK),x=wl.find(w=>w.id==last)||(wl.length==1?wl[0]:0);if(x&&!stay)return openW(x.id);scr=wl.length?'lista':'novo';draw()};
const enter=async()=>{if(ls(IK)){scr='convite';return draw()}await list()};
// Mostra erro na própria tela e evita envio duplo.
const run=async(f,fn)=>{const b=f?.querySelector('button.p');if(b?.disabled)return;if(b)b.disabled=true;try{await fn()}catch(e){if(scr=='carregando')scr=ses?'lista':'entrar';if(!f?.isConnected)draw();const x=$('ze');if(x&&!role){x.textContent=e.message;x.hidden=false}else toast(e.message)}finally{if(b)b.disabled=false}};

const box=(h,p,body)=>`<div class="login narrow"><div>${/^(entrar|criar|esqueci|confira)$/.test(scr)?`<button type="button" class="volta" data-a="zgo" data-i="capa">Voltar ao início</button>`:''}<b class="big">Enlace Matrimonial</b><h1>${h}</h1>${p?`<p>${p}</p>`:''}</div><p id="ze" class="zerr" role="alert" hidden></p>${body}</div>`;
const em=()=>fld('E-mail','zm',mail,'type="email" autocomplete="email"');
const lk=(s,t)=>`<button type="button" class="x" data-a="zgo" data-i="${s}">${t}</button>`;
const pw=(l,x)=>`<div class="pw">${fld(l,'zp','','type="password" '+x)}<button type="button" class="x" data-a="zver" aria-controls="zp">Mostrar senha</button></div>`;
// A senha volta a ficar oculta ao enviar.
const mostra=on=>{const i=$('zp'),b=document.querySelector('[data-a=zver]');if(!i||!b)return;i.type=on?'text':'password';b.textContent=on?'Ocultar senha':'Mostrar senha'};
document.addEventListener('submit',()=>mostra(false),true);
const SCR={
capa:()=>'',
carregando:()=>box('Carregando','',''),
semcfg:()=>box('Falta ligar o banco de dados','Preencha o arquivo config.js com o endereço e a chave pública do projeto no Supabase.',''),
entrar:()=>box('Entrar',ls(IK)?'Você recebeu um convite. Entre ou crie sua conta para aceitar.':'Gestão do casamento em um só lugar.',`<form data-f="zin">${em()}${pw('Senha','autocomplete="current-password"')}<button class="p">Entrar</button></form><div class="row">${lk('criar','Criar conta')}${lk('esqueci','Esqueci a senha')}</div>`),
criar:()=>box('Criar conta',ls(IK)?'Depois de criar a conta, você aceita o convite do casamento.':'Para cerimonialistas. Se você é do casal, peça o link de convite à sua cerimonialista.',`<form data-f="zup">${fld('Seu nome','zn','','autocomplete="name" maxlength="80"')}${em()}${pw('Senha','autocomplete="new-password" minlength="10"')}<p class="s">Use pelo menos 10 caracteres, com letras e números.</p><button class="p">Criar conta</button></form><div class="row">${lk('entrar','Já tenho conta')}</div>`),
esqueci:()=>box('Recuperar senha','Enviaremos um link para você criar outra senha.',`<form data-f="zre">${em()}<button class="p">Enviar link</button></form><div class="row">${lk('entrar','Voltar')}</div>`),
confira:()=>box('Confira seu e-mail',`Se o endereço ${esc(mail)} estiver certo, você receberá um link em instantes. Olhe também o spam.`,`<div class="row">${lk('entrar','Voltar para entrar')}</div>`),
senha:()=>box('Criar nova senha','',`<form data-f="zpw">${pw('Nova senha','autocomplete="new-password" minlength="10"')}<button class="p">Salvar senha</button></form>`),
convite:()=>box('Aceitar convite',`Você está na conta ${esc(ses?.user.email)} e vai entrar como casal.`,`<form data-f="zac">${fld('Seu nome','zn',ses?.user.name,'maxlength="80"')}<button class="p">Aceitar convite</button></form><div class="row"><button class="x" data-a="znoinv">Agora não</button><button class="x" data-a="zout">Usar outra conta</button></div>`),
lista:()=>box('Seus casamentos','',`<ul>${wl.map(w=>`<li class="l"><span><b>${esc(w.couple)}</b><small>${fd(+w.date||0,{day:'numeric',month:'long',year:'numeric'})}, ${w.role=='casal'?'você é do casal':'você é cerimonialista'}</small></span><button data-a="zopen" data-i="${esc(w.id)}">Abrir</button></li>`).join('')||'<li class="l">Nenhum casamento ainda.</li>'}</ul><div class="row"><button class="p" data-a="zgo" data-i="novo">Novo casamento</button><button data-a="zout">Sair da conta</button></div>`),
novo:()=>box('Novo casamento','Você será a cerimonialista e poderá convidar o casal em seguida.',`<form data-f="znw">${fld('Nomes do casal','z1','','placeholder="Ana e João" maxlength="120"')}${fld('Data','z2','',`type="date" min="${iso(real())}"`)}${fld('Horário da cerimônia','z3','16h30')}${fld('Local','z4')}${fld('Orçamento (R$)','z5','','type="number" min="0"')}<button class="p">Criar casamento</button></form><div class="row">${wl.length?lk('lista','Voltar'):''}<button data-a="zout">Sair da conta</button></div>`)};
V.login=()=>{document.body.classList.toggle('fora',scr=='capa');document.documentElement.classList.remove('dentro');return SCR[scr]()};
const blank=(couple,date,time,place,budget)=>{seed();const W=S.date,t=real();S.tasks.forEach(x=>{x.d=Math.max(t+7,date-(W-x.d));x.ok=false});for(const k in S.auto)S.auto[k].on=0;
 Object.assign(S,{couple,date,time,place,budget,guests:[],costs:[],log:[],next:1,chat:0,rd:{},dok:{}});const d=S;seed();return d};
Object.assign(F,{
zin:f=>run(f,async()=>{mail=val('zm');setSes(await call('/auth/v1/token?grant_type=password','POST',{email:mail,password:$('zp').value}));await enter()}),
zup:f=>run(f,async()=>{mail=val('zm');const r=await call('/auth/v1/signup?redirect_to='+encodeURIComponent(here()),'POST',{email:mail,password:$('zp').value,data:{name:val('zn')}});if(r?.access_token){setSes(r);return enter()}scr='confira';draw()}),
zre:f=>run(f,async()=>{mail=val('zm');await call('/auth/v1/recover?redirect_to='+encodeURIComponent(here()),'POST',{email:mail});scr='confira';draw()}),
zpw:f=>run(f,async()=>{await auth('/auth/v1/user','PUT',{password:$('zp').value});await enter();toast('Senha atualizada.')}),
zac:f=>run(f,async()=>{const n=val('zn');try{const id=await rpc('accept_invite',{p_token:ls(IK),p_name:n});ls(IK,null);await openW(id)}catch(e){if(e.k=='convite_invalido'){ls(IK,null);await list(true)}throw e}}),
znw:f=>run(f,async()=>{const d=blank(val('z1'),un(val('z2')),val('z3'),val('z4'),+val('z5'));await openW(await rpc('create_wedding',{p_name:ses.user.name,p_data:d}))})});
const flush=async()=>{for(let i=0;i<40&&(dirty||busy);i++){if(!busy)await push();if(fail)break;await new Promise(r=>setTimeout(r,150))}if(dirty||busy)throw err('Há uma alteração ainda não salva. Confira a internet antes de sair.')};
const acc=async link=>{const l=await rpc('list_members',{p_id:wed.id});$('dlg').innerHTML=`<div style="display:grid;gap:16px"><h2>Quem tem acesso</h2><ul>${l.map(m=>`<li class="l"><span><b>${esc(m.name)}</b><small>${m.role=='casal'?'Casal':'Cerimonialista'}</small></span>${m.role=='casal'?`<button class="x" data-a="zrm" data-i="${esc(m.id)}">Remover acesso</button>`:''}</li>`).join('')}</ul>${link?`<label class="f">Link do convite<input id="zl" readonly value="${esc(link)}"></label><p class="s">Vale 7 dias e serve para uma pessoa. Quem abrir o link entra no casamento, então envie só ao casal.</p><div class="row"><button class="p" data-a="zcopy">Copiar link</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`Acompanhe a organização do casamento por aqui: ${link}`)}">Enviar no WhatsApp</a></div>`:'<p class="s">Cada pessoa do casal usa a própria conta. Crie um convite para cada uma.</p><button class="p" data-a="zinv">Criar convite para o casal</button>'}<button data-a="close">Fechar</button></div>`;if(!$('dlg').open)$('dlg').showModal()};
Object.assign(A,{
zver(){mostra($('zp').type=='password')},
zgo(b){if($('zm'))mail=val('zm');scr=b.dataset.i;draw();scrollTo(0,0)},
zopen:b=>run(null,()=>openW(b.dataset.i)),
zout:()=>run(null,async()=>{if(wed)await flush();const t=ses?.access_token;if(t)await call('/auth/v1/logout?scope=local','POST',null,t).catch(()=>{});ls(WK,null);drop();scr=ls(IK)?'entrar':'capa';wl=[];mail='';history.replaceState(null,'',location.pathname);draw();scrollTo(0,0)}),
znoinv:()=>run(null,async()=>{ls(IK,null);await list()}),
zlist:()=>run(null,async()=>{await flush();await toList()}),
zacc:()=>run(null,()=>acc()),
zinv:()=>run(null,async()=>acc(here()+'#convite='+await rpc('create_invite',{p_id:wed.id}))),
zrm:b=>run(null,async()=>{await rpc('remove_member',{p_id:wed.id,p_user:b.dataset.i});await acc();toast('Acesso removido.')}),
zcopy(){const x=$('zl');x.select();navigator.clipboard?.writeText(x.value).then(()=>{$('dlg').querySelector('[data-a=zcopy]').textContent='Link copiado'},()=>{})}});
addEventListener('beforeunload',e=>{if(dirty||busy)e.preventDefault()});
const poll=()=>pull().catch(e=>{if(e.k=='sem_acesso')toList(e.message).catch(()=>{});else if(e.k=='sessao')toast(e.message)});
// Sair em uma aba encerra as outras abas abertas no mesmo navegador.
addEventListener('storage',e=>{if(ses&&(e.key==SK||e.key===null)&&!ls(SK)){$('dlg').close();drop();scr='capa';wl=[];mail='';history.replaceState(null,'',location.pathname);draw();scrollTo(0,0)}});
setInterval(poll,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});
// Lê os links que chegam por e-mail (#access_token) e por convite (#convite).
const fromHash=()=>{const h=new URLSearchParams(location.hash.slice(1)),c=h.get('convite'),t=h.get('access_token'),bad=h.get('error_code')||h.get('error');if(c||t||bad)history.replaceState(null,'',location.pathname);if(c&&/^[0-9a-f]{64}$/.test(c))ls(IK,c);return{c,t,bad,r:h.get('refresh_token'),x:+h.get('expires_in'),type:h.get('type')}};
const boot=async h=>{if(h.t){const u=await call('/auth/v1/user','GET',null,h.t);setSes({access_token:h.t,refresh_token:h.r,expires_in:h.x,user:u});if(h.type=='recovery'){scr='senha';return draw()}}
 else ses=JSON.parse(ls(SK)||'null');
 if(!ses){scr=h.bad||ls(IK)?'entrar':'capa';draw();if(h.bad)throw err('Este link venceu ou já foi usado. Peça outro.');return}await enter()};
addEventListener('hashchange',()=>{const h=fromHash();if(h.c)return run(null,async()=>{if(wed){await flush();closeW()}if(ses)await enter();else{scr='entrar';draw()}});if(h.t||h.bad)return run(null,async()=>{if(wed){await flush();closeW()}scr='carregando';draw();await boot(h)});go()});
// Lista de presentes: só no acesso do casal, gravada à parte (get_gifts e save_gifts em banco.sql).
const PST={livre:'Disponível',reservado:'Reservado',recebido:'Recebido'},ADR=[['nome','Nome de quem recebe','name'],['cep','CEP','postal-code'],['rua','Rua ou avenida','address-line1'],['num','Número','off'],['comp','Complemento','address-line2'],['bairro','Bairro','address-level3'],['cidade','Cidade','address-level2'],['uf','Estado','address-level1'],['obs','Orientação para a entrega','off']];
let prBusy=false;
const prUrl=u=>{u=String(u||'').trim();if(!u)return '';if(!/^[a-z][a-z\d+.-]*:/i.test(u))u='https://'+u;try{const x=new URL(u);return /^https?:$/.test(x.protocol)&&x.hostname.includes('.')?x.href:null}catch{return null}};
const prV=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:v%1?2:0});
const prClean=d=>{const t=(x,n)=>String(x??'').slice(0,n),a=d?.addr||{};return{items:(Array.isArray(d?.items)?d.items:[]).map(x=>({id:t(x.id,40),n:t(x.n,120)||'Presente',u:prUrl(x.u)||'',v:Math.max(0,+x.v||0),s:PST[x.s]?x.s:'livre',by:t(x.by,80)})),addr:Object.fromEntries(ADR.map(([k])=>[k,t(a[k],200)])),inc:!!d?.inc}};
const prLoad=async()=>{if(role!='casal'||!wed||prBusy)return;const id=wed.id;prBusy=true;try{const r=await rpc('get_gifts',{p_id:id});if(wed?.id==id)pres={id,v:r.version,d:prClean(r.data)}}catch(e){if(wed?.id==id&&!pres)pres={id,err:e.message}}finally{prBusy=false}if(wed?.id==id&&view=='presentes'&&!$('dlg').open)draw()};
// Grava e só então mostra. Se falhar, "volta" reabre o formulário com o que foi digitado.
const prSave=async(fn,ok,volta)=>{if(role!='casal'||!pres?.d)return;const id=wed.id,d=structuredClone(pres.d);fn(d);
 try{const r=await rpc('save_gifts',{p_id:id,p_version:pres.v,p_data:d});if(wed?.id!=id)return;if(r.ok){pres={id,v:r.version,d};draw();if(ok)toast(ok)}else{await prLoad();const m='A lista foi mudada em outro aparelho. Confira e salve de novo.';volta?volta(m):toast(m)}}
 catch(e){if(wed?.id==id&&role=='casal'&&volta)volta(e.message);else toast(e.message)}};
const prOpt=(l,id,v,x='')=>`<label class="f">${l}<input id="${id}" value="${esc(v)}" ${x}></label>`;
const prMsg=m=>m?`<p class="zerr" role="alert">${esc(m)}</p>`:'';
const prItem=(x={},m)=>open(x.id?'Editar presente':'Adicionar presente',prMsg(m)+prOpt('Nome do presente','p1',x.n||'','required maxlength="120" placeholder="Jogo de panelas"')+prOpt('Link da loja','p2',x.u||'','inputmode="url" maxlength="2000" placeholder="Cole aqui o endereço do produto"')+prOpt('Valor aproximado (R$), se quiser','p3',x.v||'','type="number" min="0" step="0.01"')+`<label class="f">Situação<select id="p4">${Object.entries(PST).map(([k,t])=>`<option value="${k}" ${k==(x.s||'livre')?'selected':''}>${t}</option>`).join('')}</select></label>`+prOpt('Quem vai dar, se já souber','p5',x.by||'','maxlength="80"')+(x.id?`<button type="button" class="x" data-a="zprdel" data-i="${esc(x.id)}" style="justify-self:start">Excluir presente</button>`:''),'zpr',x.id||'');
const prAddr=(a,m)=>open('Endereço de entrega',prMsg(m)+`<p class="s">Só o casal vê este endereço. Ele só vai para outras pessoas se vocês o incluírem na mensagem.</p>`+ADR.map(([k,l,c])=>prOpt(l,'e_'+k,a[k]||'',`maxlength="200" autocomplete="${c}" ${k=='cep'?'inputmode="numeric"':''}`)).join(''),'zpra');
const prLin=a=>[a.nome,[a.rua,a.num,a.comp].filter(Boolean).join(', '),[a.bairro,[a.cidade,a.uf].filter(Boolean).join(' - ')].filter(Boolean).join(', '),a.cep&&'CEP '+a.cep,a.obs].filter(Boolean);
const prTxt=()=>{const d=pres.d,l=d.items.filter(x=>x.s=='livre'),a=prLin(d.addr);return `Lista de presentes de ${S.couple}\n\n${l.map(x=>`• ${x.n}${x.v?` (${prV(x.v)})`:''}${x.u?'\n'+x.u:''}`).join('\n\n')}${d.inc&&a.length?`\n\nEndereço para entrega:\n${a.join('\n')}`:''}`};
V.presentes=()=>{if(!pres||pres.id!=wed?.id){setTimeout(prLoad);return '<div class="w"><h1>Lista de presentes</h1><p>Carregando</p></div>'}
 if(pres.err)return `<div class="w"><h1>Lista de presentes</h1><p>${esc(pres.err)}</p><div class="row"><button data-a="zprre">Tentar de novo</button></div></div>`;
 const {items,addr,inc}=pres.d,a=prLin(addr),n=k=>items.filter(x=>x.s==k).length,livre=n('livre');
 return `<div class="w"><div class="top"><div><h1>Lista de presentes</h1><p class="s">Só o casal vê esta página. A cerimonialista não tem acesso à lista nem ao endereço.</p></div><button class="p" data-a="zpradd">Adicionar presente</button></div>
<div class="two"><section><h2>Presentes</h2>${items.length?`<p class="s">${livre} ${livre==1?'disponível':'disponíveis'}, ${n('reservado')} ${n('reservado')==1?'reservado':'reservados'}, ${n('recebido')} ${n('recebido')==1?'recebido':'recebidos'}</p>`:''}<ul>${items.map(x=>`<li class="l pr"><span><b>${esc(x.n)}</b><small>${[x.v?prV(x.v):'',x.by?'De '+esc(x.by):''].filter(Boolean).join(', ')}</small>${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener noreferrer">Ver em ${esc(new URL(x.u).hostname.replace(/^www\./,''))}</a>`:'<small>Sem link</small>'}</span><span class="tag ${x.s=='recebido'?'sim':x.s=='reservado'?'enviado':''}">${PST[x.s]}</span><button class="x" data-a="zpred" data-i="${esc(x.id)}" aria-label="Editar ${esc(x.n)}">Editar</button></li>`).join('')||'<li class="l">Comecem pelo primeiro presente. Vocês podem colar o link de qualquer loja.</li>'}</ul></section>
<section class="prl"><div class="area own"><div class="top"><h2>Endereço de entrega</h2><button data-a="zprad">${a.length?'Alterar':'Incluir endereço'}</button></div>${a.length?`<p>${a.map(esc).join('<br>')}</p>`:'<p>Informem onde os presentes devem ser entregues.</p>'}</div>
<div class="area"><h2>Enviar aos convidados</h2>${livre?`<label class="ck"><input type="checkbox" data-a="zprinc" ${inc?'checked':''} ${a.length?'':'disabled'}><span>Incluir o endereço na mensagem<small>${a.length?'Marque só se for enviar para pessoas de confiança.':'Informe o endereço primeiro.'}</small></span></label><p class="msg" id="prm">${esc(prTxt())}</p><div class="row"><button class="p" data-a="zprcp">Copiar mensagem</button><a class="btn" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(prTxt())}">Enviar no WhatsApp</a></div>`:'<p>Os presentes disponíveis aparecem aqui em uma mensagem pronta para enviar.</p>'}</div></section></div></div>`};
Object.assign(F,{
zpr(f){const id=f.dataset.i,u=prUrl(val('p2')),x={id,n:val('p1'),u:u||val('p2'),v:Math.max(0,+val('p3')||0),s:val('p4'),by:val('p5')},volta=m=>prItem(x,m);
 if(u===null)return setTimeout(()=>volta('Confira o link. Ele deve ser o endereço de um site.'));
 prSave(d=>{const i=d.items.findIndex(y=>y.id==id);if(i<0)d.items.push({...x,id:crypto.randomUUID()});else d.items[i]=x},id?'Presente atualizado.':'Presente adicionado.',volta)},
zpra(){const a=Object.fromEntries(ADR.map(([k])=>[k,val('e_'+k)]));prSave(d=>{d.addr=a;if(!prLin(a).length)d.inc=false},'Endereço salvo.',m=>prAddr(a,m))}});
Object.assign(A,{
zpradd(){if(role=='casal')prItem()},zpred(b){const x=pres?.d.items.find(x=>x.id==b.dataset.i);if(x)prItem(x)},
zprdel(b){$('dlg').close();prSave(d=>{d.items=d.items.filter(x=>x.id!=b.dataset.i)},'Presente excluído.')},
zprad(){if(role=='casal'&&pres?.d)prAddr(pres.d.addr)},zprinc(b){prSave(d=>{d.inc=b.checked})},
zprre(){pres=null;draw()},zprcp(){navigator.clipboard?.writeText(prTxt()).then(()=>toast('Mensagem copiada.'),()=>toast('Não foi possível copiar. Selecione o texto da mensagem.'))}});
addEventListener('hashchange',()=>{if(location.hash=='#presentes'&&pres)prLoad()});
// Em telas estreitas, ao rolar a página, só a barra de seções fica presa no topo. A roda do mouse também a move.
new ResizeObserver(()=>{const s=$('side');s.style.top=innerWidth<861?-(s.offsetHeight-$('nav').offsetHeight)+'px':''}).observe($('side'));
$('nav').addEventListener('wheel',e=>{const n=$('nav');if(innerWidth<861&&n.scrollWidth>n.clientWidth&&!e.deltaX){n.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
seed();if(!CFG.url||!CFG.key){scr='semcfg';draw()}else{const h=fromHash();draw();run(null,()=>boot(h))}
}
