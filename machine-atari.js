// Atari 800（RAM 32KB ＋ 16KB カートリッジ）。OS は自由に配布できる AltirraOS（Avery Lee 氏）を使う
let AT_BSYM=null,AT_WORDS=null;
const ATARI_SRC=()=>{const s=AT_BSYM||(AT_BSYM=Asm6502.assemble(BASIC_SRC).sym);
const eq=['CHRGOT','CHRGET','LET','FRMNUM','GETADR','GETBYT','CHKCOM','FCERR','CATLOG','LINNUM','TXTPTR','TXTTAB','VARTAB','MEMSIZ','READY','START','RUNC','LNKPRG','SCRTCH','IOERR2','CRDO'].map(n=>`${n.padEnd(8)}= $${Asm6502.hex(s.get(n),4)}`).join('\n');
// 追加する文の名前を、予約語を含めて保存形式に直す（例: POSITION の中の POS と ON）
const enc=n=>{const o=[];let p=0;while(p<n.length){const k=AT_WORDS.findIndex(w=>n.startsWith(w,p));if(k<0)o.push("'"+n[p++]+"'");else{o.push('$'+Asm6502.hex(128+k,2));p+=AT_WORDS[k].length}}return o.join(',')};
return String.raw`;==============================================================
; RETRO-6502 MONITOR / GRAPHICS / SOUND / DOS for ATARI 800
;   オリジナル。Atari 社のコードは含みません。カートリッジ $8000-$BFFF
;==============================================================
;--- BASIC の中の番地（組み立てのときに自動で入る） ---
${eq}
;--- OS の変数 ---
WARMST  = $08
BRKKEY  = $11
XAM     = $43           ;ディスク用に空いている場所を使う
ST      = $45
VAL     = $47
NAMP    = $04
SPC     = $06
ROWCRS  = $54
COLCRS  = $55
VBREAK  = $0206
COLOR0  = $02C4
ATACHR  = $02FB
ICCOM   = $0342
ICBAL   = $0344
ICBAH   = $0345
ICPTL   = $0346
ICBLL   = $0348
ICBLH   = $0349
ICAX1   = $034A
ICAX2   = $034B
CIOV    = $E456
AUDF1   = $D200
AUDC1   = $D201
AUDCTL  = $D208
SKCTL   = $D20F
DKCMD   = $D5F0         ;仮想ディスク装置（オリジナル）
DKPAR   = $D5F1
DKDAT   = $D5F2
DKEOF   = $D5F3
;--- 作業場所 ---
IN      = $0580
CURCOL  = $04A3         ;COLOR の値
MAGIC   = $04A4
MODE    = $04A6
YSAV    = $04A7
ADRF    = $04A8
BYT     = $04A8
CNT     = $04A9
SA      = $04AA
SX      = $04AB
SY      = $04AC
SP      = $04AD
SS      = $04AE
BPL_    = $04AF
BPH_    = $04B3
BPO_    = $04B7
BPON    = $04BB
XQ      = $04BC
LEN     = $04C5
FMT     = $04C6
OPC     = $04C7
BINIT   = $04C8         ;BASIC を起動済みの印
TLEN    = $04C9
EATCR   = $04A0
ESAVX   = $04CB
ESAVY   = $04CC
;
        .ORG $A800
${FW.monitor({help:['300.30F DUMP    300:A9 00 STORE','300R RUN 300L LIST 300S STEP','300K BREAK U CLEAR X REGS G GO','/CAT /LOAD N /SAVE N 300.3FF','/RUN N /DEL N   Q TO BASIC']})}${FW.tables};
;==============================================================
; B800: 入口
;==============================================================
        .ORG $B800
CSTART  JMP CRUN        ;B800 カートリッジの起動
CINIT   RTS             ;B803
        NOP
        NOP
        RTS             ;B806
        NOP
        NOP
        RTS             ;B809
        NOP
        NOP
        JMP MONIN       ;B80C
        JMP SETNAM      ;B80F
        JMP DSAVE       ;B812
        JMP DLOAD       ;B815
        JMP DCAT        ;B818
        JMP DERR        ;B81B
        JMP XLETC       ;B81E
        JMP TSAVE       ;B821
        JMP TLOAD       ;B824
CRUN    LDA #<BRKENT
        STA VBREAK
        LDA #>BRKENT
        STA VBREAK+1
        LDA WARMST      ;SYSTEM RESET ならプログラムを残す
        BEQ CRUN1
        LDA BINIT
        CMP #$65
        BEQ MWARM
CRUN1   LDA #$65
        STA BINIT
        LDA #0
        STA EATCR
        STA CURCOL
        STA MAGIC
        JMP $8000
MWARM   LDX #$FF
        TXS
        JMP READY
MONIN   JSR INITMN
ESC     LDA #'\'+$80
        JSR ECHO
GETLIN  JMP GETLN
BRKENT  PLA             ;BRK 命令
        STA SA
        CLI
        LDA MAGIC
        CMP #$65
        BEQ BRKE1
        TXA
        PHA
        LDA SA
        PHA
        JSR INITMN
        PLA
        STA SA
        PLA
        TAX
BRKE1   JMP BREAK
MRDLN   LDX #0          ;1 行入力（画面エディタ）→ IN
        LDA #5
        STA ICCOM
        LDA #<IN
        STA ICBAL
        LDA #>IN
        STA ICBAH
        LDA #100
        STA ICBLL
        LDA #0
        STA ICBLH
        JSR CIOV
        LDY #0          ;EOL を CR に、最上位ビットを立てる
MRD1    LDA IN,Y
        CMP #$9B
        BEQ MRD2
        CMP #$61        ;小文字は大文字に
        BCC MRD3
        CMP #$7B
        BCS MRD3
        AND #$DF
MRD3    ORA #$80
        STA IN,Y
        INY
        CPY #99
        BNE MRD1
MRD2    LDA #$8D
        STA IN,Y
        LDA #1
        STA EATCR
        RTS
ECHO    PHA             ;A X Y は変わらない
        STX ESAVX
        STY ESAVY
        AND #$7F
        CMP #13
        BNE ECHO1
        LDA EATCR       ;入力の Enter で改行済み
        BNE ECHO2
        LDA #$9B
ECHO1   JSR EPUTC
ECHO2   LDA #0
        STA EATCR
        LDX ESAVX
        LDY ESAVY
        PLA
        RTS
EPUTC   TAY
        LDA ICPTL+1
        PHA
        LDA ICPTL
        PHA
        TYA
        LDX #0
        LDY #$92
        RTS
PRBYTE  PHA
        LSR A
        LSR A
        LSR A
        LSR A
        JSR PRHEX
        PLA
PRHEX   AND #$0F
        CMP #10
        BCC PRH1
        ADC #6
PRH1    ADC #'0'+$80
        JMP ECHO
${FW.dos({top:'$80'})}${FW.ext([[enc('CATALOG'),'CATLOG'],[enc('GRAPHICS'),'XGRAPH'],[enc('PLOT'),'XPLOT'],[enc('DRAWTO'),'XDRAW'],[enc('FILLTO'),'XFILL'],[enc('COLOR'),'XCOLOR'],[enc('SETCOLOR'),'XSETC'],[enc('POSITION'),'XPOS'],[enc('SOUND'),'XSOUND'],[enc('CALL'),'XCALL']])};
;--- 追加した文 ---
XGRAPH  JSR GETBYT      ;GRAPHICS n
        TXA
        PHA
        LDX #$60
        LDA #12
        STA ICCOM,X
        JSR CIOV
        LDX #$60
        LDA #3
        STA ICCOM,X
        LDA #<SNAME
        STA ICBAL,X
        LDA #>SNAME
        STA ICBAH,X
        PLA
        PHA
        AND #$30        ;+16 で全画面、+32 で消さない
        EOR #$10
        ORA #$0C
        STA ICAX1,X
        PLA
        AND #$0F
        STA ICAX2,X
        JSR CIOV
        BMI XERR
        RTS
XERR    JMP FCERR
SNAME   .BYTE 'S:',$9B
XY      JSR FRMNUM      ;「X,Y」→ COLCRS ROWCRS
        JSR GETADR
        LDA LINNUM
        PHA
        LDA LINNUM+1
        PHA
        JSR CHKCOM
        JSR GETBYT
        STX ROWCRS
        PLA
        STA COLCRS+1
        PLA
        STA COLCRS
        RTS
XPOS    JMP XY          ;POSITION X,Y
XCOLOR  JSR GETBYT      ;COLOR n
        STX CURCOL
        RTS
XPLOT   JSR XY          ;PLOT X,Y
        LDX #$60
        LDA #11
        STA ICCOM,X
        LDA #0
        STA ICBLL,X
        STA ICBLH,X
        LDA CURCOL
        JSR CIOV
        BMI XERR
        RTS
XFILL   LDA #18         ;FILLTO X,Y
        .BYTE $2C
XDRAW   LDA #17         ;DRAWTO X,Y
        PHA
        JSR XY
        LDA CURCOL
        STA ATACHR
        STA $02FD       ;塗る色
        LDX #$60
        PLA
        STA ICCOM,X
        LDA #12
        STA ICAX1,X
        LDA #0
        STA ICAX2,X
        JSR CIOV
        BMI XERR
        RTS
XSETC   JSR GETBYT      ;SETCOLOR 番号,色あい,明るさ
        CPX #5
        BCS XERR
        TXA
        PHA
        JSR CHKCOM
        JSR GETBYT
        TXA
        ASL A
        ASL A
        ASL A
        ASL A
        PHA
        JSR CHKCOM
        JSR GETBYT
        PLA
        STX ESAVX
        CLC
        ADC ESAVX
        TAY
        PLA
        TAX
        TYA
        STA COLOR0,X
        RTS
XERR2   JMP FCERR
XSOUND  JSR GETBYT      ;SOUND 声,高さ,音色,大きさ
        CPX #4
        BCS XERR2
        TXA
        ASL A
        PHA
        JSR CHKCOM
        JSR GETBYT
        TXA
        PHA
        JSR CHKCOM
        JSR GETBYT
        TXA
        ASL A
        ASL A
        ASL A
        ASL A
        PHA
        JSR CHKCOM
        JSR GETBYT
        TXA
        AND #$0F
        STA ESAVX
        PLA
        ORA ESAVX
        STA ESAVY
        LDA #0
        STA AUDCTL
        LDA #3
        STA SKCTL
        PLA
        TAY
        PLA
        TAX
        TYA
        STA AUDF1,X
        LDA ESAVY
        STA AUDC1,X
        RTS
XCALL   JSR FRMNUM      ;CALL 番地
        JSR GETADR
        JMP (LINNUM)
;--- カセット（OS の C: を使う。長さ 2 バイトとプログラム） ---
COPEN   PHA             ;A=4 読む / 8 書く
        LDX #0
COP1    LDA CMSG,X
        BEQ COP2
        JSR ECHO
        INX
        BNE COP1
COP2    LDX #$10
        LDA #12
        STA ICCOM,X
        JSR CIOV
        LDX #$10
        LDA #3
        STA ICCOM,X
        LDA #<CNAME
        STA ICBAL,X
        LDA #>CNAME
        STA ICBAH,X
        PLA
        STA ICAX1,X
        LDA #$80        ;短い間隔で続けて書く
        STA ICAX2,X
        JMP CIOV
CNAME   .BYTE 'C:',$9B
CMSG    .BYTE 'P'+$80,'R'+$80,'E'+$80,'S'+$80,'S'+$80,$A0,'R'+$80,'E'+$80,'T'+$80,'U'+$80,'R'+$80,'N'+$80,$8D,0
CCLOSE  LDX #$10
        LDA #12
        STA ICCOM,X
        JMP CIOV
CXFER   LDX #$10        ;A=命令。XAM から ST の手前まで
        STA ICCOM,X
        LDA XAM
        STA ICBAL,X
        LDA XAM+1
        STA ICBAH,X
        SEC
        LDA ST
        SBC XAM
        STA ICBLL,X
        LDA ST+1
        SBC XAM+1
        STA ICBLH,X
        JMP CIOV
CLEN    LDA #<TLEN      ;長さの 2 バイト
        STA XAM
        LDA #>TLEN
        STA XAM+1
        STA ST+1
        LDA #<TLEN+2
        STA ST
        RTS
TSAVE   SEC
        LDA VARTAB
        SBC TXTTAB
        STA TLEN
        LDA VARTAB+1
        SBC TXTTAB+1
        STA TLEN+1
        LDA #8
        JSR COPEN
        BMI TERR
        JSR CLEN
        LDA #11
        JSR CXFER
        BMI TERR
        LDA TXTTAB
        STA XAM
        LDA TXTTAB+1
        STA XAM+1
        LDA VARTAB
        STA ST
        LDA VARTAB+1
        STA ST+1
        LDA #11
        JSR CXFER
        BMI TERR
        JSR CCLOSE
        BMI TERR
        RTS
TERR    JSR CCLOSE
        LDA #$80
        STA BRKKEY
        JMP IOERR2
TLOAD   LDA #4
        JSR COPEN
        BMI TERR
        JSR CLEN
        LDA #7
        JSR CXFER
        BMI TERR
        CLC
        LDA TXTTAB
        STA XAM
        ADC TLEN
        STA ST
        LDA TXTTAB+1
        STA XAM+1
        ADC TLEN+1
        STA ST+1
        BCS TERR
        CMP MEMSIZ+1
        BCS TERR
        LDA #7
        JSR CXFER
        BMI TERRN
        JSR CCLOSE
        LDA ST
        STA VARTAB
        LDA ST+1
        STA VARTAB+1
        JSR RUNC
        JSR LNKPRG
        JMP READY
TERRN   JSR SCRTCH      ;途中で失敗したら NEW の状態に
        JMP TERR
        .ORG $BFFA
        .WORD CSTART
        .BYTE 0,4       ;カートリッジを起動（ディスクからは起動しない）
        .WORD CINIT
        .END CSTART
`};
MACHINES.atari={
id:'atari',name:'Atari 800',clock:1789773,files:['os-atari.js','basic-atari.js'],screen:{w:352,h:240,cssW:704,cssH:480},sound:true,joystick:true,
ramTop:0x8000,isRom:a=>(a>=0x8000&&a<0xc000)||a>=0xd800,romBase:0xd800,memStart:0x600,firmware:ATARI_SRC,
boots:[{id:'basic',name:'BASIC',keys:''},{id:'mon',name:'モニター',keys:'BYE\r'}],bootWait:true,
basic:{cold:'',txttab:0x701,ctrl:{CLEAR:0x7d,UP:0x1c,DOWN:0x1d,LEFT:0x1e,RIGHT:0x1f,BELL:0xfd,ESC:0x1b}},
samples:()=>SAMPLES_ATARI,basicSamples:()=>[...BASIC_ATARI,...BASIC_SAMPLES],
hint:'画面のどこでも、カーソルを動かして書き直し、Enter を押すとその行が入力されます。中断（BREAK）は Ctrl+C か F6、START・SELECT・OPTION は F2・F3・F4。グラフィックから戻すには「GRAPHICS 0」。モニターは「BYE」。',
romNote:'実機の OS（10KB）をお持ちなら D800 に、BASIC などのカートリッジ（8KB）は A000 に、16KB のものは 8000 に読み込めます。このサイトに Atari 社の ROM は含まれていません。内蔵の OS は、自由に配布できる AltirraOS 3.11（Avery Lee 氏）です。ディスクのイメージ（.ATR）には対応していません。',
tapeHelp:`<table><tr><td>BASIC</td><td>SAVE か LOAD と打つと、音が鳴って「PRESS RETURN」と出ます。Enter を押すと始まります（名前は付けません）</td></tr><tr><td>中止</td><td>Ctrl+C（BREAK）</td></tr></table>`,tapeNote:'信号は Atari 410 レコーダーと同じ方式です。毎秒約 600 ビットで、1 を 5327Hz、0 を 3995Hz の音で表します。先頭音が約 20 秒あります。',
help:`<h3>はじめに</h3>
<p>1979 年の Atari 800 です（NTSC、RAM 32KB ＋ 16KB カートリッジ）。画面を作る ANTIC と GTIA、音とキーボードの POKEY を走査線ごとに再現しているので、走査線の途中で色を変える技や、プレイヤー／ミサイル（スプライト）も動きます。OS は Avery Lee 氏の AltirraOS、BASIC カートリッジは Microsoft が公開したソースから作りました。Atari 社の BASIC とは別のものです。</p>
<h3>キーボード</h3>
<table>
<tr><td>矢印　Backspace</td><td>カーソルを動かす / 1 文字消す</td></tr>
<tr><td>Shift+Backspace　Home</td><td>1 行消す / 画面を消す</td></tr>
<tr><td>Insert　Delete</td><td>1 文字分あける / カーソルの文字を消す</td></tr>
<tr><td>Ctrl+C か F6</td><td>BREAK。実行を中断</td></tr>
<tr><td>F2　F3　F4</td><td>START　SELECT　OPTION</td></tr>
<tr><td>CapsLock</td><td>小文字と大文字の切り替え（BASIC の命令は大文字で）</td></tr>
</table>
<p>上のメニューで「矢印：ジョイスティック」を選ぶと、矢印キーがジョイスティック 1、Z がボタンになります。</p>
<h3>BASIC</h3>
<table>
<tr><td>GRAPHICS n</td><td>画面の種類。0 文字、1・2 大きな文字、3・5・7 が 4 色、4・6 が 2 色、8 が 320x192、9 が 16 段階の明るさ、10 が 9 色、11 が 16 の色あい。+16 で下の文字欄なし、+32 で画面を消さない</td></tr>
<tr><td>COLOR n　PLOT x,y　DRAWTO x,y</td><td>描く色 / 点 / 線</td></tr>
<tr><td>FILLTO x,y</td><td>線を引きながら右側を塗る</td></tr>
<tr><td>SETCOLOR 番号,色あい,明るさ</td><td>番号 0～4、色あい 0～15、明るさ 0～14</td></tr>
<tr><td>POSITION x,y</td><td>カーソルの位置</td></tr>
<tr><td>SOUND 声,高さ,音色,大きさ</td><td>声 0～3、高さ 0～255（121 が中央のド）、音色 10 が澄んだ音、大きさ 0～15。SOUND 0,0,0,0 で止める</td></tr>
<tr><td>CALL 番地</td><td>機械語を呼ぶ</td></tr>
<tr><td>SAVE "名前"　LOAD "名前"</td><td>仮想ディスク。"D2:名前" "H1:名前" でドライブを指定。名前なしならカセット</td></tr>
<tr><td>CATALOG "H1:"</td><td>一覧。省略すると D1:</td></tr>
<tr><td>BYE</td><td>モニターへ</td></tr>
</table>
<p>STICK などの関数はないので、PEEK(632) でジョイスティック（上 14 下 13 左 11 右 7、離すと 15）、PEEK(644) でボタン（押すと 0）を調べます。画面用に 6000～7FFF 番地を空けてあるので、BASIC が使えるのは約 22KB です。</p>
<h3>モニター</h3>
`+HELP_MON()+`
<h3>メモリと入出力</h3>
<table>
<tr><td>0600-06FF</td><td>機械語を置くのにおすすめの場所。BASIC のプログラムは 0701 から</td></tr>
<tr><td>8000-BFFF</td><td>カートリッジ（BASIC・モニター・DOS）</td></tr>
<tr><td>D000 / D200 / D300 / D400</td><td>GTIA（色・スプライト）/ POKEY（音・キー）/ PIA（ジョイスティック）/ ANTIC（画面）</td></tr>
<tr><td>D5F0-D5F3</td><td>仮想ディスク装置（オリジナル）</td></tr>
<tr><td>D800-FFFF</td><td>OS。E456 が入出力（CIO）</td></tr>
</table>
<p class="hint">AltirraOS: Copyright (C) 2008-2018 Avery Lee。<a href="LICENSES/AltirraOS.txt" style="color:var(--acc)">配布条件</a></p>`,
run:a=>({boot:'mon',keys:'BYE\r'+Asm6502.hex(a,4)+'R\r'}),
create(host){
const mem=new Uint8Array(65536),cass=new Cassette(1789773),disk=new DiskController(),now=()=>host.cycles();
let protect=true,pasted=[],typedQ=[];const LINE=114,LINES=262;
// ---------- 色（色あい 16 x 明るさ 16） ----------
const PAL=new Uint32Array(256);for(let i=0;i<256;i++){const h=i>>4,l=(i&15)/15;const Y=.05+l*.93;let r=Y,g=Y,b=Y;if(h){const a=((h-1)*25.7-58)*Math.PI/180,s=.24;const I=s*Math.cos(a),Q=s*Math.sin(a);r=Y+.956*I+.621*Q;g=Y-.272*I-.647*Q;b=Y-1.106*I+1.703*Q}const c=x=>Math.max(0,Math.min(255,Math.round(x*255)));PAL[i]=rgb(c(r),c(g),c(b))}
// ---------- GTIA ----------
const G={hposp:[0,0,0,0],hposm:[0,0,0,0],sizep:[0,0,0,0],sizem:0,grafp:[0,0,0,0],grafm:0,col:new Uint8Array(9),prior:0,gractl:0,vdelay:0,cons:0,mpf:[0,0,0,0],ppf:[0,0,0,0],mpl:[0,0,0,0],ppl:[0,0,0,0]};// col: 0-3 PM, 4-7 PF0-3, 8 BAK
// ---------- ANTIC ----------
const A={dma:0,chactl:0,dl:0,hs:0,vs:0,pmb:0,chb:0,nmien:0,nmist:0,ir:0,row:0,rows:0,scan:0,ms:0,jvb:false,active:false,vsOn:false,first:false,buf:new Uint8Array(48),n:0};
let line=0,lineT=0,phase=0;const fb=new Uint32Array(352*240);
// ---------- POKEY ----------
const P={audf:[0,0,0,0],audc:[0,0,0,0],audctl:0,skctl:0,irqen:0,irqst:0xff,kb:0,keydn:false,shift:false,serin:0xff,tim:[Infinity,Infinity,Infinity]};
let rnd=0x1ffff,alog=[],aT=0;const sticks={dir:0x0f,trig:1,cons:7},arrow=new Set();
const irqUpd=()=>{if(M.cpu)M.cpu.irq=(~P.irqst&P.irqen&0xff)!==0||(P.irqen&8&&serOutIdle())?true:false};
const raise=b=>{if(P.irqen&b){P.irqst&=~b}irqUpd()};
// ---------- 直列入出力（カセット） ----------
const pia={pa:0,pb:0,ddra:0,ddrb:0,cra:0x3c,crb:0x3c};
const motor=()=>(pia.cra&0x38)===0x30;
const S={out:null,next:null,tone:0,tT:0,rec:false,rx:null,line:1,mT:0,pT:0,pn:0};
const bitLen=()=>P.audctl&0x28?2*((P.audf[2]|P.audf[3]<<8)+7):2*(P.audf[3]+1)*28;
const serOutIdle=()=>!S.out&&S.next===null;
function serial(t){// t まで進める
if(S.out&&t>=S.out.end){const e=S.out.end;if(S.next!==null){tone(e);S.out={v:S.next,s:e,len:S.out.len,end:e+S.out.len*10};S.next=null;raise(0x10)}else{tone(e);S.out=null;irqUpd()}}
tone(t);
if(motor()&&!S.rec){const lv=cass.input(t);const q=cass.data,z=cass.pos,d=(Math.min(q[z-1]||168,999)+Math.min(q[z],999)+Math.min(q[z+1]||168,999)+Math.min(q[z+2]||168,999))/4;const bit=!cass.data.length||cass.segT===Infinity?1:d>196&&d<400?0:1;S.line=bit;
if(P.skctl&0x70||P.skctl&0x10){if(!S.rx){if(!bit)S.rx={t:t,len:bitLen(),n:0,v:0}}
else while(S.rx&&t>=S.rx.t+S.rx.len*(S.rx.n+1.5)){if(S.rx.n<8){S.rx.v|=bit<<S.rx.n;S.rx.n++}else{P.serin=S.rx.v;S.rx=null;raise(0x20)}}}}else S.line=1}
// 2 種類の音（1=5327Hz 0=3995Hz）をテープに書く
// 録音を始めるのは最初のバイトを送ったとき。その前の先頭音は、モーターが回り始めた時刻までさかのぼって書く
function tone(t){if(!motor()){S.rec=false;S.mT=t;return}if(!S.rec)return;
while(S.tT<t){let half=168;const o=S.out;if(o&&S.tT>=o.s&&S.tT<o.end){const n=Math.floor((S.tT-o.s)/o.len);if(n===0||(n<9&&!(o.v>>(n-1)&1)))half=224}S.tT+=half;cass.toggle(S.tT)}}
// ---------- 表示 ----------
const pfW=()=>[0,32,40,48][A.dma&3];const rd=a=>M.rd(a&0xffff);
const MODE_ROWS=[0,0,8,10,8,16,8,16,8,4,4,2,1,2,1,1],BYTES=[0,0,40,40,40,40,20,20,10,10,20,20,20,40,40,40];
function fetchDL(){const op=rd(A.dl);A.dl=(A.dl&0xfc00)|((A.dl+1)&0x3ff);let steal=1;A.ir=op;const m=op&15;A.row=0;A.first=true;
const adr=()=>{const l=rd(A.dl);A.dl=(A.dl&0xfc00)|((A.dl+1)&0x3ff);const h=rd(A.dl);A.dl=(A.dl&0xfc00)|((A.dl+1)&0x3ff);steal+=2;return l|h<<8};
if(m===0){A.rows=(op>>4&7)+1;A.last=A.rows-1}
else if(m===1){A.rows=1;A.last=0;const a=adr();A.dl=a;if(op&0x40)A.jvb=true}
else{A.rows=MODE_ROWS[m];A.last=A.rows-1;if(op&0x40)A.ms=adr();const vs=!!(op&0x20);if(vs&&!A.vsOn)A.row=A.vs&15;else if(!vs&&A.vsOn)A.last=A.vs&15;A.vsOn=vs}
if(m<2){if(A.vsOn){A.last=m===0?A.vs&15:0;A.vsOn=false}}
return steal}
const pf=new Uint8Array(384),hi=new Uint8Array(384);// pf: 0=背景 1-4=PF0-3、5=PF2 の地に PF1 の明るさ / hi: GTIA モードの 4 ビット値
function buildLine(){let steal=0;pf.fill(0);const m=A.ir&15,W=pfW();if(!(A.dma&0x20)||!A.active||m<2||!W)return 0;
const hs=(A.ir&0x10)!==0,wf=hs?Math.min(48,W+8):W,n=BYTES[m]*wf/40;
if(A.first){for(let i=0;i<n;i++){A.buf[i]=rd(A.ms);A.ms=(A.ms&0xf000)|((A.ms+1)&0xfff)}steal+=n;A.n=n}
const x0=(384-wf*8)/2+(hs?(A.hs&15)*2:0);const put=(x,c,w)=>{for(let k=0;k<w;k++){const q=x+k;if(q>=0&&q<384)pf[q]=c}};
if(m<8){steal+=n;const tall=m===5||m===7,cw=m>=6?16:8;let r=A.row;if(tall)r>>=1;
for(let i=0;i<n;i++){const c=A.buf[i];let g=0;
if(m<6){let ch=c&127,inv=m<4&&c&128,rr=r;let blank=false;if(m===3){if(ch>=96){if(r<2)blank=true;else rr=r&7}else if(r>7)blank=true}
if(A.chactl&4)rr=7-(rr&7);g=blank?0:rd((A.chb&0xfc)<<8|ch<<3|rr&7);
if(m<4){if(inv){if(A.chactl&1)g=0;if(A.chactl&2)g^=255}for(let k=0;k<8;k++)put(x0+i*8+k,g&(128>>k)?5:3,1)}
else for(let k=0;k<4;k++){const v=g>>(6-k*2)&3;put(x0+i*8+k*2,v===3&&c&128?4:v,2)}}
else{g=rd((A.chb&0xfe)<<8|(c&63)<<3|r&7);const col=(c>>6)+1;for(let k=0;k<8;k++)if(g&(128>>k))put(x0+i*16+k*2,col,2)}}}
else for(let i=0;i<n;i++){const b=A.buf[i];
if(m===8)for(let k=0;k<4;k++)put(x0+i*32+k*8,b>>(6-k*2)&3,8);
else if(m===9)for(let k=0;k<8;k++)put(x0+i*32+k*4,b>>(7-k)&1,4);
else if(m===10)for(let k=0;k<4;k++)put(x0+i*16+k*4,b>>(6-k*2)&3,4);
else if(m===11||m===12)for(let k=0;k<8;k++)put(x0+i*16+k*2,b>>(7-k)&1,2);
else if(m===13||m===14)for(let k=0;k<4;k++)put(x0+i*8+k*2,b>>(6-k*2)&3,2);
else{for(let k=0;k<8;k++)put(x0+i*8+k,b&(128>>k)?5:3,1);if(G.prior&0xc0)for(let k=0;k<2;k++)for(let q=0;q<4;q++){const x=x0+i*8+k*4+q;if(x>=0&&x<384)hi[x]=k?b&15:b>>4}}}
return steal}
const pmv=new Uint8Array(192),pmm=new Uint8Array(192);// 色クロックごとの P0-3 と M0-3 のビット
function pmLine(y){let steal=0;if(A.dma&0x0c){const one=A.dma&16,yy=one?y:y>>1,base=one?(A.pmb&0xf8)<<8:(A.pmb&0xfc)<<8,sz=one?256:128;
if(A.dma&4||A.dma&8){if(G.gractl&1)G.grafm=rd(base+sz*3+yy);steal++}
if(A.dma&8){for(let i=0;i<4;i++)if(G.gractl&2)G.grafp[i]=rd(base+sz*(4+i)+yy);steal+=4}}
pmv.fill(0);pmm.fill(0);let any=false;const W=[1,2,1,4];
for(let i=0;i<4;i++){const g=G.grafp[i];if(g){any=true;const w=W[G.sizep[i]&3];for(let k=0;k<8;k++)if(g&(128>>k))for(let q=0;q<w;q++){const x=G.hposp[i]+k*w+q-32;if(x>=0&&x<192)pmv[x]|=1<<i}}
const mg=G.grafm>>(i*2)&3;if(mg){any=true;const w=W[G.sizem>>(i*2)&3];for(let k=0;k<2;k++)if(mg&(2>>k))for(let q=0;q<w;q++){const x=G.hposm[i]+k*w+q-32;if(x>=0&&x<192)pmm[x]|=1<<i}}}
A.pmAny=any;return steal}
function render(y){// y: 0-239
const c=G.col,gm=G.prior>>6,m=A.ir&15,o=y*352,active=A.active&&(A.dma&0x20)&&m>=2,hires=active&&(m===2||m===3||m===15),bak=PAL[c[8]];
const lum5=PAL[(c[6]&0xf0)|(c[5]&0x0f)],pc=[bak,PAL[c[4]],PAL[c[5]],PAL[c[6]],PAL[c[7]],lum5];
const g9=gm&&active&&m===15;
for(let x=16;x<368;x++){const v=pf[x];let col=pc[v];
if(g9){const h=hi[x];if(v===0)col=gm===3?PAL[c[8]&0xf0]:gm===1?PAL[c[8]&0xf0]:PAL[c[0]];else if(gm===1)col=PAL[(c[8]&0xf0)|h];else if(gm===2)col=PAL[c[h<9?h:h<12?8:h-8]];else col=PAL[h?(h<<4)|(c[8]&15):c[8]&15&0]}
else if(gm&&active&&!hires){}
fb[o+x-16]=col}
if(!A.pmAny)return;const pr=G.prior&15,five=G.prior&16,multi=G.prior&32;
for(let x=0;x<192;x++){let p=pmv[x],q=pmm[x];if(!p&&!q)continue;
const a=pf[x*2],b=pf[x*2+1];let pfn=Math.max(a,b);let pb=0;if(hires&&!g9){pb=a===5||b===5?4:0}else if(!g9&&pfn)pb=1<<(pfn-1);
for(let i=0;i<4;i++){if(q>>i&1){G.mpf[i]|=pb;G.mpl[i]|=p}if(p>>i&1){G.ppf[i]|=pb;G.ppl[i]|=p&~(1<<i)}}
let pl=p;let m5=false;if(five){m5=q!==0}else pl|=q;
const isPf=g9?0:hires&&pfn?3:pfn===5?3:pfn;// 1-4
const g01=pl&3,g23=pl&12,lo=isPf===1||isPf===2,hiP=isPf===3||isPf===4||(m5&&!isPf);
let win=0;// 0=PF 1=PM
const pr0=pr||1;
if(pr0&1)win=pl?1:0;else if(pr0&2)win=g01?1:isPf||m5?0:g23?1:0;else if(pr0&4)win=isPf||m5?0:pl?1:0;else win=lo?0:pl?1:0;
if(win){let col=0;if(g01&&(!(pr0&2)||true)){if(g01&1)col=c[0];if(g01&2)col=(g01&1)&&multi?col|c[1]:g01&1?col:c[1]}else{if(g23&4)col=c[2];if(g23&8)col=(g23&4)&&multi?col|c[3]:g23&4?col:c[3]}
for(let k=0;k<2;k++){const X=x*2+k-16;if(X>=0&&X<352)fb[o+X]=PAL[hires&&pf[x*2+k]===5?(col&0xf0)|(c[5]&15):col]}}
else if(m5&&!(isPf&&pr0&0)){for(let k=0;k<2;k++){const X=x*2+k-16;if(X>=0&&X<352&&(!isPf||pr0&1||isPf===4))fb[o+X]=PAL[c[7]]}}}}
// ---------- 1 本の走査線を 2 回に分けて進める ----------
function event(){let g=0;while(now()>=M.next&&g++<2000){const t=M.next;
if(phase===0){lineT=t;serial(t);timers(t);
if(line===8){A.jvb=false;A.active=true;A.row=0;A.rows=0;A.last=-1;A.ir=0;A.vsOn=false;A.newLine=true}
if(line===248){A.active=false;A.nmist=0x5f;if(A.nmien&0x40)M.cpu.nmi();keys()}
let st=9;
if(A.active&&A.dma&0x20){if(A.newLine&&!A.jvb){st+=fetchDL();A.newLine=false}
if(A.row===A.last&&A.ir&0x80&&!(A.jvb&&A.dliDone)){A.nmist=0x9f;if(A.nmien&0x80)M.cpu.nmi();if(A.jvb)A.dliDone=true}}
if(!A.jvb)A.dliDone=false;
M.cpu.cycles+=st;phase=1;M.next=lineT+22}
else{if(line>=8&&line<248){let st=pmLine(line);st+=buildLine();M.cpu.cycles+=Math.min(70,Math.round(st));render(line-8);
if(A.active&&A.dma&0x20&&!A.jvb){A.first=false;if((A.row&15)===(A.last&15)){A.newLine=true;}A.row=(A.row+1)&15}}
phase=0;line++;if(line>=LINES)line=0;M.next=lineT+LINE}}}
// ---------- タイマー ----------
const tper=i=>{const base=P.audctl&1?114:28;if(i===0)return P.audctl&0x40?P.audf[0]+4:(P.audf[0]+1)*base;if(i===1)return P.audctl&0x10?(P.audctl&0x40?(P.audf[0]|P.audf[1]<<8)+7:((P.audf[0]|P.audf[1]<<8)+1)*base):(P.audf[1]+1)*base;return P.audctl&8?(P.audctl&0x20?(P.audf[2]|P.audf[3]<<8)+7:((P.audf[2]|P.audf[3]<<8)+1)*base):(P.audf[3]+1)*base};
function timers(t){for(let i=0;i<3;i++){const b=[1,2,4][i];if(P.irqen&b){if(P.tim[i]===Infinity)P.tim[i]=t+tper(i);if(t>=P.tim[i]){raise(b);const p=tper(i);P.tim[i]+=p*Math.ceil((t-P.tim[i]+1)/p)}}else P.tim[i]=Infinity}}
// ---------- キーボード ----------
const K={};'l:00 j:01 ;:02 k:05 +:06 *:07 o:08 p:0A u:0B i:0D -:0E =:0F v:10 c:12 b:15 x:16 z:17 4:18 3:1A 6:1B 5:1D 2:1E 1:1F ,:20 .:22 n:23 m:25 /:26 r:28 e:2A y:2B t:2D w:2E q:2F 9:30 0:32 7:33 8:35 <:36 >:37 f:38 h:39 d:3A g:3D s:3E a:3F'.split(' ').forEach(x=>{K[x[0]]=parseInt(x.slice(2),16)});
'!:5F ":5E #:5A $:58 %:5D &:5B \':73 @:75 (:70 ):72 ::42 \\:46 ^:47 _:4E |:4F [:60 ]:62 ?:66'.split(' ').forEach(x=>{K[x[0]]=parseInt(x.slice(2),16)});K[' ']=0x21;K['\r']=0x0c;K['\x1b']=0x1c;
const EK={Enter:0x0c,Backspace:0x34,Escape:0x1c,Tab:0x2c,CapsLock:0x3c,ArrowUp:0x8e,ArrowDown:0x8f,ArrowLeft:0x86,ArrowRight:0x87,Home:0x76,Insert:0xb7,Delete:0xb4};
let held=null,chPoll=0,chT=-1e9,gapN=0;
const press=k=>{P.kb=k;P.keydn=true;P.shift=(k&0x40)!==0;P.keyT=now();raise(0x40)};
const waiting=()=>chPoll>40&&now()-chT<3000;
function keys(){// 毎フレーム
if(P.keydn&&!held&&now()-P.keyT>25000){P.keydn=false;P.shift=false;gapN=1;return}
if(!P.keydn){if(gapN>0){gapN--;return}
// 同じキーが続くときは、OS の二度打ち防止が終わるまで待つ
if((typedQ.length?typedQ[0]:pasted[0])===P.kb&&mem[0x2f1]!==0)return;
if(typedQ.length){press(typedQ.shift())}else if(pasted.length&&waiting()&&mem[0x2fc]===0xff){press(pasted.shift());chPoll=0}}}
const setStick=()=>{let d=15;if(arrow.has('ArrowUp'))d&=~1;if(arrow.has('ArrowDown'))d&=~2;if(arrow.has('ArrowLeft'))d&=~4;if(arrow.has('ArrowRight'))d&=~8;sticks.dir=d;sticks.trig=arrow.has('fire')?0:1};
// ---------- 番地の読み書き ----------
function ioRd(a){const t=now();
if(a<0xd100){const r=a&31;if(r<4)return G.mpf[r];if(r<8)return G.ppf[r-4];if(r<12)return G.mpl[r-8];if(r<16)return G.ppl[r-12];if(r===16)return sticks.trig;if(r<20)return 1;if(r===20)return 0x0f;if(r===31)return sticks.cons;return 0x0f}
if(a>=0xd200&&a<0xd300)switch(a&15){case 8:return 0;case 9:return P.kb;case 10:for(let i=0,n=(t*7+a)%23+3;i<n;i++)rnd=(rnd>>1)|(((rnd^(rnd>>5))&1)<<16);return rnd&255;case 13:return P.serin;case 14:return P.irqst&~(serOutIdle()?8:0)|(serOutIdle()?0:8);case 15:serial(t);if(t-S.pT<120){if(++S.pn>20&&!S.out)S.rec=false}else S.pn=0;S.pT=t;return 0xe3|(P.keydn?0:4)|(P.shift?0:8)|(S.line?0x10:0)&0xff;default:return a&15&&(a&15)<8?228:0xff}
if(a>=0xd300&&a<0xd400)switch(a&3){case 0:return pia.cra&4?(pia.pa&pia.ddra)|((0xf0|sticks.dir)&~pia.ddra):pia.ddra;case 1:return pia.crb&4?(pia.pb&pia.ddrb)|(0xff&~pia.ddrb):pia.ddrb;case 2:return pia.cra&0x3f;case 3:return pia.crb&0x3f}
if(a>=0xd400&&a<0xd500)switch(a&15){case 11:return((t-lineT>=LINE-3?line+1:line)%LINES)>>1;case 15:return A.nmist|0x1f;default:return 0xff}
if(a>=0xd5f0&&a<0xd5f4)return disk.rd(a&3);
return 0xff}
function ioWr(a,v){const t=now();
if(a<0xd100){const r=a&31;if(r<4)G.hposp[r]=v;else if(r<8)G.hposm[r-4]=v;else if(r<12)G.sizep[r-8]=v;else if(r===12)G.sizem=v;else if(r<17)G.grafp[r-13]=v;else if(r===17)G.grafm=v;else if(r<27)G.col[r-18]=v&0xfe;else if(r===27)G.prior=v;else if(r===28)G.vdelay=v;else if(r===29)G.gractl=v;else if(r===30){G.mpf.fill(0);G.ppf.fill(0);G.mpl.fill(0);G.ppl.fill(0)}else if(r===31){if((v^G.cons)&8&&alog.length<50000)alog.push([t,99,v&8]);G.cons=v}return}
if(a>=0xd200&&a<0xd300){const r=a&15;if(r<9){serial(t);if(alog.length<50000)alog.push([t,r,v]);if(r===8)P.audctl=v;else if(r&1)P.audc[r>>1]=v;else P.audf[r>>1]=v}
else if(r===9)P.tim=[Infinity,Infinity,Infinity];
else if(r===13){serial(t);if(motor()&&P.skctl&8&&!S.rec){S.rec=true;S.tT=Math.max(S.mT,t-1789773*25)}if(!S.out){const l=bitLen();S.out={v,s:t,len:l,end:t+l*10};raise(0x10)}else S.next=v;irqUpd()}
else if(r===14){P.irqen=v;P.irqst|=~v&0xff;irqUpd()}
else if(r===15){serial(t);P.skctl=v;if(!(v&3)){S.out=null;S.next=null;S.rx=null}if(!(v&0x70))S.rx=null}return}
if(a>=0xd300&&a<0xd400){switch(a&3){case 0:if(pia.cra&4)pia.pa=v;else pia.ddra=v;break;case 1:if(pia.crb&4)pia.pb=v;else pia.ddrb=v;break;case 2:serial(t);pia.cra=v;serial(t);break;case 3:pia.crb=v}return}
if(a>=0xd400&&a<0xd500){switch(a&15){case 0:A.dma=v;break;case 1:A.chactl=v;break;case 2:A.dl=A.dl&0xff00|v;break;case 3:A.dl=A.dl&255|v<<8;break;case 4:A.hs=v;break;case 5:A.vs=v;break;case 7:A.pmb=v;break;case 9:A.chb=v;break;
case 10:{let e=lineT+104;if(t>=e-4)e+=LINE;M.cpu.cycles=Math.max(M.cpu.cycles,e-4);break}
case 14:A.nmien=v;break;case 15:A.nmist=0x1f}return}
if(a>=0xd5f0&&a<0xd5f4)disk.wr(a&3,v)}
// ---------- 音 ----------
const au={f:[0,0,0,0],c:[0,0,0,0],ctl:0,cnt:[0,0,0,0],out:[1,1,1,1],sp:0,lp:0,ln:0,seed:0x1ffff,p4:0};
const POLY=(n,a,b)=>{const o=new Uint8Array((1<<n)-1);let r=(1<<n)-1;for(let i=0;i<o.length;i++){o[i]=r&1;r=(r>>1)|((((r>>a)^(r>>b))&1)<<(n-1))}return o};const P4=POLY(4,0,1),P5=POLY(5,0,2),P17=POLY(17,0,5),P9=POLY(9,0,4);
function audio(rate){const n=Math.min(8192,Math.floor((now()-aT)*rate/1789773)),o=new Float32Array(n),st=1789773/rate;let i=0;
for(let k=0;k<n;k++){const t=aT+k*st;while(i<alog.length&&alog[i][0]<=t){const[,r,v]=alog[i++];if(r===99)au.sp=v?.12:0;else if(r===8)au.ctl=v;else if(r&1)au.c[r>>1]=v;else au.f[r>>1]=v}
let s=au.sp;const base=au.ctl&1?114:28;
for(let q=0;q<4;q++){const c=au.c[q],vol=c&15;if(!vol)continue;if(c&16){s+=vol/15*.16;continue}
let p;if(q===1&&au.ctl&16)p=au.ctl&64?(au.f[0]|au.f[1]<<8)+7:((au.f[0]|au.f[1]<<8)+1)*base;else if(q===3&&au.ctl&8)p=au.ctl&32?(au.f[2]|au.f[3]<<8)+7:((au.f[2]|au.f[3]<<8)+1)*base;else if((q===0&&au.ctl&16)||(q===2&&au.ctl&8))continue;else if(q===0&&au.ctl&64)p=au.f[0]+4;else if(q===2&&au.ctl&32)p=au.f[2]+4;else p=(au.f[q]+1)*base;
au.cnt[q]-=st;let g=0;if(p<st/2&&(c&0xa0)===0xa0){s+=vol/15*.08;continue}
while(au.cnt[q]<=0&&g++<40){const T=Math.floor(t+au.cnt[q]+st);au.cnt[q]+=p;const d=c>>5;if(!(d&4)&&!P5[T%31])continue;if(d&1)au.out[q]^=1;else if(d&2)au.out[q]=P4[T%15];else au.out[q]=au.ctl&128?P9[T%511]:P17[T%131071]}
s+=au.out[q]?vol/15*.16:0}
const y=s-au.lp+.998*au.ln;au.lp=s;au.ln=y;o[k]=y}
alog=alog.slice(i);aT+=n*st;if(now()-aT>4e5){for(const[,r,v]of alog){if(r===8)au.ctl=v;else if(r<8)(r&1?au.c:au.f)[r>>1]=v}alog=[];aT=now()}return o}
const M={mem,cass,disk,arrows:'cursor',next:114,event,audio,
get protect(){return protect},set protect(v){protect=v},get queued(){return pasted.length+typedQ.length},
ready:()=>!pasted.length&&!typedQ.length&&!P.keydn&&mem[0x2fc]===0xff&&waiting(),
key(c){if(c===3){pasted=[];typedQ=[];raise(0x80);return}if(c===27){typedQ.push(0x1c);return}M.paste(String.fromCharCode(c))},
paste(s){for(let ch of s.replace(/\r\n?|\n/g,'\r')){ch=ch.toLowerCase();if(K[ch]!==undefined)pasted.push(K[ch])}},
keyEvent(e,dn){const id=e.code||e.key;if(M.arrows==='joy'){const j=/^Arrow/.test(e.key)?e.key:e.key==='z'||e.key==='Z'?'fire':null;if(j){dn?arrow.add(j):arrow.delete(j);setStick();return true}}
if(e.key==='F2'||e.key==='F3'||e.key==='F4'){const b={F2:1,F3:2,F4:4}[e.key];if(dn)sticks.cons&=~b;else sticks.cons|=b;return true}
if(!dn){if(held===id)held=null;return true}
if(e.key==='F6'||e.key==='Pause'||(e.ctrlKey&&e.key.toLowerCase()==='c')){M.key(3);return true}
let k=EK[e.key];if(k===undefined){const c=e.key.length===1?e.key:'';if(!c)return false;k=K[c.toLowerCase()];if(k===undefined)return false;if(/[a-z]/i.test(c)&&e.shiftKey)k|=0x40;if(e.ctrlKey)k|=0x80}else if(e.shiftKey&&k<0x40)k|=0x40;
if(e.repeat)return true;typedQ.push(k);held=id;return true},
releaseKeys(){held=null;arrow.clear();setStick();sticks.cons=7},
// 一度起動していれば SYSTEM RESET ボタン（NMI）。RAM とプログラムは残る。戻り値 true なら CPU の RESET は不要
reset(){pasted=[];typedQ=[];held=null;P.keydn=false;chPoll=0;chT=-1e9;
if(M.cpu&&mem[0x4c8]===0x65&&M.cpu.cycles>0){for(let i=0;i<4;i++){P.audc[i]=0;alog.push([now(),i*2+1,0])}S.out=null;S.next=null;S.rx=null;A.nmist=0x3f;M.cpu.jam=false;M.cpu.nmi();return true}
P.irqen=0;P.irqst=0xff;P.skctl=0;P.audc=[0,0,0,0];A.nmien=0;A.dma=0;pia.cra=pia.crb=0;pia.ddra=pia.ddrb=0;S.out=null;S.next=null;S.rx=null;for(let i=0;i<4;i++)alog.push([now(),i*2+1,0]);if(M.cpu){M.cpu.irq=false;const n=now();M.next=n+1;line=0;phase=0;lineT=n}},
frame(t){cass.tick(t)},
rd(a){if(a<0x8000){if(a===0x2fc){const t=now();if(t-chT<400)chPoll++;else chPoll=0;chT=t}return mem[a]}if(a>=0xd000&&a<0xd800)return ioRd(a);return mem[a]},
wr(a,v){if(a<0x8000){mem[a]=v;return}if(a>=0xd000&&a<0xd800){ioWr(a,v);return}if(!protect)mem[a]=v},
draw(px){px.set(fb)},
text(){const s=mem[0x58]|mem[0x59]<<8;let o='';for(let y=0;y<24;y++){let l='';for(let x=0;x<40;x++){let c=mem[(s+y*40+x)&0xffff]&127;c=c<64?c+32:c<96?c-64:c;l+=c>=32&&c<127?String.fromCharCode(c):'~'}o+=l.trimEnd()+'\n'}return o.trimEnd()+'\n'},
loadRoms(){mem.fill(0xff,0x8000);const b=Asm6502.assemble(BASIC_SRC);if(b.errors.length)throw new Error('BASIC: '+b.errors[0].line+' '+b.errors[0].msg);AT_BSYM=b.sym;AT_WORDS=BasicTool.words(Object.fromEntries(b.bytes),b.sym);const f=Asm6502.assemble(ATARI_SRC());const used=new Set();
const os=atob(ATARI_OS);for(let i=0;i<os.length;i++)mem[0xd800+i]=os.charCodeAt(i);
for(const r of[b,f]){if(r.errors.length)throw new Error('ROM: '+r.errors.slice(0,9).map(e=>e.line+' '+e.msg+' | '+r.lines[e.line-1]).join('\n'));for(const[a,v]of r.bytes)if(a>=0x8000){if(used.has(a))throw new Error('ROM が重なっています: '+a.toString(16));used.add(a);mem[a]=v}}
const s=new Map(f.sym);for(const[k,v]of b.sym)if(!s.has(k))s.set(k,v);M.sym=s;return s}};
return M}};
