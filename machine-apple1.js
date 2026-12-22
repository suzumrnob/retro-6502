// Apple I（ファームウェアのソースは最初に使うときに組み立てる）
const APPLE1_SRC=()=>String.raw`;==============================================================
; RETRO-6502 MONITOR for APPLE I
;   Woz Monitor と同じ書き方で使えるオリジナルモニター。
;   Apple 社・Steve Wozniak 氏のコードは含みません（書き下ろし）。
;   FF1A FF1F FFDC FFE5 FFEF の入口番地だけを原本に合わせてあります。
;==============================================================
KBD     = $D010         ;キーボード データ
KBDCR   = $D011         ;キーボード 状態 (BIT7=入力あり)
DSP     = $D012         ;画面 (BIT7=1 の間は表示中)
DSPCR   = $D013
TAPOUT  = $C000         ;触れるとカセット出力が反転
TAPIN   = $C081         ;カセット入力で値が変わる
DKCMD   = $C7F0         ;ディスク 命令(書) / 結果(読, 0=成功)
DKPAR   = $C7F1         ;ディスク ファイル名を 1 文字ずつ
DKDAT   = $C7F2         ;ディスク データ
DKEOF   = $C7F3         ;ディスク BIT7=1 でデータ終わり
IN      = $0200         ;入力行
;--- ゼロページ ($24-$4F。BASIC はここを使わない) ---
XAM     = $24           ;見ている番地 / 転送の先頭
ST      = $26           ;書き込む番地 / 転送の終わり+1
VAL     = $28           ;打たれた 16 進数
YSAV    = $2A
MODE    = $2B
NAMP    = $2A           ;ファイル名の番地 (DOS)
MAGIC   = $2C           ;初期化済みの印
ADRF    = $2E           ;この行で番地が打たれたか
BYT     = $2E
CNT     = $2F
SPC     = $30           ;--- 保存したレジスタ ---
SA      = $32
SX      = $33
SY      = $34
SP      = $35
SS      = $36
BPL_    = $37           ;ブレークポイント 4 個 (下位・上位・元の命令)
BPH_    = $3B
BPO_    = $3F
BPON    = $43           ;$A5 なら BRK を埋め込み中
XQ      = $44           ;1命令実行の作業場所 (9)
LEN     = $4D
FMT     = $4E
OPC     = $4F
MWARM   = $0000         ;BASIC に戻る入口
;
;==============================================================
; カセット ROM  (ACI と同じ信号・同じ使い方。C100R で起動)
;   300.3FFW 書く   300.3FFR 読む
;   信号: 約 800Hz の先頭音、短い同期、0=2000Hz 1=1000Hz の 1 周期
;==============================================================
        .ORG $C100
ACI     LDA #'*'+$80
        JSR ECHO
        LDY #$FF
AKEY    INY
AKEY1   LDA KBDCR
        BPL AKEY1
        LDA KBD
        STA IN,Y
        JSR ECHO
        CMP #$8D
        BNE AKEY
        LDY #0
AITEM   LDA IN,Y
        CMP #$8D
        BEQ AEXIT
        JSR HEXV        ;数なら VAL に入る
        BCS ACMD
        JSR SHIFTV      ;1 つ前の値を先頭番地に
        JMP AITEM
ACMD    STY YSAV
        CMP #'W'+$80
        BEQ AWR
        CMP #'R'+$80
        BNE ANEXT
        JSR INCST
        JSR TREAD
        BCS AERR
ANEXT   LDY YSAV
        INY
        BNE AITEM
AWR     JSR INCST
        LDX #62         ;先頭音 約 10 秒
        JSR TWRITE
        JMP ANEXT
AERR    LDA #'E'+$80
        JSR ECHO
AEXIT   JMP ESC
; XAM から ST の手前までを書く。X = 先頭音の長さ (1 = 0.16 秒)
TWRITE  LDY #0
TWH     LDA #123        ;先頭音 半周期 625us
        JSR HALF
        DEY
        BNE TWH
        DEX
        BNE TWH
        LDA #36         ;同期 200us + 250us
        JSR HALF
        LDA #46
        JSR HALF
TWB     LDY #0
        LDA (XAM),Y
        STA BYT
        LDX #8
TW1     ASL BYT         ;最上位ビットから
        LDA #45         ;0: 250us x 2
        BCC TW2
        LDA #96         ;1: 500us x 2
TW2     PHA
        JSR HALF
        PLA
        JSR HALF
        DEX
        BNE TW1
        JSR INCXAM
        BCC TWB
        LDA #46
HALF    SEC             ;A x 5 サイクル待って反転
HALF1   SBC #1
        BNE HALF1
        BIT TAPOUT
        RTS
; XAM から ST の手前まで読む。C=1 なら失敗かキーで中止
TREAD   LDX #0
TR1     JSR RHALF
        BCC TR2
        LDX #0          ;信号がない。キーが押されたら中止
        BIT KBDCR
        BPL TR1
        LDA KBD
TRFAIL  SEC
        RTS
TR2     CMP #30         ;長い = 先頭音
        BCC TR3
        INX
        BNE TR1
        DEX
        BNE TR1
TR3     CPX #64         ;十分に続いた後の短い音 = 同期
        LDX #0
        BCC TR1
        JSR RHALF
        BCS TRFAIL
TRB     LDX #8
TRB1    JSR RHALF
        BCS TRFAIL
        STA LEN
        JSR RHALF
        BCS TRFAIL
        ADC LEN         ;1 周期の長さで 0 と 1 を見分ける
        CMP #52
        ROL BYT
        DEX
        BNE TRB1
        LDY #0
        LDA BYT
        STA (XAM),Y
        JSR INCXAM
        BCC TRB
        CLC
        RTS
RHALF   LDY #0          ;入力が変わるまでの長さ → A (x14 サイクル)
RH1     INY
        BEQ TRFAIL
        LDA TAPIN
        CMP CNT
        BEQ RH1
        STA CNT
        TYA
        CLC
        RTS
        .ORG $C1FA
        JMP TWRITE      ;C1FA
        JMP TREAD       ;C1FD
;
;==============================================================
; DOS ROM
;==============================================================
        .ORG $C800
${FW.dos({top:'$C0'})};
; ----- 逆アセンブル用の表 -----
        .ORG $CA00
${FW.tables};
; ----- モニター本体 -----
        .ORG $F800
${FW.monitor({help:['300.30F DUMP     300:A9 00 STORE','300R RUN  300L LIST  300S STEP','300K BREAK  U CLEAR  X REGS  G GO','/CAT /LOAD N /SAVE N 300.3FF /RUN N','D400R BASIC  Q RETURN  C100R TAPE']})};--- 1 行入力 ---
MRDLN   LDY #0
RDKEY   LDA KBDCR
        BPL RDKEY
        LDA KBD
        CMP #'_'+$80    ;1 文字消す
        BEQ RUBOUT
        CMP #$9B        ;ESC
        BEQ BAD
        STA IN,Y
        JSR ECHO
        CMP #$8D
        BEQ MRDX
        INY
        BPL RDKEY
BAD     PLA
        PLA
        JMP ESC
RUBOUT  JSR ECHO
        DEY
        BPL RDKEY
        LDA #$8D
        JSR ECHO
        JMP MRDLN
MRDX    RTS
IRQ     STA SA
        PLA
        PHA
        AND #$10
        BNE IRQ1
        LDA SA          ;IRQ は使っていないので戻るだけ
        RTI
IRQ1    JMP BREAK;
;==============================================================
; 入口とベクタ
;==============================================================
        .ORG $FF00
RESET   CLD
        LDX #$FF
        TXS
        LDA #$7F        ;PIA: 画面 7 ビット出力
        STA DSP
        LDA #$A7
        STA KBDCR
        STA DSPCR
        JSR INITMN
        JMP ESC
        .ORG $FF1A
ESC     LDA #'\'+$80    ;FF1A 「\」を出して入力待ちへ
        JSR ECHO
GETLIN  JMP GETLN       ;FF1F 入力待ち
; 1 文字表示。A X Y を変えない
ECHO1   BIT DSP         ;前の文字の表示が終わるまで待つ
        BMI ECHO1
        STA DSP
        RTS
; A を 16 進 2 桁で表示。X Y を変えない
PRBYT1  PHA
        LSR A
        LSR A
        LSR A
        LSR A
        JSR PRHEX1
        PLA
PRHEX1  AND #$0F
        CMP #10
        BCC PRH2
        ADC #6
PRH2    ADC #'0'+$80
        JMP ECHO
        .ORG $FFDC
PRBYTE  JMP PRBYT1      ;FFDC
        .ORG $FFE5
PRHEX   JMP PRHEX1      ;FFE5
        .ORG $FFEF
ECHO    JMP ECHO1       ;FFEF
        .ORG $FFFA
        .WORD RESET     ;NMI
        .WORD RESET     ;RESET
        .WORD IRQ       ;IRQ / BRK
        .END RESET
`;
{
// 40 桁 x 24 行の端末。大文字・数字・記号の 64 文字だけで、画面の書き換えはできず下から順に送る
class Apple1Term{
constructor(){this.cols=40;this.rows=24;this.clear()}
clear(){this.buf=Array.from({length:24},()=>Array(40).fill(' '));this.cx=this.cy=0;this.dirty=true}
nl(){this.cx=0;if(++this.cy>=24){this.buf.shift();this.buf.push(Array(40).fill(' '));this.cy=23}}
put(v){v&=127;this.dirty=true;if(v===13)return this.nl();if(v<32)return;if(v>=96)v-=32;this.buf[this.cy][this.cx]=String.fromCharCode(v);if(++this.cx>=40)this.nl()}
get cursor(){return'@'}}
MACHINES.apple1={
id:'apple1',name:'Apple I',clock:1022727,cols:40,rows:24,ramTop:0xc000,
// 電源を入れた後に自動で打つ文字
boots:[{id:'mon',name:'モニター',keys:''},{id:'basic',name:'BASIC',keys:'D400R\r49152\r\r'}],
basic:{cold:'D400R\r49152\r\r',txttab:0x401},
run:a=>({boot:'mon',keys:Asm6502.hex(a,4)+'R\r'}),
files:['basic-apple1.js'],romBase:0xff00,firmware:APPLE1_SRC,
samples:()=>SAMPLES_APPLE1,basicSamples:()=>BASIC_APPLE1,
tapeHelp:`<table>
<tr><td>BASIC</td><td>SAVE で書く。NEW のあと LOAD で読む（名前は付けません）</td></tr>
<tr><td>モニター</td><td>C100R と打つと「*」が出ます。続けて 300.3FFW で書く、300.3FFR で読む。終わると「\\」が出てモニターに戻ります。読めないと「E」が出ます</td></tr>
<tr><td>中止</td><td>信号を待っているときに何かキーを押す</td></tr>
</table>`,tapeNote:'信号は Apple I のカセットインターフェース（ACI）と同じ方式です。約 800Hz の先頭音のあと、0 を 2000Hz、1 を 1000Hz の 1 周期で表します。',
hint:'モニターは「300.30F」のように打ちます（一覧は「?」）。BASIC は上のメニューで選ぶか、モニターで「D400R」。Backspace は実機と同じく「_」と表示されます。貼り付けもできます。',
romNote:'お手持ちの Woz Monitor（256 バイト）を FF00 に置いて使うこともできます。このサイトに原本は含まれていません。FF00 だけを差し替えた場合も、BASIC・カセット・ディスクはそのまま使えます（/ や L S K などの追加命令は内蔵モニターだけの機能です）。',
help:`<h3>はじめに</h3>
<p>1976 年の Apple I を再現しています。電源を入れるとモニターが「\\」を出して待ちます。上のメニューで「BASIC」を選ぶと、BASIC が自動で起動します。画面は 40 桁 24 行、文字は大文字・数字・記号の 64 種類だけです。</p>
<h3>モニター（Woz Monitor と同じ書き方）</h3>
<table>
<tr><td>300</td><td>番地の中身を見る。番地は 16 進数で、空白で区切って並べられます</td></tr>
<tr><td>300.30F</td><td>範囲を見る。「.31F」だけなら、前の続きから</td></tr>
<tr><td>300:A9 00 20</td><td>書き込む。次の行を「:」で始めると続きに書きます</td></tr>
<tr><td>300R</td><td>実行</td></tr>
</table>
<h3>追加した命令</h3>
<table>
<tr><td>300L / L</td><td>逆アセンブルを 20 行 / 続き</td></tr>
<tr><td>300S / S</td><td>1 命令だけ実行してレジスタと次の命令を表示 / 続き。SSSS と並べると 4 命令。ROM の中も進めます</td></tr>
<tr><td>300K / K</td><td>ブレークポイントを置く（4 つまで、RAM だけ）/ 一覧</td></tr>
<tr><td>300U / U</td><td>ブレークポイントを外す / 全部外す</td></tr>
<tr><td>G / 300G</td><td>止まった所から続ける / レジスタはそのままで 300 番地から</td></tr>
<tr><td>X</td><td>レジスタの表示。32:41 のように書き込むと変更できます（$30-31 PC、$32 A、$33 X、$34 Y、$35 P、$36 S）</td></tr>
<tr><td>?</td><td>命令の一覧</td></tr>
<tr><td>/CAT</td><td>ファイル一覧。/CAT H1: のようにドライブを指定できます</td></tr>
<tr><td>/SAVE 名前 300.3FF</td><td>機械語を保存</td></tr>
<tr><td>/LOAD 名前</td><td>元の番地に読み込む。/RUN 名前 なら続けて実行</td></tr>
<tr><td>/DEL 名前</td><td>ファイルを消す</td></tr>
<tr><td>C100R</td><td>カセット（「カセット」タブに説明）</td></tr>
<tr><td>D400R / Q</td><td>BASIC を起動 / プログラムを残したまま BASIC に戻る</td></tr>
</table>
<p>モニターのブレークポイントは BRK 命令を埋め込む方式です。右の逆アセンブルの行をクリックして置くブレークポイントは、エミュレータ自身が止まります（ROM にも置けます）。</p>
<h3>Microsoft BASIC v1.1</h3>
<p>Microsoft が 2025 年に MIT ライセンスで公開した 6502 用 BASIC（1976～78 年）のソースを移植したものです。起動すると MEMORY SIZE? と TERMINAL WIDTH? を聞きます。どちらも Enter だけで構いません。</p>
<table>
<tr><td>文</td><td>PRINT(?) INPUT GET LET IF THEN GOTO GOSUB RETURN ON FOR TO STEP NEXT READ DATA RESTORE DIM DEF FN POKE WAIT REM STOP END</td></tr>
<tr><td>命令</td><td>RUN LIST NEW CLEAR CONT SAVE LOAD CATALOG BYE</td></tr>
<tr><td>関数</td><td>SGN INT ABS SQR RND SIN COS TAN ATN LOG EXP PEEK FRE POS USR LEN STR$ VAL ASC CHR$ LEFT$ RIGHT$ MID$ TAB( SPC(</td></tr>
<tr><td>変数</td><td>名前は先頭 2 文字だけ区別。A（実数 9 桁）、A%（整数）、A$（文字列）</td></tr>
</table>
<h3>BASIC に追加した命令</h3>
<table>
<tr><td>SAVE "名前"</td><td>D1: に保存。"D2:名前" "H1:名前" でドライブを指定。同じ名前があれば上書き</td></tr>
<tr><td>LOAD "名前"</td><td>読み込む</td></tr>
<tr><td>SAVE / LOAD</td><td>名前なしならカセット</td></tr>
<tr><td>CATALOG</td><td>D1: の一覧。CATALOG "H1:" でドライブを指定</td></tr>
<tr><td>BYE</td><td>モニターへ戻る</td></tr>
</table>
<p>打ち間違いは Backspace（「_」と表示され、1 文字消えます）、行ごと取り消すのは「@」、実行の中断は <kbd>Ctrl</kbd>+<kbd>C</kbd>。INPUT の入力待ちは Enter だけで中断します。エラーは 2 文字で出ます：SN 文法、FC 値の範囲外、OV あふれ、OM メモリ不足、US 行がない、BS 添字の範囲外、DD 二重の DIM、/0 ゼロ除算、TM 型違い、LS 文字列が長い、ST 文字列の式が複雑すぎる、OD DATA 不足、NF NEXT だけある、RG RETURN だけある、ID 直接は使えない、CN 続けられない、UF 関数が未定義、IO 入出力。FRE(0) は 32767 を超えると負の数になるので、65536 を足してください（原本のとおり）。</p>
<h3>メモリと入出力</h3>
<table>
<tr><td>0000-BFFF</td><td>RAM 48KB。$24-$4F はモニターとディスク、$00-$23 と $50-$FF は BASIC、$0200-$027F は入力行が使います</td></tr>
<tr><td>0300-03FF</td><td>機械語を置くのにおすすめの場所。BASIC も使いません（BASIC のプログラムは 0401 から）</td></tr>
<tr><td>C000-C1FF</td><td>カセット（ACI 互換）。C000 に触れると出力が反転、C081 で入力を見る</td></tr>
<tr><td>C7F0-C7F3</td><td>仮想ディスク装置（オリジナル。命令/結果、名前、データ、終わりの印）</td></tr>
<tr><td>C800-CFFF</td><td>DOS ROM と逆アセンブル用の表</td></tr>
<tr><td>D010 / D011</td><td>キーボードの文字（最上位ビットは 1）/ 入力があれば最上位ビットが 1</td></tr>
<tr><td>D012</td><td>画面へ 1 文字。最上位ビットが 1 の間は表示中</td></tr>
<tr><td>D400-F7FF</td><td>BASIC</td></tr>
<tr><td>F800-FFFF</td><td>モニター</td></tr>
</table>
<h3>プログラムから使える入口（Woz Monitor と同じ番地）</h3>
<table>
<tr><td>FFEF ECHO</td><td>A の文字を表示（最上位ビットを 1 にしておく）。A X Y は変わりません</td></tr>
<tr><td>FFDC PRBYTE</td><td>A を 16 進 2 桁で表示</td></tr>
<tr><td>FFE5 PRHEX</td><td>A の下 4 ビットを 16 進 1 桁で表示</td></tr>
<tr><td>FF1F / FF1A</td><td>モニターへ戻る（FF1A は「\\」を表示してから）</td></tr>
</table>
`,
isRom:a=>a>=0xc100,
create(host){
const mem=new Uint8Array(65536),term=new Apple1Term(),cass=new Cassette(1022727),disk=new DiskController();
let protect=true,typed=[],pasted=[],kbd=0,flag=false,kcr=0,dcr=0,busy=0,lastPoll=-1e9,polls=0,idle=0;
const M={mem,term,cass,disk,slowScreen:false,
get idle(){return idle},set idle(v){idle=v},
ready:()=>idle>200&&!typed.length&&!pasted.length,
get protect(){return protect},set protect(v){protect=v},
get queued(){return pasted.length+typed.length},
key(c){c=c>=97&&c<=122?c-32:c;if(c===8||c===127)c=95;if(c===3)pasted=[];typed.push(c)},
// 貼り付けた文字は、プログラムが入力待ちのときだけ 1 文字ずつ渡す
paste(s){for(const ch of s.replace(/\r\n?|\n/g,'\r')){let c=ch.charCodeAt(0);if(c>127||(c<32&&c!==13&&c!==27))continue;if(c>=97&&c<=122)c-=32;pasted.push(c)}},
flushKeys(){typed=[];pasted=[];flag=false},
reset(){flag=false;typed=[];pasted=[];kcr=dcr=0;busy=0},
frame(t){cass.tick(t)},
rd(a){
if(a<0xc000)return mem[a];
if(a<0xc200){// ACI：C000-C0FF は同じ ROM が見えるが、前半は出力の反転、後半は入力で A0 が変わる
if(a>=0xc100)return mem[a];
if(a<0xc080){cass.toggle(host.cycles());return mem[a+0x100]}
return mem[(cass.input(host.cycles())?a&~1:a)+0x100]}
if(a>=0xd000&&a<0xd100)switch(a&3){
case 0:flag=false;return kbd|0x80;
case 1:{const t=host.cycles();if(t-lastPoll<=40)polls++;else polls=0;lastPoll=t;
if(!flag){if(typed.length){kbd=typed.shift();flag=true}else if(pasted.length&&polls>=3){kbd=pasted.shift();flag=true}else if(polls>=3)idle++;else idle=0}
if(flag){idle=0;polls=0}return(flag?0x80:0)|(kcr&0x7f)}
case 2:return mem[0xd012]&0x7f|(host.cycles()<busy?0x80:0);
case 3:return dcr&0x7f}
if(a>=0xc7f0&&a<0xc7f4)return disk.rd(a&3);
return mem[a]},
wr(a,v){
if(a<0xc000){mem[a]=v;return}
if(a<0xc080){cass.toggle(host.cycles());return}
if(a>=0xd000&&a<0xd100){switch(a&3){case 1:kcr=v;break;case 2:if(dcr&4){mem[0xd012]=v;term.put(v);idle=0;busy=M.slowScreen?host.cycles()+17045:0}break;case 3:dcr=v}return}
if(a>=0xc7f0&&a<0xc7f4){disk.wr(a&3,v);return}
if(!protect&&a>=0xc200)mem[a]=v},
// ROM に組み込みソフトを置く。シンボル表を返す
loadRoms(){mem.fill(0xff,0xc100);const s=new Map(),used=new Set();for(const src of[APPLE1_SRC(),BASIC_SRC]){const r=Asm6502.assemble(src);if(r.errors.length)throw new Error('ROM: '+r.errors[0].line+' '+r.errors[0].msg);for(const[a,b]of r.bytes)if(a>=0xc100){if(used.has(a))throw new Error('ROM が重なっています: '+a.toString(16));used.add(a);mem[a]=b}for(const[k,v]of r.sym)if(!s.has(k)||src===BASIC_SRC)s.set(k,v)}mem[0xc7f0]=mem[0xc7f1]=mem[0xc7f2]=mem[0xc7f3]=0;M.sym=s;return s}};
return M}};
}
