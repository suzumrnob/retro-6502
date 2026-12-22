// Microsoft の m6502.asm（PDP-10 の MACRO-10 用）を MOS 標準表記に変換し、
// RETRO-6502 用の入出力（SAVE / LOAD / CATALOG / BYE）を足して basic.js を作る。
//   git clone https://github.com/microsoft/BASIC-M6502
//   node tools/convert-basic.mjs BASIC-M6502/m6502.asm basic.js
// 条件アセンブルは下の CONFIG で解決し、マクロは展開する。元のコメントは残す。
import fs from 'node:fs';
const [inp,outp]=process.argv.slice(2);
let src=fs.readFileSync(inp,'latin1').replace(/[\r\f]/g,'').toUpperCase();
// ---- 設定（REALIO=6 は原本にない番号。RETRO-6502 用に新しく割り当てた） ----
const CONFIG={REALIO:6,DISKO:1,NULCMD:0,GETCMD:1,ROMSW:1,RORSW:1,LINLEN:39,BUFLEN:120,BUFPAG:2,BUF:512,STKEND:507,
ROMLOC:0xd400,RAMLOC:0x0400};
// 機種ごとに変わるのはこの定義だけ（番地はモニターと DOS ROM の入口）
const EQU=[['ECHO',0xffef,'1文字表示（A の最上位ビットを立てて呼ぶ）'],['KBD',0xd010,'キーボード データ'],['KBDCR',0xd011,'キーボード 状態（最上位ビット=入力あり）'],
['MONITR',0xff1a,'モニターへ戻る'],['TWRITE',0xc1fa,'カセットへ書く'],['TREAD',0xc1fd,'カセットから読む'],
['SETNAM',0xc803,'ファイル名を渡す（A=長さ X,Y=番地）'],['DSAVE',0xc806,'ディスクへ書く'],['DLOAD',0xc809,'ディスクから読む'],['DCAT',0xc80c,'ファイル一覧'],['DERR',0xc80f,'エラーの説明を表示'],
['IOBEG',0x24,'転送の先頭番地（2 バイト）'],['IOEND',0x26,'転送の終わり+1（2 バイト）'],['IOLIM',0x28,'読み込みの上限ページ'],['TYPCNT',0x18,'先行入力の文字数'],['TYPBUF',0x19,'先行入力（11 文字）']];
// ---- 原本への変更 ----
const raw=s=>s.trim().split('\n').map(l=>'\x01'+l).join('\n')+'\n';
function patch(name,from,to){const n=src.split(from).length-1;if(n!==1)throw new Error(`変更「${name}」の場所が ${n} か所見つかりました`);src=src.replace(from,()=>to)}
patch('文の表に CATALOG と BYE','IFN	REALIO-1,<\nIFN	REALIO-3,<\nIFN	REALIO-4,<\n	ADR(511)		;ADDRESS OF LOAD\n	ADR(511)>>>>		;ADDRESS OF SAVE',
'	ADR(CATLOG-1)		;[RETRO-6502] CATALOG\n	ADR(BYE-1)>		;[RETRO-6502] BYE');
patch('予約語に CATALOG と BYE','	DCI"SAVE"\n','	DCI"SAVE"\n	DCI"CATALOG"		;[RETRO-6502]\n	DCI"BYE"		;[RETRO-6502]\n');
patch('IO エラー','	DCE"UF"\n	ERRUF==Q>		;UNDEFINED FUNCTION.','	DCE"UF"\n	ERRUF==Q		;UNDEFINED FUNCTION.\n	DCE"IO"\n	ERRIO==Q>		;[RETRO-6502] INPUT/OUTPUT ERROR.');
patch('1文字入力','IFE	REALIO-1,<\n	JSR	^O17132>	;1E5A FOR MOS TECH.\n','	JSR	INCHRE		;[RETRO-6502] READ AND ECHO.\n');
patch('Ctrl-C の検査','STOP:	BCS	STOPC		;MAKE [C]',raw(`
; [RETRO-6502] キーが押されていて、それが Ctrl-C なら STOP へ流れ込む
ISCNTC  LDA KBDCR
        BPL ISCRTS
        LDA KBD
        AND #$7F
        CMP #3
        BEQ CTRLC
        LDX TYPCNT      ;ほかのキーは先行入力として 11 文字までためる
        CPX #11
        BCS ISCRTS
        STA TYPBUF,X
        INC TYPCNT
        RTS
CTRLC   LDA #0
        STA TYPCNT
        CMP #0          ;C=1 Z=1 にする`)+'STOP:	BCS	STOPC		;MAKE [C]');
patch('LOAD と SAVE','PAGE\nSUBTTL	RUN,GOTO,GOSUB,RETURN.',raw(`
;
; ===== RETRO-6502 の入出力（オリジナル。ここだけが機種に依存する） =====
;
; --- 端末 ---
OUTCH   CMP #10         ;改行は CR だけで行う
        BEQ OUTCHX
        PHA
        ORA #$80
        JSR ECHO
        PLA
OUTCHX  RTS
;GET 文用の1文字入力。Ctrl-C なら戻り番地 2 つを捨てて BREAK にする
CZGETL  JSR RDCHR
        CMP #3
        BNE OUTCHX
        PLA
        PLA
        PLA
        PLA
        SEC
        JMP STPEND
RDCHR   LDA TYPCNT      ;1文字入力（表示なし）。先行入力があればそれから
        BNE RDTYP
RDCHR1  LDA KBDCR
        BPL RDCHR1
        LDA KBD
        AND #$7F
        RTS
RDTYP   DEC TYPCNT
        LDA TYPBUF
        PHA
        TXA
        PHA
        LDX #0          ;前に詰める
RDTYP1  LDA TYPBUF+1,X
        STA TYPBUF,X
        INX
        CPX #10
        BNE RDTYP1
        PLA
        TAX
        PLA
        RTS
; --- D400R の行き先 ---
COLD    LDA #0
        STA TYPCNT
        JMP INIT
INCHRE  JSR RDCHR      ;1文字入力（表示あり）
        CMP #32
        BCC OUTCHX
        BCS OUTCH
;
; --- SAVE [名前] ：名前がなければカセット ---
SAVE    BEQ TSAVE
        JSR FILNAM
        JSR PRGRNG
        LDA #'B'
        JSR DSAVE
        BCS IOERR
        RTS
; --- LOAD [名前] ---
LOAD    BNE DLOADB
        JMP TLOAD
DLOADB  JSR FILNAM
        JSR PRGRNG
        LDA MEMSIZ+1
        STA IOLIM
        LDA #'B'
        JSR DLOAD
        BCS IOERR
LODEND  LDA IOEND
        STA VARTAB
        LDA IOEND+1
        STA VARTAB+1
        JSR RUNC        ;変数を消し
        JSR LNKPRG      ;行のつながりを直す
        JMP READY
; --- CATALOG [ドライブ] ---
CATLOG  BNE CATNAM
        LDA #0          ;省略時は D1:
        JSR SETNAM
        JMP CATDO
CATNAM  JSR FILNAM
CATDO   JSR DCAT
        BCS IOERR
        LDA #0
        STA TRMPOS
        RTS
; --- BYE ：モニターへ戻る。0R で BASIC に復帰 ---
BYE     BNE BYERTS
        JMP MONITR
BYERTS  RTS
IOERR   JSR DERR
IOERR2  LDX #ERRIO
        JMP ERROR
; 文字列の式を読んでファイル名として渡す
FILNAM  JSR FRMEVL
        JSR FRESTR
        LDX INDEX
        LDY INDEX+1
        JMP SETNAM
; 転送範囲 = プログラム全体
PRGRNG  LDA TXTTAB
        STA IOBEG
        LDA TXTTAB+1
        STA IOBEG+1
        LDA VARTAB
        STA IOEND
        LDA VARTAB+1
        STA IOEND+1
        RTS
; カセット：長さ 2 バイトの記録と、プログラム本体の記録を続けて書く
TSAVE   SEC
        LDA VARTAB
        SBC TXTTAB
        STA LINNUM
        LDA VARTAB+1
        SBC TXTTAB+1
        STA LINNUM+1
        JSR LENRNG
        LDX #24         ;先頭の音は約 4 秒
        JSR TWRITE
        JSR PRGRNG
        LDX #12         ;約 2 秒
        JMP TWRITE
TLOAD   JSR LENRNG
        JSR TREAD
        BCS IOERR2
        LDA TXTTAB
        STA IOBEG
        ADC LINNUM      ;TREAD は C=0 で戻る
        STA IOEND
        LDA TXTTAB+1
        STA IOBEG+1
        ADC LINNUM+1
        STA IOEND+1
        BCS IOERR2      ;長さがおかしい
        CMP MEMSIZ+1
        BCS IOERR2
        JSR TREAD
        BCS TLBAD
        JMP LODEND
TLBAD   JSR SCRTCH      ;途中で失敗したら NEW の状態にする
        JMP IOERR2
LENRNG  LDA #LINNUM
        STA IOBEG
        LDA #LINNUM+2
        STA IOEND
        LDA #0
        STA IOBEG+1
        STA IOEND+1
        RTS
;`)+'PAGE\nSUBTTL	RUN,GOTO,GOSUB,RETURN.');
patch('起動メッセージ','IFE	REALIO-5,<DT"STM BASIC V1.1">','IFE	REALIO-6,<DT"RETRO-6502 BASIC V1.1">	;[RETRO-6502]');
patch('ゼロページの空き','IFE	REALIO-4,<ORG	80>	;ROOM FOR APPLE PAGE 0 STUFF.','	ORG	80		;[RETRO-6502] $24-$4F はモニターと DOS が使う');
patch('起動の入口','	ORG	ROMLOC\n','	ORG	ROMLOC\n	JMP	COLD		;[RETRO-6502] D400R で起動\n');
// ---- MACRO-10 の式 ----
const consts=new Map(Object.entries(CONFIG)),assigned=new Map();let radix=10;
function tok(s){const t=[];let i=0;while(i<s.length){const r=s.slice(i);let m;
if(/^\s/.test(r)){i++;continue}
if(m=/^\^O([0-7]+)/.exec(r))t.push({n:parseInt(m[1],8),h:1});else if(m=/^\^D([0-9]+)/.exec(r))t.push({n:+m[1]});
else if(m=/^"(.)"/.exec(r))t.push({n:m[1].charCodeAt(0),q:m[1]});
else if(m=/^[0-9]+/.exec(r))t.push({n:[...m[0]].reduce((a,d)=>a*radix+ +d,0)});
else if(m=/^[A-Z$%.][A-Z0-9$%.]*/i.exec(r))t.push({s:m[0].slice(0,6)}); // MACRO-10 の名前は先頭 6 文字だけが有効
else if(m=/^[-+*\/&!<>()]/.exec(r))t.push({o:m[0]});else throw new Error('式: '+s);
i+=m[0].length}return t}
// 定数になれば数、ならなければ MOS の式の文字列を返す
function ex(s){const t=tok(s);let p=0;const o=c=>t[p]&&t[p].o===c;const S=v=>typeof v==='string'?v:v<0?'-'+(-v):fmt(v);
function prim(){const x=t[p++];if(!x)throw new Error('式が途中: '+s);if(x.n!==undefined)return x.n;
if(x.s){if(x.s==='.')return'*';const v=consts.get(x.s);if(v!==undefined)return v;return x.s}
if(x.o==='<'||x.o==='('){const v=add();p++;return typeof v==='string'&&/[-+*\/&]/.test(v)&&v!=='*'?'('+v+')':v}
if(x.o==='-'){const v=prim();return typeof v==='number'?-v:'-'+v}if(x.o==='+')return prim();throw new Error('式: '+s)}
const bin=(a,b,c)=>{if(typeof a==='number'&&typeof b==='number')return c==='+'?a+b:c==='-'?a-b:c==='*'?a*b:c==='/'?Math.trunc(a/b):c==='&'?a&b:a|b;
if(b===0&&(c==='+'||c==='-'))return a;if(typeof b==='number'&&b<0){c=c==='+'?'-':'+';b=-b}return S(a)+c+S(b)};
function log(){let v=prim();while(o('&')||o('!')){const c=t[p++].o;v=bin(v,prim(),c)}return v}
function mul(){let v=log();while(o('*')||o('/')){const c=t[p++].o;v=bin(v,log(),c)}return v}
function add(){let v=mul();while(o('+')||o('-')){const c=t[p++].o;v=bin(v,mul(),c)}return v}
const v=add();if(p<t.length)throw new Error('式の残り: '+s);return v}
const fmt=v=>v<10?String(v):v<256?'$'+v.toString(16).toUpperCase().padStart(2,'0'):'$'+v.toString(16).toUpperCase().padStart(4,'0');
const es=s=>{const v=ex(s);return typeof v==='number'?(v<0?'-'+(-v):fmt(v)):v};
const imm=s=>{const m=/^\s*"(.)"\s*$/.exec(s);if(m)return`#'${m[1]===`'`?`''`:m[1]}'`;const v=ex(s);return'#'+(typeof v==='number'?fmt(v&255):v)};
const known=s=>{const v=ex(s);if(typeof v!=='number')throw new Error('条件が定数でない: '+s);return v};
// ---- 出力 ----
const out=[];
function emit(label,op,arg,com){let l=(label||'').padEnd(8);if(op)l+=(op+(arg?' '+arg:''));if(com)l=l.padEnd(24)+(l.length>23?' ':'')+com;out.push(l.replace(/\s+$/,''))}
const IMM=new Set('LDAI LDXI LDYI CMPI CPXI CPYI ADCI SBCI ANDI ORAI EORI'.split(' ')),INDY=new Set('LDADY STADY CMPDY ADCDY SBCDY ANDDY ORADY EORDY'.split(' '));
const MN=new Set('ADC AND ASL BCC BCS BEQ BIT BMI BNE BPL BRK BVC BVS CLC CLD CLI CLV CMP CPX CPY DEC DEX DEY EOR INC INX INY JMP JSR LDA LDX LDY LSR NOP ORA PHA PHP PLA PLP ROL ROR RTI RTS SBC SEC SED SEI STA STX STY TAX TAY TSX TXA TXS TYA'.split(' '));
const q2=s=>`'${s.replace(/'/g,`''`)}'`;let lq=0,Q=null;
const dc=s=>s.length>1?`${q2(s.slice(0,-1))},'${s.slice(-1)}'+$80`:`'${s}'+$80`;
// [命令, オペランド] の並びを返す。マクロは展開する
function ins(w,a){let m;
if(IMM.has(w))return[[w.slice(0,3),imm(a)]];
if(INDY.has(w))return[[w.slice(0,3),`(${es(a)}),Y`]];
if(w==='JMPD')return[['JMP',`(${es(a)})`]];
if(m=/^(BCC|BCS|BEQ|BNE|BMI|BPL|BVC|BVS)A$/.exec(w))w=m[1];
if(MN.has(w)){a=a.replace(/,\s*$/,'').trim();if(!a||a==='A')return[[w,a]];
if(m=/^(.*),\s*([XY])$/.exec(a))return[[w,es(m[1])+','+m[2]]];return[[w,es(a)]]}
const W=()=>es(a),W1=()=>es(`<${a}>+1`),lo=()=>{const v=ex(a);return typeof v==='number'?'#'+fmt(v&255):'#<'+v},hi=()=>{const v=ex(a);return typeof v==='number'?'#'+fmt(v>>8&255):'#>'+v};
switch(w){
case'LDWD':return[['LDA',W()],['LDY',W1()]];case'LDWX':return[['LDA',W()],['LDX',W1()]];case'LDXY':return[['LDX',W()],['LDY',W1()]];
case'LDWDI':return[['LDA',lo()],['LDY',hi()]];case'LDWXI':return[['LDA',lo()],['LDX',hi()]];case'LDXYI':return[['LDX',lo()],['LDY',hi()]];
case'STWD':return[['STA',W()],['STY',W1()]];case'STWX':return[['STA',W()],['STX',W1()]];case'STXY':return[['STX',W()],['STY',W1()]];
case'CLR':return[['LDA','#0'],['STA',W()]];case'COM':return[['LDA',W()],['EOR','#$FF'],['STA',W()]];
case'PULWD':return[['PLA',''],['STA',W()],['PLA',''],['STA',W1()]];case'PSHWD':return[['LDA',W1()],['PHA',''],['LDA',W()],['PHA','']];
case'JEQ':return[['BNE','*+5'],['JMP',W()]];case'JNE':return[['BEQ','*+5'],['JMP',W()]];
case'INCW':{const l='INCW'+(++lq);return[['INC',W()],['BNE',l],['INC',W1()],[':'+l,'']]}
case'SYNCHK':return[['LDA',imm(a)],['JSR','SYNCHR']];
case'SKIP1':return[['.BYTE','$24']];case'SKIP2':return[['.BYTE','$2C']];
case'ACRLF':return[['.BYTE','13,10']];
case'ADR':return[['.WORD',es(a.replace(/^\((.*)\)$/,'$1'))]];
case'BLOCK':return[['.RES',es(a)]];case'ORG':return[['.ORG',es(a)]];case'EXP':return[['.BYTE',a.split(',').map(es).join(',')]];
case'XWD':return[['.BYTE',es(a.split(',')[1])]];
case'DT':return[['.BYTE',q2(a.slice(1,-1))]];case'DC':return[['.BYTE',dc(a.slice(1,-1))]];
case'DCI':Q++;return[['.BYTE',dc(a.slice(1,-1))]];case'DCE':Q+=2;return[['.BYTE',dc(a.slice(1,-1))]]}
return null}
const SKIP=/^(TITLE|SEARCH|SALL|PAGE|XLIST|LIST|\.XCREF|\.CREF|PRINTX|PURGE|END)$/;
// 1 文（ラベルの後ろ）を訳す
function stmt(label,body,com){
if(!body){if(label||com)emit(label,'','',com);return}
let m;
if(m=/^([A-Z$][A-Z0-9$]*)\s*==?\s*(.*)$/.exec(body)){const n=m[1].slice(0,6);if(n==='Q'){consts.delete('Q');if(Q!==null)consts.set('Q',Q);Q=known(m[2]);consts.set('Q',Q);return}
if(n in CONFIG)return;if(Q!==null)consts.set('Q',Q);const v=ex(m[2]);
if(typeof v==='number'){consts.set(n,v);if(assigned.has(n))out[assigned.get(n)]='';assigned.set(n,out.length);out.push((n.padEnd(8)+'= '+(v<0?'-'+(-v):fmt(v))).padEnd(24)+(com?' '+com:''))}
else out.push((n.padEnd(8)+'= '+v).padEnd(24)+(com?' '+com:''));return}
m=/^([.A-Z$][A-Z0-9$]*)(?=$|[\s("])\s*(.*)$/.exec(body);
if(m){const w=m[1],a=m[2].trim();if(w==='RADIX'){radix=+a;return}if(w==='SUBTTL'){out.push(';','; ===== '+a+' =====',';');return}if(SKIP.test(w)&&!(w==='END'&&label))return;
const r=ins(w,a);if(r){r.forEach(([op,ar],i)=>{if(op[0]===':')out.push(op.slice(1));else emit(i?'':label,op,ar,i?'':com)});return}}
emit(label,'.BYTE',es(body),com)}
// ---- 本体：条件・繰り返しを解きながら 1 行ずつ ----
let t=src.replace(/^\$Z::.*$/m,'').replace(/^IF2,<\n\tPURGE\tA,X,Y>\nIFNDEF.*\s*(END)?.*$/m,''),p=0;
function match(i){let d=0;for(;i<t.length;i++){if(t[i]==='<')d++;else if(t[i]==='>'&&--d===0)return i}throw new Error('> がない')}
let label='';
while(p<t.length){
if(t[p]==='\x01'){const e=t.indexOf('\n',p);out.push(t.slice(p+1,e));p=e+1;continue}
let m=/^[ \t]*/.exec(t.slice(p,p+80));let s=p+m[0].length;const rest=t.slice(s,s+400);
if(!label&&(m=/^([A-Z$%][A-Z0-9$]*):{1,2}!?/.exec(rest))){label=m[1].slice(0,6);p=s+m[0].length;continue}
if(m=/^IF([A-Z0-9]+)/.exec(rest)){const k=m[1];let lt=t.indexOf('<',s),cond;
if(k==='E'||k==='N'){const c=/^IF[EN]\s+/.exec(rest);let q=s+c[0].length,d=0,b=q;for(;;b++){if(t[b]==='<')d++;else if(t[b]==='>')d--;else if(t[b]===','&&d===0)break}
const v=known(t.slice(q,b));cond=k==='E'?v===0:v!==0;lt=t.indexOf('<',b)}else cond=false;
const e=match(lt);t=t.slice(0,p)+(cond?t.slice(lt+1,e):'')+t.slice(e+1);
if(!label&&/^[ \t]*(;[^\n]*)?\n/.test(t.slice(p,p+200))&&!cond){const nl=t.indexOf('\n',p);p=nl+1}else if(!label&&cond&&t[p]==='\n')p++;continue}
if(m=/^REPEAT\s+([^,]+),</.exec(rest)){const n=known(m[1]),lt=s+m[0].length-1,e=match(lt),b=t.slice(lt+1,e);const inl=!b.includes('\n');t=t.slice(0,p)+Array(n).fill('\t'+b.trim()).join('\n')+t.slice(e+1);continue}
if(/^DEFINE\b/.test(rest)){const e=match(t.indexOf('<',s));p=t.indexOf('\n',e)+1;continue}
if(m=/^COMMENT\s+(.)/.exec(rest)){const st=s+m[0].length,e=t.indexOf(m[1],st);for(const l of t.slice(st,e).split('\n'))out.push(l.trim()?'; '+l.replace(/\t/g,'    '):';');p=t.indexOf('\n',e)+1;continue}
let e=t.indexOf('\n',p);if(e<0)e=t.length;const line=t.slice(p,e);p=e+1;
if(!line.trim()&&label&&!t.slice(e-0,e).length){// ラベルだけの行
emit(label);label='';continue}
let c=-1;for(let i=0;i<line.length;i++){if(line[i]==='"'&&line[i+2]==='"'){i+=2;continue}if(line[i]===';'){c=i;break}}
const body=(c<0?line:line.slice(0,c)).trim(),com=c<0?'':line.slice(c).replace(/\t/g,' ').trimEnd();
if(!body&&!label){out.push(com);continue}
try{stmt(label,body,com)}catch(er){er.message+='  行: '+line;throw er}
label=''}
// ---- 前書き ----
const head=`; ============================================================
; BASIC M6502 8K VER 1.1 BY MICRO-SOFT  -- RETRO-6502 移植版
;   原本: https://github.com/microsoft/BASIC-M6502  (m6502.asm)
;   Copyright (c) Microsoft Corporation.  MIT License
;   原本は PDP-10 の MACRO-10 用。tools/convert-basic.mjs で MOS 標準表記に
;   変換し、[RETRO-6502] と書いた所に入出力などを足した。
; ============================================================
;
; --- 機種に依存する番地 ---
${EQU.map(([n,v,c])=>`${n.padEnd(8)}= $${v.toString(16).toUpperCase().padStart(v<256?2:4,'0')}`.padEnd(24)+';'+c).join('\n')}
;
; --- 構成 ---
${Object.entries(CONFIG).filter(([n])=>!['REALIO'].includes(n)).map(([n,v])=>`${n.padEnd(8)}= ${v>255?'$'+v.toString(16).toUpperCase().padStart(4,'0'):v}`).join('\n')}
;`;
const text=head+'\n'+out.join('\n').replace(/\n(;?\s*\n){3,}/g,'\n;\n').trimEnd()+'\n      .END ROMLOC\n';
if(/[`\\]|\$\{/.test(text))console.error('注意: エスケープが必要な文字があります');
fs.writeFileSync(outp,`// Microsoft BASIC for 6502 v1.1 (MIT License, Copyright (c) Microsoft Corporation) の移植版
// tools/convert-basic.mjs が m6502.asm から作ったファイルです。直接編集しないでください。
const BASIC_SRC=String.raw\`${text.replace(/`/g,"'")}\`;
`);
console.log('行数',text.split('\n').length);
