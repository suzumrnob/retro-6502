// モニター・DOS・カセット ROM のソース（ページを開くたびにアセンブルして ROM に置く）
const MONITOR_SRC=(()=>{
// 逆アセンブル用の表は命令表 (cpu.js) から作る
const MO=['imp','acc','imm','zp','zpx','zpy','izx','izy','rel','abs','abx','aby','ind'];
const names=['???'];const mi=OPS6502.map(o=>{if(o.ill)return 0;let i=names.indexOf(o.m);if(i<0)i=names.push(o.m)-1;return i});
const by=a=>{const r=[];for(let i=0;i<a.length;i+=16)r.push('        .BYTE '+a.slice(i,i+16).join(','));return r.join('\n')};
const col=k=>by(names.map(n=>n.charCodeAt(k)+128));
return String.raw`;==============================================================
; RETRO-6502 MONITOR V1.0 for APPLE I
;   Woz Monitor と同じ書き方で使えるオリジナルモニター。
;   Apple 社・Steve Wozniak 氏のコードは含みません（書き下ろし）。
;   FF1A FF1F FFDC FFE5 FFEF の入口番地だけを原本に合わせてあります。
;
;   300        番地の中身を見る      300.30F   範囲を見る
;   300:A9 00  書き込む              300R      実行
;   300L  逆アセンブル   300S  1命令実行   300K  ブレーク設定
;   300U  解除           X  レジスタ      G  続きから実行
;   ?  説明              /CAT /LOAD /SAVE /RUN /DEL  ディスク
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
        JMP DOSCMD      ;C800 モニターの / 命令
        JMP SETNAM      ;C803 ファイル名を渡す
        JMP DSAVE       ;C806 書く
        JMP DLOAD       ;C809 読む
        JMP DCAT        ;C80C 一覧
        JMP DERR        ;C80F エラーの説明
SETNAM  STX NAMP
        STY NAMP+1
        TAX
        LDA #0
        STA DKCMD
        TAY
        TXA
        BEQ SETNX
SETN1   LDA (NAMP),Y
        AND #$7F
        STA DKPAR
        INY
        DEX
        BNE SETN1
SETNX   RTS
; A=種類の文字、XAM～ST の手前
DSAVE   PHA
        LDA #2
        JSR DKDO
        BNE DKBAD
        PLA
        STA DKDAT
        LDA XAM
        STA DKDAT
        LDA XAM+1
        STA DKDAT
        JSR CMPXAM
        BCS DSV2
DSV1    LDY #0
        LDA (XAM),Y
        STA DKDAT
        JSR INCXAM
        BCC DSV1
DSV2    LDA #3
        JSR DKDO
        BNE DKBAD1
        CLC
        RTS
DKBAD   PLA
DKBAD1  SEC
        RTS
DKDO    STA DKCMD
        LDA DKCMD
        RTS
; A=0 どの種類でも、保存したときの番地へ / A=種類 なら XAM の番地へ
; 終わると NAMP=先頭 ST=終わり+1
DLOAD   PHA
        LDA #1
        JSR DKDO
        BNE DKBAD
        PLA
        BEQ DLD1
        CMP DKDAT
        BNE DLTYPE
        LDA DKDAT
        LDA DKDAT
        JMP DLD2
DLD1    LDA DKDAT
        LDA DKDAT
        STA XAM
        LDA DKDAT
        STA XAM+1
DLD2    LDA XAM
        STA NAMP
        CLC
        ADC DKDAT
        STA ST
        LDA XAM+1
        STA NAMP+1
        ADC DKDAT
        STA ST+1
        BCS DLBIG
        CMP VAL
        BCS DLBIG
        JSR CMPXAM
        BCS DLDX
DLD3    LDA DKDAT
        LDY #0
        STA (XAM),Y
        JSR INCXAM
        BCC DLD3
DLDX    CLC
        RTS
DLTYPE  LDA #$85        ;WRONG TYPE
        BNE DLBAD
DLBIG   LDA #$86        ;TOO BIG
DLBAD   STA DKCMD
        SEC
        RTS
DCAT    LDA #4
        JSR DKDO
        BNE DKBAD1
        JSR DKPR
        CLC
        RTS
DERR    LDA #9
        STA DKCMD
DKPR    BIT DKEOF       ;ディスク装置からの文を表示
        BMI DKPRX
        LDA DKDAT
        ORA #$80
        JSR ECHO
        JMP DKPR
DKPRX   RTS
; --- モニターの / 命令。頭文字だけで見分ける ---
DOSCMD  INY
        LDA IN,Y
        STA CNT
DCM1    INY             ;命令の残りを読み飛ばす
        LDA IN,Y
        CMP #$A1
        BCS DCM1
        LDA #0
        STA DKCMD
        JSR SKIPSP
DCM2    LDA IN,Y        ;ファイル名を渡す
        CMP #$A1
        BCC DCM3
        AND #$7F
        STA DKPAR
        INY
        BNE DCM2
DCM3    LDA CNT
        CMP #'C'+$80
        BEQ DCCAT
        CMP #'L'+$80
        BEQ DCLOAD
        CMP #'R'+$80
        BEQ DCRUN
        CMP #'S'+$80
        BEQ DCSAVE
        CMP #'D'+$80
        BNE DCBAD
        LDA #5
        JSR DKDO
        BNE DCERR
DCEND   JMP GETLIN
DCBAD   JMP ESC
DCCAT   JSR DCAT
        BCC DCEND
DCERR   LDA #$8D
        JSR ECHO
        JSR DERR
        JMP GETLIN
DCSAVE  JSR SKIPSP      ;/SAVE 名前 300.3FF
        JSR HEXV
        BCS DCBAD
        LDX VAL
        STX XAM
        LDX VAL+1
        STX XAM+1
        INY
        CMP #'.'+$80
        BNE DCBAD
        JSR HEXV
        BCS DCBAD
        LDX VAL
        STX ST
        LDX VAL+1
        STX ST+1
        JSR INCST
        LDA #'P'
        JSR DSAVE
        BCS DCERR
        BCC DCEND
DCLOAD  JSR DCGET
        BCS DCERR
        LDA NAMP        ;読んだ範囲を表示
        STA XAM
        LDA NAMP+1
        STA XAM+1
        JSR CRADR
        LDA #'.'+$80
        JSR ECHO
        LDA ST
        BNE DCL1
        DEC ST+1
DCL1    DEC ST
        LDA ST+1
        JSR PRBYTE
        LDA ST
        JSR PRBYTE
        JMP GETLIN
DCRUN   JSR DCGET
        BCS DCERR
        LDA NAMP
        STA XAM
        LDA NAMP+1
        STA XAM+1
        JMP RUN
DCGET   LDA #$C0        ;$C000 の手前まで
        STA VAL
        LDA #0
        JMP DLOAD
SKIPSP  LDA IN,Y
        CMP #$A0
        BNE SKPX
        INY
        BNE SKIPSP
SKPX    RTS
;
;==============================================================
; 逆アセンブル用の表
;==============================================================
        .ORG $CA00
; 命令コード → 名前の番号
MNTAB
${by(mi)}
; 命令コード → 書き方の番号
MDTAB
${by(OPS6502.map(o=>o.ill?0:MO.indexOf(o.mode)))}
; 名前の 1・2・3 文字目
MN1
${col(0)}
MN2
${col(1)}
MN3
${col(2)}
;
;==============================================================
; モニター本体
;==============================================================
        .ORG $F800
; 最初の 1 回だけ作業場所を整える
INITMN  LDA #$FF
        STA SS
        LDA MAGIC
        CMP #$65
        BNE INI1
        LDA MAGIC+1
        CMP #$02
        BEQ INIX
INI1    LDX #$1F        ;$30-$4F を 0 に
        LDA #0
INI2    STA SPC,X
        DEX
        BPL INI2
        LDA #$65
        STA MAGIC
        LDA #$02
        STA MAGIC+1
        LDA #$30
        STA SP
        LDA #$FF
        STA SS
INIX    RTS
;--- 1 行入力 ---
GETLN   JSR BPREST
        LDA #$8D
        JSR ECHO
        LDY #0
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
        BEQ PARSE
        INY
        BPL RDKEY
BAD     JMP ESC
RUBOUT  JSR ECHO
        DEY
        BPL RDKEY
        BMI GETLN
;--- 行を左から順に処理 ---
PARSE   LDY #0
        STY MODE
        STY ADRF
ITEM    LDA IN,Y
        CMP #$8D
        BEQ GETLN
        CMP #'.'+$80
        BCC PSKIP       ;空白などの区切り
        BEQ PMODE
        CMP #':'+$80
        BNE PHEX
PMODE   STA MODE
PSKIP   INY
        BNE ITEM
PHEX    JSR HEXV
        BCS COMND
        LDX MODE
        BEQ PADR
        CPX #':'+$80
        BNE PRANGE
        LDX #0          ;書き込み
        LDA VAL
        STA (ST,X)
        JSR INCST
        JMP ITEM
PADR    LDX VAL         ;番地
        STX XAM
        STX ST
        LDX VAL+1
        STX XAM+1
        STX ST+1
        INC ADRF
        CMP #'R'+$80    ;続きが命令文字なら中身は表示しない
        BEQ PSHOW
        CMP #'G'+$80
        BCS ITEM
PSHOW   JSR CRADC
        JSR PRMEM
        JMP ITEM
PRANGE  LDX ADRF        ;範囲の残りを表示
        BNE PRNG2
        INC ADRF
        JSR CRADC
PRNG1   JSR PRMEM
PRNG2   LDA XAM
        CMP VAL
        LDA XAM+1
        SBC VAL+1
        BCS PRNGX
        INC XAM
        BNE PRNG3
        INC XAM+1
PRNG3   LDA XAM
        AND #7
        BNE PRNG1
        JSR CRADC
        JMP PRNG1
PRNGX   LDA #0
        STA MODE
        BEQ ITEM
;--- 命令文字 ---
COMND   STY YSAV
        LDX #CMDEND-CMDCH-1
CMD1    CMP CMDCH,X
        BEQ CMD2
        DEX
        BPL CMD1
        JMP ESC
CMD2    LDA CMDHI,X
        PHA
        LDA CMDLO,X
        PHA
        RTS
CMDCH   .BYTE 'R'+$80,'L'+$80,'S'+$80,'K'+$80,'U'+$80,'X'+$80,'G'+$80,'?'+$80,'/'+$80
CMDEND
CMDLO   .BYTE <RUN-1,<LIST-1,<STEP-1,<SETBP-1,<CLRBP-1,<REGS-1,<GO-1,<HELP-1,<DOSCMD-1
CMDHI   .BYTE >RUN-1,>LIST-1,>STEP-1,>SETBP-1,>CLRBP-1,>REGS-1,>GO-1,>HELP-1,>DOSCMD-1
NEXT    LDY YSAV
        INY
        JMP ITEM
;--- R 実行 ---
RUN     LDX #$FF
        TXS
        JSR BPSET
        JMP (XAM)
;--- L 逆アセンブル 20 行 ---
LIST    LDA #20
        STA CNT
LIST1   JSR DISONE
        DEC CNT
        BNE LIST1
        JMP NEXT
;--- K ブレークポイント ---
SETBP   LDA ADRF
        BEQ LISTBP
        LDY #0          ;RAM か確かめる
        LDA (XAM),Y
        TAX
        EOR #$FF
        STA (XAM),Y
        CMP (XAM),Y
        BNE KBAD
        TXA
        STA (XAM),Y
        JSR FINDBP      ;もうあるなら何もしない
        BEQ KDONE
        LDX #3          ;空きを探す
KFREE   LDA BPL_,X
        ORA BPH_,X
        BEQ KSET
        DEX
        BPL KFREE
KBAD    JMP ESC
KSET    LDA XAM
        STA BPL_,X
        LDA XAM+1
        STA BPH_,X
KDONE   JMP NEXT
LISTBP  LDX #3
KL1     LDA BPL_,X
        ORA BPH_,X
        BEQ KL2
        LDA #$8D
        JSR ECHO
        LDA BPH_,X
        JSR PRBYTE
        LDA BPL_,X
        JSR PRBYTE
KL2     DEX
        BPL KL1
        BMI KDONE
;--- U 解除（番地なしなら全部） ---
CLRBP   LDA ADRF
        BEQ UALL
        JSR FINDBP
        BNE KBAD
        LDA #0
        STA BPL_,X
        STA BPH_,X
        BEQ KDONE
UALL    LDX #7
UALL1   STA BPL_,X
        DEX
        BPL UALL1
        BMI KDONE
FINDBP  LDX #3          ;XAM と同じものを探す。Z=1 で見つかった
FBP1    LDA BPL_,X
        CMP XAM
        BNE FBP2
        LDA BPH_,X
        CMP XAM+1
        BEQ FBPX
FBP2    DEX
        BPL FBP1
FBPX    RTS
; BRK を埋め込む / 元に戻す
BPSET   LDX #3
BPS1    JSR BPADR
        BEQ BPS2
        LDA (VAL),Y
        STA BPO_,X
        TYA
        STA (VAL),Y
BPS2    DEX
        BPL BPS1
        LDA #$A5
        STA BPON
        RTS
BPREST  LDA BPON
        CMP #$A5
        BNE BPRX
        LDX #3
BPR1    JSR BPADR
        BEQ BPR2
        LDA (VAL),Y     ;書き換わっていたら触らない
        BNE BPR2
        LDA BPO_,X
        STA (VAL),Y
BPR2    DEX
        BPL BPR1
        INC BPON
BPRX    RTS
BPADR   LDY #0
        LDA BPL_,X
        STA VAL
        LDA BPH_,X
        STA VAL+1
        ORA VAL
        RTS
;--- X レジスタ ---
REGS    JSR SHOW
        JMP NEXT
SHOW    LDA #$8D
        JSR ECHO
        LDX #0
SHOW1   LDA REGNAM,X
        JSR ECHO
        LDA #'='+$80
        JSR ECHO
        LDA SA,X
        JSR PRBYTE
        LDA #$A0
        JSR ECHO
        INX
        CPX #5
        BNE SHOW1
        LDA SPC         ;次に実行する命令
        STA XAM
        LDA SPC+1
        STA XAM+1
        JMP DISONE
REGNAM  .BYTE 'A'+$80,'X'+$80,'Y'+$80,'P'+$80,'S'+$80
;--- BRK / IRQ ---
IRQ     STA SA
        PLA
        PHA
        AND #$10
        BNE BREAK
        LDA SA          ;IRQ は使っていないので戻るだけ
        RTI
BREAK   STX SX
        STY SY
        PLA
        STA SP
        PLA
        SEC
        SBC #2
        STA SPC
        PLA
        SBC #0
        STA SPC+1
        TSX
        STX SS
        CLD
        JSR BPREST
        JSR SHOW
        JMP GETLIN
;--- S 1命令実行 / G 続きから実行 ---
STEP    LDA #0
        BEQ STGO
GO      LDA #1
STGO    STA CNT
        LDA ADRF
        BEQ STP1
        LDA XAM
        STA SPC
        LDA XAM+1
        STA SPC+1
        LDA #0          ;SSS のように続けたとき用
        STA ADRF
STP1    LDA SPC
        ORA SPC+1
        BNE STP2
        JMP ESC         ;まだ番地がない
STP2    LDX SS
        TXS
        LDX #8          ;作業場所に雛形を置く
STP3    LDA XQT,X
        STA XQ,X
        DEX
        BPL STP3
        LDY #0
        LDA (SPC),Y
        STA OPC
        JSR GETFMT
        LDA OPC
        BNE *+5
        JMP XBRK
        CMP #$20
        BEQ XJSR
        CMP #$4C
        BEQ XJMP
        CMP #$60
        BNE *+5
        JMP XRTS
        CMP #$40
        BNE *+5
        JMP XRTI
        CMP #$6C
        BEQ XJMPI
        LDY LEN         ;命令を写す
STP4    DEY
        LDA (SPC),Y
        STA XQ,Y
        TYA
        BNE STP4
        LDA FMT
        CMP #8
        BNE STP5
        LDA #4          ;分岐したら XQ+6 へ
        STA XQ+1
STP5    LDA SP
        PHA
        LDX SX
        LDY SY
        LDA SA
        PLP
        JMP XQ
XQT     NOP
        NOP
        NOP
        JMP XQRET
        JMP XQTAK
XQRET   JSR SAVREG
        TSX
        STX SS
        JMP XADV
XQTAK   JSR SAVREG
        LDY #1          ;分岐先を計算
        LDA (SPC),Y
        PHP
        CLC
        ADC SPC
        STA SPC
        BCC XTK1
        INC SPC+1
XTK1    PLP
        BPL XTK2
        DEC SPC+1
XTK2    LDA #2
        STA LEN
XADV    LDA LEN
XADV1   CLC
        ADC SPC
        STA SPC
        BCC STDONE
        INC SPC+1
        BNE STDONE
XBRK    LDA #2
        BNE XADV1
XJSR    CLC
        LDA SPC
        ADC #2
        TAX
        LDA SPC+1
        ADC #0
        PHA
        TXA
        PHA
XJMP    LDY #2
        LDA (SPC),Y
        TAX
        DEY
        LDA (SPC),Y
XJ1     STA SPC
        STX SPC+1
        JMP STDONE
XJMPI   LDY #1
        LDA (SPC),Y
        STA VAL
        INY
        LDA (SPC),Y
        STA VAL+1
        LDY #1
        LDA (VAL),Y
        TAX
        DEY
        LDA (VAL),Y
        JMP XJ1
XRTI    PLA
        STA SP
        PLA
        STA SPC
        PLA
        STA SPC+1
        JMP STDONE
XRTS    PLA
        CLC
        ADC #1
        STA SPC
        PLA
        ADC #0
        STA SPC+1
STDONE  TSX
        STX SS
        LDA CNT
        BNE GO1
        JSR SHOW
        JMP NEXT
GO1     JSR BPSET       ;1命令進めてから BRK を埋めて走る
        LDA SPC+1
        PHA
        LDA SPC
        PHA
        LDA SP
        PHA
        LDX SX
        LDY SY
        LDA SA
        RTI
SAVREG  STA SA
        STX SX
        STY SY
        PHP
        PLA
        STA SP
        CLD
        RTS
;--- XAM の命令を 1 行表示して次へ進める ---
DISONE  JSR CRADC
        LDY #0
        LDA (XAM),Y
        STA OPC
        JSR GETFMT
DIS1    CPY LEN
        BCS DIS2
        JSR SPACE
        LDA (XAM),Y
        JSR PRBYTE
        JMP DIS3
DIS2    JSR SPACE
        JSR SPACE
        JSR SPACE
DIS3    INY
        CPY #3
        BNE DIS1
        JSR SPACE
        JSR SPACE
        LDX OPC
        LDY MNTAB,X
        LDA MN1,Y
        JSR ECHO
        LDA MN2,Y
        JSR ECHO
        LDA MN3,Y
        JSR ECHO
        LDX FMT
        BEQ DISX
        JSR SPACE
        LDA PRETAB,X
        BEQ DIS4
        JSR ECHO
DIS4    CPX #1
        BEQ DISX
        LDA #'$'+$80
        JSR ECHO
        CPX #8
        BEQ DISREL
        LDY LEN
        DEY
DIS5    LDA (XAM),Y
        JSR PRBYTE
        DEY
        BNE DIS5
        LDY #3          ;後ろの飾り
DIS6    LDA SUFTAB,X
        BEQ DISX
        JSR ECHO
        TXA
        CLC
        ADC #13
        TAX
        DEY
        BNE DIS6
DISX    LDA LEN
        CLC
        ADC XAM
        STA XAM
        BCC DISX1
        INC XAM+1
DISX1   RTS
DISREL  LDY #1          ;分岐先
        LDA (XAM),Y
        TAX
        BPL DR1
        DEY
        DEY             ;負なら上位に -1
        .BYTE $24
DR1     DEY
        CLC
        ADC XAM
        TAX
        TYA
        ADC XAM+1
        TAY
        INX             ;+2
        BNE DR2
        INY
DR2     INX
        BNE DR3
        INY
DR3     TYA
        JSR PRBYTE
        TXA
        JSR PRBYTE
        JMP DISX
; OPC → FMT と LEN。A X を壊す
GETFMT  LDX OPC
        LDA MDTAB,X
        STA FMT
        LDX #1
        CMP #2
        BCC GFM1
        INX
        CMP #9
        BCC GFM1
        INX
GFM1    STX LEN
        RTS
PRETAB  .BYTE 0,'A'+$80,'#'+$80,0,0,0,'('+$80,'('+$80,0,0,0,0,'('+$80
SUFTAB  .BYTE 0,0,0,0,','+$80,','+$80,','+$80,')'+$80,0,0,','+$80,','+$80,')'+$80
        .BYTE 0,0,0,0,'X'+$80,'Y'+$80,'X'+$80,','+$80,0,0,'X'+$80,'Y'+$80,0
        .BYTE 0,0,0,0,0,0,')'+$80,'Y'+$80,0,0,0,0,0
;--- 共通の小道具 ---
; Y の位置から 16 進数を読む。C=0: VAL に値、A=続きの文字 / C=1: 数ではない、A=その文字
HEXV    LDX #0
        STX VAL
        STX VAL+1
        STX FMT         ;桁数
HEX1    LDA IN,Y
        SEC
        SBC #'0'+$80
        CMP #10
        BCC HEX2
        SBC #7
        CMP #10
        BCC HEX4
        CMP #16
        BCS HEX4
HEX2    ASL A
        ASL A
        ASL A
        ASL A
        LDX #4
HEX3    ASL A
        ROL VAL
        ROL VAL+1
        DEX
        BNE HEX3
        INC FMT
        INY
        BNE HEX1
HEX4    LDA FMT         ;1 桁でもあれば C=0
        CMP #1
        LDA #0
        ROL A
        EOR #1
        LSR A
        LDA IN,Y
        RTS
SHIFTV  LDX ST          ;ST → XAM、VAL → ST
        STX XAM
        LDX ST+1
        STX XAM+1
        LDX VAL
        STX ST
        LDX VAL+1
        STX ST+1
        RTS
INCST   INC ST
        BNE *+4
        INC ST+1
        RTS
INCXAM  INC XAM         ;進めて ST と比べる。C=0 ならまだ手前
        BNE CMPXAM
        INC XAM+1
CMPXAM  LDA XAM
        CMP ST
        LDA XAM+1
        SBC ST+1
        RTS
CRADR   LDA #$8D        ;改行して番地
        JSR ECHO
        LDA XAM+1
        JSR PRBYTE
        LDA XAM
        JMP PRBYTE
CRADC   JSR CRADR       ;改行して「番地:」
        LDA #':'+$80
        JMP ECHO
PRMEM   JSR SPACE
        LDX #0
        LDA (XAM,X)
        JMP PRBYTE
SPACE   LDA #$A0
        JMP ECHO
HELP    LDX #0
HELP1   LDA HLPTXT,X
        BEQ HELP2
        ORA #$80
        JSR ECHO
        INX
        BNE HELP1
HELP2   JMP NEXT
HLPTXT  .BYTE 13,'300.30F DUMP     300:A9 00 STORE'
        .BYTE 13,'300R RUN  300L LIST  300S STEP'
        .BYTE 13,'300K BREAK  U CLEAR  X REGS  G GO'
        .BYTE 13,'/CAT /LOAD N /SAVE N 300.3FF /RUN N'
        .BYTE 13,'D400R BASIC  0R RETURN  C100R TAPE',0
;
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
`})();
