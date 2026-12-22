// RETRO-6502 エミュレータ 画面と実行の制御。機種ごとの違いは MACHINES（machine-*.js）にある
(async()=>{
const $=i=>document.getElementById(i);
const H=Asm6502.hex,esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const LS={get(k){try{return localStorage.getItem('r6502-'+k)}catch(e){return null}},set(k,v){try{localStorage.setItem('r6502-'+k,v)}catch(e){}}};
// ===== 機種 =====
const SOON=['PET 2001','Apple II','Atari 800'].filter(n=>!Object.values(MACHINES).some(m=>m.name===n));
const urlM=new URLSearchParams(location.search).get('m');
if(MACHINES[urlM])LS.set('machine',urlM);
let D=MACHINES[urlM]||MACHINES[LS.get('machine')]||MACHINES.apple1,M,cpu;
const loadJs=f=>new Promise((ok,ng)=>{const e=document.createElement('script');e.src=f+'?v='+(window.R6502_VER||0);e.onload=ok;e.onerror=()=>ng(new Error(f));document.head.appendChild(e)});
try{for(const f of D.files)await loadJs(f)}catch(e){$('st').textContent='ファイルを読み込めませんでした（'+e.message+'）。ページを再読み込みしてください。';return}
document.body.classList.add('m-'+D.id);$('hint2').textContent=D.hint;$('mhelp').innerHTML=D.help;$('romnote').textContent=D.romNote;$('tapehelp').innerHTML=D.tapeHelp;$('tapenote').textContent=D.tapeNote;$('romaddr').value=H(D.romBase,4);$('memaddr').value=H(D.memStart||0x300,4);
$('speed').options[0].textContent=(D.clock/1e6).toFixed(D.clock>1.5e6?2:0)+' MHz（実機相当）';$('tspeed').hidden=!!D.screen;$('snd').hidden=!D.sound;$('arrows').hidden=!D.joystick;
function build(){M=D.create({cycles:()=>cpu.cycles});cpu=new CPU6502(M);M.cpu=cpu;M.loadRoms();M.reset();cpu.reset()}
build();
const mem=()=>M.mem;
$('machine').innerHTML=Object.values(MACHINES).map(m=>`<option value="${m.id}">${m.name}</option>`).join('')+SOON.map(n=>`<option disabled>${n}（準備中）</option>`).join('');
$('machine').value=D.id;
// 機種の切り替えは、選んだものを覚えてページを開き直す
$('machine').addEventListener('change',e=>{LS.set('machine',e.target.value);saveNow().then(()=>{if(urlM)location.search='?m='+e.target.value;else location.reload()})});
$('mode').innerHTML=D.boots.map(b=>`<option value="${b.id}">${b.name}</option>`).join('');
// ===== 端末 =====
const cv=$('cv');let ctx,img,px;
if(D.screen){$('scr').hidden=true;cv.hidden=false;cv.width=D.screen.w;cv.height=D.screen.h;cv.style.aspectRatio=D.screen.cssW+'/'+D.screen.cssH;cv.style.maxWidth=D.screen.cssW+'px';ctx=cv.getContext('2d');img=ctx.createImageData(D.screen.w,D.screen.h);px=new Uint32Array(img.data.buffer)}
const clearScreen=()=>{if(M.term)M.term.clear()};
function renderTerm(){if(D.screen){M.draw(px);ctx.putImageData(img,0,0);return}const t=M.term;if(!t.dirty)return;t.dirty=false;
$('scr').innerHTML=t.buf.map((r,y)=>y!==t.cy?esc(r.join('')):esc(r.slice(0,t.cx).join(''))+'<span class="cur">'+t.cursor+'</span>'+esc(r.slice(t.cx+1).join(''))).join('\n')}
function fitCrt(){if(D.screen)return;const c=$('crt'),s=$('scr');const w=c.clientWidth-30;s.style.fontSize='20px';const pw=s.getBoundingClientRect().width||1;s.style.fontSize=Math.max(8,Math.min(24,20*w/pw)).toFixed(2)+'px'}
new ResizeObserver(fitCrt).observe($('crt'));if(document.fonts)document.fonts.ready.then(fitCrt);
// ===== 実行制御 =====
let raf=0,running=false,speed='real',lastT=0,tempBp=-1,boot='mon',waiting=null;
const bps=new Set();
const setStatus=s=>{$('st').textContent=s};
function start(){if(running)return;cancelAnimationFrame(raf);running=true;lastT=performance.now();setStatus('実行中');updButtons();raf=requestAnimationFrame(frame)}
function stop(msg){running=false;tempBp=-1;setStatus(msg||'停止');updButtons();refresh(true)}
function frame(t){if(!running)return;
const dt=Math.min(100,t-lastT);lastT=t;
const target=speed==='max'?1e9:Math.max(1,dt)*D.clock/1000,tLimit=performance.now()+(speed==='max'?14:10),c0=cpu.cycles;let first=true,n=0;M.idle=0;
while(cpu.cycles-c0<target){
if(!first&&(bps.has(cpu.pc)||cpu.pc===tempBp)){stop(cpu.pc===tempBp?'ステップオーバー完了':'ブレークポイント $'+H(cpu.pc,4)+' で停止');return}
first=false;cpu.step();if(cpu.cycles>=M.next)M.event();
if(cpu.jam){stop('CPU が止まる命令です ($'+H(cpu.pc,4)+')。リセットしてください');return}
if(M.idle>300&&!M.queued&&!M.next)break;
if((++n&4095)===0&&performance.now()>tLimit)break}
M.frame(cpu.cycles);
// 入力待ちになったら、予約してある仕事をする
playSound(dt);
if(waiting&&M.ready()){const f=waiting;waiting=null;f()}
refresh(false);raf=requestAnimationFrame(frame)}
function stepOne(){if(running)return;cpu.step();if(cpu.cycles>=M.next)M.event();setStatus('1命令実行: PC=$'+H(cpu.pc,4));refresh(true)}
function stepOver(){if(running)return;if(mem()[cpu.pc]===0x20){tempBp=(cpu.pc+3)&0xffff;start()}else stepOne()}
// リセットして、選んだものを起動する。keys を渡すとモニターでそれを打つ
function reset(keys){running=false;cancelAnimationFrame(raf);waiting=null;if(!M.reset())cpu.reset();keys=keys!==undefined?keys:D.boots.find(b=>b.id===boot).keys;if(D.bootWait){if(keys)waiting=()=>M.paste(keys)}else M.paste(keys);setStatus('リセット');refresh(true);start()}
function setBoot(b){boot=b;$('mode').value=b;document.body.classList.toggle('basic',b==='basic')}
function updButtons(){$('run').disabled=running;$('stop').disabled=!running;$('step').disabled=running;$('over').disabled=running;
document.querySelectorAll('.reg input').forEach(e=>e.readOnly=running);$('led-run').classList.toggle('on',running)}
// ===== 表示 =====
const REGS=[['A',1,'a'],['X',1,'x'],['Y',1,'y'],['P',1,'p'],['S',1,'s'],['PC',2,'pc']],FLAGS=[['N','n'],['V','v'],['D','d'],['I','i'],['Z','z'],['C','c']];
$('regs').innerHTML=REGS.map(([n,w])=>`<label class="reg"><span>${n}</span><input id="r_${n}" maxlength="${w*2}" spellcheck="false" autocomplete="off"></label>`).join('');
$('flags').innerHTML=FLAGS.map(([n])=>`<span class="flag" id="f_${n}"><i></i>${n}</span>`).join('');
REGS.forEach(([n,w,k])=>{const e=$('r_'+n);e.addEventListener('change',()=>{const v=parseInt(e.value,16);if(!isNaN(v)&&!running)cpu[k]=v&(w===2?0xffff:255);refresh(true)});e.addEventListener('keydown',ev=>{if(ev.key==='Enter')e.blur()})});
$('leds').innerHTML='<div class="ledrow"><b>ADDRESS</b>'+Array.from({length:16},(_,i)=>`<i id="la${15-i}"></i>`).join('')+'</div><div class="ledrow"><b>DATA</b>'+Array.from({length:8},(_,i)=>`<i id="ld${7-i}"></i>`).join('')+'</div>';
let disStart=0xff00,memAddr=D.memStart||0x300,frameN=0;
function refresh(full){frameN++;renderTerm();
if(!full&&frameN%3)return;const m=mem();
REGS.forEach(([n,w,k])=>{const e=$('r_'+n);if(document.activeElement!==e||running)e.value=H(cpu[k],w*2)});
FLAGS.forEach(([n,k])=>$('f_'+n).classList.toggle('on',!!cpu[k]));
const pc=cpu.pc;for(let i=0;i<16;i++)$('la'+i).classList.toggle('on',!!(pc>>i&1));for(let i=0;i<8;i++)$('ld'+i).classList.toggle('on',!!(m[pc]>>i&1));
$('cyc').textContent=cpu.cycles.toLocaleString();
if(full||frameN%6===0){renderDis();renderMem();if(!$('p-tape').hidden)renderTape()}
if(running&&M.cass){const s=M.cass.state(cpu.cycles);$('st').textContent=s==='停止'?'実行中':'カセット：'+s+(s==='録音中'||s==='再生中'?(speed==='max'?'':'（急ぐときは速度を「最高速」に）'):'（何かキーを押すと中止）')}}
function disLines(from,n){const out=[];let a=from;for(let i=0;i<n;i++){const d=Asm6502.dis(x=>mem()[x],a);out.push({a,d});a=(a+d.n)&0xffff}return out}
function renderDis(){const N=18,pc=cpu.pc;
if($('follow').checked&&!disLines(disStart,N).slice(0,N-3).some(l=>l.a===pc))disStart=pc;
$('dis').innerHTML=disLines(disStart,N).map(({a,d})=>{const b=Array.from({length:d.n},(_,i)=>H(mem()[(a+i)&0xffff],2)).join(' ');
return`<div class="dl${a===pc?' pc':''}${bps.has(a)?' bp':''}" data-a="${a}"><i></i><span class="ad">${H(a,4)}</span><span class="by">${b}</span><span class="mn">${esc(d.t)}</span></div>`}).join('')}
function renderMem(){const rows=[],sp=0x100|cpu.s,pc=cpu.pc,m=mem();
for(let r=0;r<12;r++){const base=(memAddr+r*16)&0xffff;let hx='',as='';
for(let c=0;c<16;c++){const a=(base+c)&0xffff,v=m[a],t=v&127,cls=a===pc?'mpc':a===sp?'msp':'';
hx+=(cls?`<b class="${cls}">`:'')+H(v,2)+(cls?'</b>':'')+(c===7?'  ':' ');as+=t>=32&&t<127?esc(String.fromCharCode(t)):'.'}
rows.push(`<span class="ad">${H(base,4)}</span>  ${hx} ${as}`)}
$('mem').innerHTML=rows.join('\n')}
$('dis').addEventListener('click',e=>{const l=e.target.closest('.dl');if(!l)return;const a=+l.dataset.a;bps.has(a)?bps.delete(a):bps.add(a);renderDis();renderBpList()});
function renderBpList(){$('bplist').textContent=bps.size?[...bps].sort((x,y)=>x-y).map(a=>'$'+H(a,4)).join('  '):'なし'}
$('disgo').addEventListener('click',()=>{const v=parseInt($('disaddr').value,16);if(!isNaN(v)){$('follow').checked=false;disStart=v&0xffff;renderDis()}});
$('disaddr').addEventListener('keydown',e=>{if(e.key==='Enter')$('disgo').click()});
$('bpclr').addEventListener('click',()=>{bps.clear();renderDis();renderBpList()});
$('memgo').addEventListener('click',()=>{const v=parseInt($('memaddr').value,16);if(!isNaN(v)){memAddr=v&0xfff0;renderMem()}});
$('memaddr').addEventListener('keydown',e=>{if(e.key==='Enter')$('memgo').click()});
$('memup').addEventListener('click',()=>{memAddr=(memAddr-0xc0)&0xffff;renderMem()});
$('memdn').addEventListener('click',()=>{memAddr=(memAddr+0xc0)&0xffff;renderMem()});
// ===== 音 =====
let ac=null,acT=0,sound=LS.get('snd')!=='off';$('snd').value=sound?'on':'off';
$('snd').addEventListener('change',e=>{sound=e.target.value==='on';LS.set('snd',e.target.value);if(sound)wakeSound()});
function wakeSound(){if(!D.sound||!sound)return;try{ac=ac||new AudioContext();if(ac.state==='suspended')ac.resume()}catch(e){ac=null}}
addEventListener('pointerdown',wakeSound);addEventListener('keydown',wakeSound);
function playSound(dt){if(!D.sound)return;const rate=ac?ac.sampleRate:44100,b=M.audio(rate);if(!ac||!sound||speed==='max'||ac.state!=='running'||!b.length)return;
const now=ac.currentTime;if(acT<now+.01||acT>now+.3)acT=now+.06;const a=ac.createBuffer(1,b.length,rate);a.copyToChannel(b,0);const s=ac.createBufferSource();s.buffer=a;s.connect(ac.destination);s.start(acT);acT+=b.length/rate}
// ===== ボタン =====
const crt=$('crt'),focus=()=>crt.focus({preventScroll:true});
$('run').addEventListener('click',()=>{start();focus()});
$('stop').addEventListener('click',()=>stop('停止 (PC=$'+H(cpu.pc,4)+')'));
$('step').addEventListener('click',stepOne);
$('over').addEventListener('click',stepOver);
$('reset').addEventListener('click',()=>{reset();focus()});
$('speed').addEventListener('change',e=>speed=e.target.value);
$('tspeed').addEventListener('change',e=>M.slowScreen=e.target.value==='slow');
$('mode').addEventListener('change',e=>{setBoot(e.target.value);clearScreen();reset();focus()});
$('cls').addEventListener('click',()=>{clearScreen();renderTerm()});
addEventListener('keydown',e=>{if(e.key==='F5'&&!e.ctrlKey){e.preventDefault();running?stop():$('run').click()}else if(e.key==='F10'){e.preventDefault();stepOver()}else if(e.key==='F11'){e.preventDefault();stepOne()}});
// ===== キーボード =====
$('arrows').value=LS.get('arrows')||'cursor';M.arrows=$('arrows').value;$('arrows').addEventListener('change',e=>{M.arrows=e.target.value;LS.set('arrows',M.arrows);focus()});
crt.addEventListener('keyup',e=>{if(M.keyEvent)M.keyEvent(e,false)});crt.addEventListener('blur',()=>{if(M.releaseKeys)M.releaseKeys()});
crt.addEventListener('keydown',e=>{if(e.isComposing)return;
if(M.keyEvent&&!e.metaKey&&!e.altKey&&!(e.ctrlKey&&e.key.toLowerCase()==='v')&&M.keyEvent(e,true)){e.preventDefault();return}
if(e.ctrlKey&&e.key.length===1&&/[a-z@\[\]\\^_]/i.test(e.key)){if(e.key.toLowerCase()==='v')return;e.preventDefault();M.key(e.key.toUpperCase().charCodeAt(0)&31);return}
if(e.metaKey||e.altKey)return;
const m={Enter:13,Backspace:8,Escape:27,Delete:127}[e.key];
if(m!==undefined){e.preventDefault();M.key(m);return}
if(e.key.length===1&&e.key.charCodeAt(0)<128){e.preventDefault();M.key(e.key.charCodeAt(0))}});
crt.addEventListener('paste',e=>{e.preventDefault();M.paste((e.clipboardData||window.clipboardData).getData('text'))});
crt.addEventListener('click',()=>{if(!String(getSelection()))focus()});
const sendLine=()=>{M.paste($('mline').value+'\r');$('mline').value=''};
$('mline').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();sendLine()}});
$('msend').addEventListener('click',sendLine);
$('mesc').addEventListener('click',()=>M.key(27));
$('mbrk').addEventListener('click',()=>M.key(3));
// ===== タブ =====
const showTab=p=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x.dataset.p===p));document.querySelectorAll('.pane').forEach(x=>x.hidden=x.id!==p);if(p==='p-disk')renderDisk();if(p==='p-tape')renderTape()};
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.p)));
// ===== アセンブラと BASIC =====
const src=$('src'),WORDS=BasicTool.words(M.mem,M.sym),CTRL=D.basic.ctrl||{};
let lang=LS.get('lang')==='basic'?'basic':'asm';
const samples=()=>lang==='asm'?D.samples():D.basicSamples(),PK=D.id==='apple1'?'':D.id+':',save=()=>LS.set(PK+'src-'+lang,src.value);
const clearMsg=()=>{$('asmerr').hidden=true;$('asmmsg').textContent='';$('dsmsg').textContent='';$('lst').hidden=true};
function setLang(l,init){if(!init)save();lang=l;$('lang').value=l;LS.set('lang',l);const B=l==='basic';
$('asm').textContent=B?'BASIC に読み込む':'アセンブル';$('asmrun').textContent=B?'実行':'アセンブルして実行';$('towoz').hidden=B;$('fromb').hidden=!B;
$('sample').innerHTML='<option value="">サンプルを選ぶ…</option>'+samples().map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('');
src.value=LS.get(PK+'src-'+l)||samples()[0].src;clearMsg()}
$('lang').addEventListener('change',e=>setLang(e.target.value));
$('sample').addEventListener('change',e=>{if(e.target.value==='')return;const s=samples()[+e.target.value];src.value=s.src;$('dsname').value='D1:'+s.file;save();clearMsg();e.target.value=''});
src.addEventListener('input',save);
src.addEventListener('keydown',e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();src.setRangeText('        ',src.selectionStart,src.selectionEnd,'end');save()}});
function showErrors(es,msg){$('asmerr').innerHTML=es.slice(0,50).map(e=>`<li data-l="${e.line}">${e.line} 行目: ${esc(e.msg)}</li>`).join('');$('asmerr').hidden=!es.length;$('asmmsg').textContent=msg}
$('asmerr').addEventListener('click',e=>{const li=e.target.closest('li');if(!li)return;const n=+li.dataset.l,ls=src.value.split('\n');let p=0;for(let i=0;i<n-1;i++)p+=ls[i].length+1;src.focus();src.setSelectionRange(p,p+(ls[n-1]||'').length)});
const range=r=>{let lo=0x10000,hi=-1;for(const a of r.bytes.keys()){if(a<lo)lo=a;if(a>hi)hi=a}return{lo,hi,entry:r.start!==null?r.start:lo}};
function doAsm(){const r=Asm6502.assemble(src.value);$('lst').textContent=Asm6502.listingText(r);$('lst').hidden=false;
if(r.errors.length){showErrors(r.errors,`エラー ${r.errors.length} 件。メモリには書き込んでいません。`);return null}
Object.assign(r,range(r));if(!r.bytes.size){showErrors([],'出力するコードがありません。');return null}
let rom=0;for(const[a,b]of r.bytes){if(a>=D.ramTop&&(M.protect||!D.isRom(a))){rom++;continue}mem()[a]=b}
showErrors([],`${r.bytes.size} バイトを $${H(r.lo,4)}～$${H(r.hi,4)} に書き込みました。モニターで「${H(r.entry,4)}R」と打つと実行します。`+(rom?`（ROM 領域の ${rom} バイトは書き込み禁止のため無視）`:''));refresh(true);return r}
// 文字のプログラムを保存形式に直す
function toBasic(){const r=BasicTool.tokenize(src.value,WORDS,D.basic.txttab,CTRL);$('lst').hidden=true;if(r.errors.length){showErrors(r.errors,`直すところが ${r.errors.length} か所あります。`);return null}showErrors([],'');return r.data}
// BASIC を起動し直してプログラムを直接メモリに置く
function loadBasic(run){const d=toBasic();if(!d)return;setBoot('basic');clearScreen();reset(D.basic.cold);
const load=()=>{const m=mem(),v=M.sym.get('VARTAB'),e=D.basic.txttab+d.length;m.set(d,D.basic.txttab);m[v]=e&255;m[v+1]=e>>8;M.paste(run?'RUN\r':'LIST\r')};waiting=D.bootWait&&D.basic.cold?()=>{M.paste(D.basic.cold);waiting=load}:load;
$('asmmsg').textContent=`BASIC を起動してプログラム（${d.length} バイト）を読み込みました。`;focus()}
$('asm').addEventListener('click',()=>lang==='basic'?loadBasic(false):doAsm());
$('asmrun').addEventListener('click',()=>{if(lang==='basic')return loadBasic(true);const r=doAsm();if(!r)return;const g=D.run(r.entry);setBoot(g.boot);clearScreen();reset(g.keys);focus()});
// Woz 形式の書き込み命令。実機や別のエミュレータに貼り付けられる
$('towoz').addEventListener('click',()=>{const r=doAsm();if(!r)return;const a=[...r.bytes.keys()].sort((x,y)=>x-y);let o='',i=0;while(i<a.length){const s=a[i];let l=H(s,4)+':';for(let n=0;n<8&&i<a.length&&a[i]===s+n;n++,i++)l+=' '+H(r.bytes.get(a[i]),2);o+=l+'\n'}
$('lst').textContent=o+H(r.entry,4)+'R\n';$('asmmsg').textContent='下の文字をモニターに貼り付けると、同じプログラムを入力できます。'});
$('fromb').addEventListener('click',()=>{const m=mem(),v=M.sym.get('VARTAB'),t=M.sym.get('TXTTAB'),b=D.basic.txttab,e=m[v]|m[v+1]<<8;if((m[t]|m[t+1]<<8)!==b||e<b+2||e>D.ramTop){$('asmmsg').textContent='BASIC がまだ起動していません。';return}
const s=BasicTool.detokenize(m.slice(b,e),WORDS,CTRL);if(!s){$('asmmsg').textContent='BASIC にプログラムがありません。';return}src.value=s;save();clearMsg();$('asmmsg').textContent='いま BASIC にあるプログラムを取り出しました。'});
// ===== ディスク =====
const DC=M.disk,TYPES={B:'BASIC',P:'機械語',T:'文字'};let drv='D1';
function put(name,type,addr,data){const p=DC.parse(name);const e=p.e||(p.name?DC.vol[p.d].write(p.name,type,addr,data):3);if(!e){dirtyDisk(p.d);renderDisk()}return{e,p}}
const ascii=t=>Uint8Array.from(t.replace(/\r\n?/g,'\n'),c=>c.charCodeAt(0));
$('dssave').addEventListener('click',()=>{const m=$('dsmsg'),n=$('dsname').value.trim();
if(lang==='basic'){const d=toBasic();if(!d)return;const{e,p}=put(n,'B',D.basic.txttab,d);m.textContent=e?'保存できませんでした：'+DISKERR[e]:`${p.d}: に ${p.name} を保存しました。BASIC で LOAD "${p.d}:${p.name}" と打つと読み込めます。`;return}
const r=doAsm();if(!r)return;const b=new Uint8Array(r.hi-r.lo+1);for(const[a,v]of r.bytes)b[a-r.lo]=v;const{e,p}=put(n,'P',r.lo,b);
if(e){m.textContent='保存できませんでした：'+DISKERR[e];return}
const t=new TextEncoder().encode(src.value),e2=put(p.d+':'+p.name.slice(0,14)+'.S','T',0,t).e;
m.textContent=`${p.d}: に機械語 ${p.name}`+(e2?'':` とソース ${p.name.slice(0,14)}.S`)+` を保存しました。モニターで /LOAD ${p.d}:${p.name} と打つと読み込めます。`+(r.entry===r.lo?`/RUN でも実行できます。`:'')+(e2?`（ソースは保存できませんでした：${DISKERR[e2]}）`:'')});
$('dsel').innerHTML=Object.entries(DRIVES).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join('');
$('dsel').addEventListener('change',e=>{drv=e.target.value;$('dmsg').textContent='';renderDisk()});
function renderDisk(){const v=DC.vol[drv],l=v.list(),tot=(v.n-v.h(5))*256,f=v.free();
$('dinfo').textContent=`${l.length} ファイル　空き ${f.toLocaleString()} / ${tot.toLocaleString()} バイト`;$('dbar').style.width=((tot-f)/tot*100).toFixed(1)+'%';
$('dlist').innerHTML=l.map(e=>`<tr><td>${TYPES[e.type]||esc(e.type)}</td><td class="mono">${esc(e.name)}</td><td class="num">${e.type==='P'?'$'+H(e.addr,4):''}</td><td class="num">${e.len.toLocaleString()}</td><td data-n="${esc(e.name)}">${e.type!=='P'?'<button data-a="edit">編集</button> ':''}<button data-a="get">取り出す</button> <button data-a="del">消す</button></td></tr>`).join('')||'<tr><td colspan="5">ファイルはありません</td></tr>'}
function download(name,data,type='application/octet-stream'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('dlist').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const n=b.parentElement.dataset.n,v=DC.vol[drv],f=v.read(n),ext=/\.[A-Z0-9]+$/.test(n);
if(b.dataset.a==='del'){if(!confirm(`${drv}:${n} を消しますか？`))return;v.del(n);dirtyDisk(drv);renderDisk();$('dmsg').textContent=n+' を消しました。';return}
const text=f.type==='B'?BasicTool.detokenize(f.data,WORDS,CTRL):f.type==='T'?new TextDecoder().decode(f.data):null;
if(b.dataset.a==='get'){if(text!==null)download(n+(ext?'':f.type==='B'?'.BAS':'.TXT'),text,'text/plain');else download(n+'#'+H(f.addr,4)+'.BIN',f.data);return}
setLang(f.type==='B'||/^\s*\d+\s/.test(text)?'basic':'asm');src.value=text;$('dsname').value=drv+':'+n.replace(/\.S$/,'');save();clearMsg();showTab('p-asm')});
$('dup').addEventListener('change',async e=>{const done=[],bad=[];
for(const f of e.target.files){const b=new Uint8Array(await f.arrayBuffer());let n=f.name.toUpperCase(),type='T',addr=0,d=b,m;const txt=new TextDecoder().decode(b);
if(m=/^(.*?)(?:#([0-9A-F]{1,4}))?\.(BIN|PRG|ROM)$/.exec(n)){n=m[1];type='P';addr=parseInt(m[2]||'300',16);if(m[3]==='PRG'&&!m[2]&&b.length>2){addr=b[0]|b[1]<<8;d=b.slice(2);if(addr===D.basic.txttab)type='B'}}
else if(/\.BAS$/.test(n)||/^\s*\d+\s+\S/.test(txt)){const r=BasicTool.tokenize(txt,WORDS,D.basic.txttab,CTRL);if(r.errors.length){bad.push(`${f.name}（${r.errors[0].line} 行目: ${r.errors[0].msg}）`);continue}type='B';addr=D.basic.txttab;d=r.data;n=n.replace(/\.(BAS|TXT)$/,'')}
n=n.replace(/[^A-Z0-9._-]/g,'').replace(/^[._-]+/,'').slice(0,16)||'FILE';const{e:er}=put(drv+':'+n,type,addr,d);er?bad.push(`${f.name}（${DISKERR[er]}）`):done.push(n)}
$('dmsg').textContent=(done.length?done.join('、')+' を入れました。':'')+(bad.length?'入れられませんでした：'+bad.join('、'):'');e.target.value=''});
$('dimgout').addEventListener('click',()=>download('RETRO6502_'+drv+'.IMG',DC.vol[drv].img));
$('dimgin').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const b=new Uint8Array(await f.arrayBuffer()),v=DC.vol[drv];
if(b.length!==v.img.length||!new Volume(b).ok){$('dmsg').textContent='このドライブのイメージではありません。「ディスクのイメージを保存」で作ったファイルを、同じ種類のドライブに読み込んでください。';return}
if(!confirm(`${drv}: の中身を ${f.name} に置き換えますか？`))return;v.img.set(b);dirtyDisk(drv);renderDisk();$('dmsg').textContent=f.name+' を読み込みました。'});
function seed(d){for(const s of D.basicSamples())DC.vol[d].write(s.file,'B',D.basic.txttab,BasicTool.tokenize(s.src,WORDS,D.basic.txttab,CTRL).data);
if(d==='H1')for(const s of D.samples()){const r=Asm6502.assemble(s.src),{lo,hi}=range(r),b=new Uint8Array(hi-lo+1);for(const[a,v]of r.bytes)b[a-lo]=v;DC.vol[d].write(s.file,'P',lo,b);DC.vol[d].write(s.file+'.S','T',0,new TextEncoder().encode(s.src))}
dirtyDisk(d)}
$('dsamp').addEventListener('click',()=>{seed(drv);renderDisk();$('dmsg').textContent='サンプルを入れ直しました。'});
$('dfmt').addEventListener('click',()=>{if(!confirm(`${drv}: のファイルをすべて消しますか？元に戻せません。`))return;DC.vol[drv].format(DRIVES[drv].dir);dirtyDisk(drv);renderDisk();$('dmsg').textContent=drv+': をフォーマットしました。'});
// ===== カセット =====
const T=M.cass;
function renderTape(){const l=T.seconds(T.length),p=T.seconds(Math.min(T.pos,T.length));$('tstate').textContent=T.state(cpu.cycles);$('tpos').textContent=p.toFixed(1);$('tlen').textContent=l.toFixed(1);$('tbar').style.width=(l?p/l*100:0).toFixed(1)+'%'}
$('trew').addEventListener('click',()=>{T.rewind();renderTape();$('tmsg').textContent='先頭に戻しました。'});
$('tclr').addEventListener('click',()=>{if(T.length&&!confirm('テープの中身をすべて消しますか？'))return;T.set(new Uint16Array(0));renderTape();$('tmsg').textContent='テープを消しました。'});
$('twav').addEventListener('click',()=>{if(!T.length){$('tmsg').textContent='テープは空です。';return}download('RETRO6502_TAPE.WAV',T.toWav(),'audio/wav')});
$('tin').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d=null;try{const c=new OfflineAudioContext(1,1,44100),b=await c.decodeAudioData(await f.arrayBuffer());d=Cassette.fromSamples(b.getChannelData(0),b.sampleRate,D.clock)}catch(x){}
if(!d||d.length<200){$('tmsg').textContent='カセットの信号が見つかりませんでした。音声ファイルか確かめてください。';return}T.set(d);renderTape();$('tmsg').textContent=f.name+' を読み込みました。BASIC なら LOAD で読めます。'});
// ===== ROM =====
$('romname').textContent='内蔵（オリジナル）';
$('romfile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const b=new Uint8Array(await f.arrayBuffer()),a=parseInt($('romaddr').value,16);
if(isNaN(a)||!D.isRom(a)||a+b.length>0x10000||!b.length){$('rommsg').textContent=`${b.length} バイトを $${isNaN(a)?'?':H(a,4)} には置けません。番地と大きさを確かめてください。`;return}
mem().set(b,a);if(a+b.length>D.romBase)$('romname').textContent=f.name;$('rommsg').textContent=`${b.length} バイトを $${H(a,4)} から読み込みました。リセットして起動します。`;setBoot(D.boots[0].id);clearScreen();reset()});
$('rombuiltin').addEventListener('click',()=>{M.loadRoms();$('romname').textContent='内蔵（オリジナル）';$('rommsg').textContent='内蔵 ROM に戻しました。';clearScreen();reset()});
$('romwp').addEventListener('change',e=>M.protect=e.target.checked);
$('ramclr').addEventListener('click',()=>{mem().fill(0,0,D.ramTop);$('rommsg').textContent='RAM をすべて 0 にしました。';clearScreen();reset()});
const showSrc=(s,n)=>{if(lang!=='asm')setLang('asm');src.value=s;clearMsg();$('asmmsg').textContent=n+' のソースです。書き換えて試すには、「ROM」タブの「ROM を書き込み禁止」を外してからアセンブルします。元のソースは、サンプルを選ぶと消えます。';showTab('p-asm');src.scrollTop=0};
$('srcmon').addEventListener('click',()=>showSrc(D.firmware(),'モニターなどのファームウェア'));
$('srcbas').addEventListener('click',()=>showSrc(BASIC_SRC,'BASIC'));
// ===== ブラウザへの保存（IndexedDB） =====
let db=null,dirtyKeys=new Set(),timer=0;
const openDb=()=>new Promise((ok,ng)=>{const r=indexedDB.open('retro6502',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ng(r.error);r.onblocked=()=>ng(new Error('blocked'))});
const dbGet=k=>new Promise(ok=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>ok(r.result);r.onerror=()=>ok(undefined)});
function saveNow(){clearTimeout(timer);timer=0;if(!db||!dirtyKeys.size)return Promise.resolve();const ks=[...dirtyKeys];dirtyKeys.clear();
return new Promise(ok=>{try{const t=db.transaction('kv','readwrite'),s=t.objectStore('kv');for(const k of ks)s.put(k==='tape'?T.data:DC.vol[k].img,PK+k);t.oncomplete=ok;t.onerror=t.onabort=()=>{setStatus('ディスクの内容をブラウザに保存できませんでした。「ディスクのイメージを保存」で控えを取ってください。');ok()}}catch(e){ok()}})}
function mark(k){dirtyKeys.add(k);clearTimeout(timer);timer=setTimeout(saveNow,400)}
const dirtyDisk=d=>mark(d);
DC.onchange=d=>{mark(d);if(!$('p-disk').hidden)renderDisk()};
addEventListener('pagehide',saveNow);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow()});
async function restore(){try{db=await openDb()}catch(e){$('dmsg').textContent='このブラウザでは保存できないため、閉じるとディスクの中身は消えます。'}
for(const d in DC.vol){const b=db&&await dbGet(PK+d),v=DC.vol[d];if(b&&b.length===v.img.length&&new Volume(b).ok)v.img.set(b);else if(d!=='D2')seed(d)}
const t=db&&await dbGet(PK+'tape');if(t instanceof Uint16Array)T.data=t;T.onchange=()=>mark('tape');renderDisk();renderTape()}
// ===== 起動 =====
setLang(lang,true);renderBpList();setBoot(D.boots[0].id);updButtons();refresh(true);restore().then(()=>{reset();if(new URLSearchParams(location.search).get('boot')==='basic'&&D.boots[1]&&D.boots[1].id==='basic'){setBoot('basic');reset()}});
// 自動テストから使う
window.R6502={get M(){return M},get cpu(){return cpu},saveNow};
})().catch(e=>{console.error(e.stack||e);document.getElementById('st').textContent='起動できませんでした。ページを再読み込みしてください（'+e.message+'）'});
