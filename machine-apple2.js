// Apple II（RAM 48KB・モニター ROM 相当のファームウェアはオリジナル。入口と主な番地は実機と同じ）
let A2_BSYM=null;
const APPLE2_SRC=()=>{const s=A2_BSYM||(A2_BSYM=Asm6502.assemble(BASIC_SRC).sym);
const eq=['CHRGOT','CHRGET','LET','FRMNUM','GETADR','GETBYT','CHKCOM','SYNCHR','FCERR','SNERR','CATLOG','LINNUM','TXTPTR','TOTK','TRMPOS','ONEFUN','EQULTK'].map(n=>`${n.padEnd(8)}= $${Asm6502.hex(s.get(n),4)}`).join('\n');
return String.raw`;==============================================================
; RETRO-6502 MONITOR / GRAPHICS / DOS for APPLE II
;   オリジナル。Apple 社のコードは含みません。
;   F800-FFFF の主な入口と、ゼロページの使い方は実機に合わせてあります。
;==============================================================
;--- BASIC の中の番地（組み立てのときに自動で入る） ---
${eq}
;--- ゼロページ（実機と同じ場所） ---
WNDLFT  = $20           ;文字を出す範囲
WNDWTH  = $21
WNDTOP  = $22
WNDBTM  = $23
CH      = $24           ;カーソル
CV      = $25
GBASL   = $26
BASL    = $28
BAS2L   = $2A
H2      = $2C
V2      = $2D
MASK    = $2E
LCOLOR  = $30           ;低解像度の色
INVFLG  = $32           ;FF=ふつう 3F=反転 7F=点滅
PROMPT  = $33
YSAV1   = $35
CSWL    = $36           ;文字出力の行き先
KSWL    = $38           ;文字入力の行き先
SPC     = $3A
XAM     = $3C
VAL     = $3E
NAMP    = $40
ST      = $42
SA      = $45
SX      = $46
SY      = $47
SP      = $48
SS      = $49
RNDL    = $4E
HX      = $E0           ;高解像度の位置
HY      = $E2
HCOL    = $E4
HPAG    = $E6
TX      = $E7
TY      = $E9
DX      = $EA
DY      = $EC
ERR     = $EE
T       = $F0
SGX     = $F1
SGY     = $F2
WRAPF   = $F3
;--- 作業場所 ---
IN      = $0200
MAGIC   = $03D0
MODE    = $03D2
YSAV    = $03D3
ADRF    = $03D4
BYT     = $03D4
CNT     = $03D5
BPL_    = $03D6
BPH_    = $03DA
BPO_    = $03DE
BPON    = $03E2
XQ      = $03E3
LEN     = $03EC
FMT     = $03ED
OPC     = $03EE
CHKS    = $03EF
IRQLOC  = $03FE
;--- 入出力 ---
KBD     = $C000
KBDSTB  = $C010
TAPOUT  = $C020
SPKR    = $C030
TXTCLR  = $C050
TXTSET  = $C051
MIXCLR  = $C052
MIXSET  = $C053
LOWSCR  = $C054
HISCR   = $C055
LORES   = $C056
HIRES   = $C057
TAPIN   = $C060
PADDL0  = $C064
PTRIG   = $C070
KBDCR   = $C000
DKCMD   = $C0F0         ;仮想ディスク装置（スロット 7 の場所）
DKPAR   = $C0F1
DKDAT   = $C0F2
DKEOF   = $C0F3
MWARM   = $0000
;
;==============================================================
; C100: BASIC から使う入口、カセット、表
;==============================================================
        .ORG $C100
        JMP OUTC        ;C100
        JMP SETNAM      ;C103
        JMP DSAVE       ;C106
        JMP DLOAD       ;C109
        JMP DCAT        ;C10C
        JMP DERR        ;C10F
        JMP TWRITE      ;C112
        JMP TREAD       ;C115
        JMP XLETC       ;C118
; BASIC の 1 文字出力。改行は CR だけ。40 桁目で折り返した直後の CR は省く
OUTC    CMP #$8A
        BEQ OUTC3
        CMP #$8D
        BNE OUTC1
        BIT WRAPF
        BPL OUTC1
        LDA #0
        STA WRAPF
        LDA #$8D
OUTC3   RTS
OUTC1   JSR COUT
        PHA
        LDA #0
        STA WRAPF
        LDA CH
        BNE OUTC2
        PLA
        PHA
        CMP #$A0
        BCC OUTC2
        ROR WRAPF
OUTC2   PLA
        RTS
${FW.tape({head:128,sum:true})}${FW.ext([["'CATA',ONEFUN+8",'CATLOG'],["'TEXT'",'XTEXT'],["'HOME'",'XHOME'],["'HGR2'",'XHGR2'],["'HGR'",'XHGR'],["'GR'",'XGR'],["'COL',ORTK,EQULTK",'XCOLOR'],["'HCOL',ORTK,EQULTK",'XHCOL'],["'PLOT'",'XPLOT'],["'HPLOT'",'XHPLOT'],["'HLIN'",'XHLIN'],["'VLIN'",'XVLIN'],["'VTAB'",'XVTAB'],["'HTAB'",'XHTAB'],["'INVERSE'",'XINV'],["'N',ORTK,'MAL'",'XNORM'],["'FLASH'",'XFLASH'],["'CALL'",'XCALL']])}ORTK    = $${Asm6502.hex(s.get('GREATK')-1,2)}           ;予約語 OR の番号
;--- 命令コードの表 ---
${FW.tables};
;--- DOS ---
${FW.dos({top:'$C0'})};
;==============================================================
; C800: モニターの本体
;==============================================================
        .ORG $C800
${FW.monitor({help:['300.30F DUMP     300:A9 00 STORE','300R RUN  300L LIST  300S STEP','300K BREAK  U CLEAR  X REGS  G GO','/CAT /LOAD N /SAVE N 300.3FF /RUN N','D000R BASIC  Q RETURN  W WRITE TAPE','300.3FFW / 300.3FFT TAPE WRITE/READ']}).replace("CMDEND\n","        .BYTE 'W'+$80,'T'+$80\nCMDEND\n").replace("<QUIT-1","<QUIT-1,<MTWR-1,<MTRD-1").replace(">QUIT-1",">QUIT-1,>MTWR-1,>MTRD-1").replace("D000R BASIC  Q RETURN  W WRITE TAPE","D000R BASIC  Q RETURN TO BASIC")};
;
;==============================================================
; F200: BASIC の追加文と画面の処理
;==============================================================
        .ORG $F200
XTEXT   JMP SETTXT
XHOME   JMP HOME
XGR     BIT LORES
        JMP SETGR
XCOLOR  JSR GETBYT
        TXA
        JMP SETCOL
XPLOT   JSR XY40        ;PLOT X,Y
        LDA V2
        LDY H2
        JMP PLOT
XY40    JSR GETBYT      ;「数,数」→ H2 V2
        STX H2
        JSR CHKCOM
        JSR GETBYT
        STX V2
        CPX #48
        BCS XFC
        LDX H2
        CPX #40
        BCS XFC
        RTS
XFC     JMP FCERR
XRANGE  JSR GETBYT      ;「数,数 AT 数」→ T, H2, X
        STX T
        JSR CHKCOM
        JSR GETBYT
        STX H2
        LDA #'A'
        JSR SYNCHR
        LDA #'T'
        JSR SYNCHR
        JMP GETBYT
XHLIN   JSR XRANGE
        CPX #48
        BCS XFC
        LDA H2
        CMP #40
        BCS XFC
        TXA
        LDY T
        JMP HLINE
XVLIN   JSR XRANGE
        CPX #40
        BCS XFC
        LDA H2
        CMP #48
        BCS XFC
        STA V2
        TXA
        TAY
        LDA T
        JMP VLINE
XVTAB   JSR GETBYT      ;1-24
        DEX
        CPX #24
        BCS XFC
        STX CV
        JMP VTAB
XHTAB   JSR GETBYT      ;1-40
        DEX
        CPX #40
        BCS XFC
        STX CH
        STX TRMPOS
        RTS
XINV    JMP SETINV
XNORM   JMP SETNORM
XFLASH  LDA #$7F
        STA INVFLG
        RTS
XCALL   JSR FRMNUM
        JSR GETADR
        JMP (LINNUM)
;--- 高解像度 ---
XHGR2   LDA #$40
        BIT HISCR
        BIT MIXCLR
        BNE XHG1
XHGR    LDA #$20
        BIT LOWSCR
        BIT MIXSET
XHG1    STA HPAG
        STA GBASL+1
        BIT TXTCLR
        BIT HIRES
        LDY #0
        STY GBASL
        LDX #$20
        TYA
XHG2    STA (GBASL),Y
        INY
        BNE XHG2
        INC GBASL+1
        DEX
        BNE XHG2
        LDA #$7F        ;最初の色は白
        STA HCOL
        RTS
XHCOL   JSR GETBYT
        CPX #8
        BCS XFC1
        LDA HCTAB,X
        STA HCOL
        RTS
XFC1    JMP FCERR
HCTAB   .BYTE $00,$2A,$55,$7F,$80,$AA,$D5,$FF
XHPLOT  CMP #TOTK       ;HPLOT TO X,Y
        BEQ XHP2
        JSR HXY
        LDA TX
        STA HX
        LDA TX+1
        STA HX+1
        LDA TY
        STA HY
        JSR HPLOT0
XHP1    JSR CHRGOT
        CMP #TOTK
        BNE XHPX
XHP2    JSR CHRGET
        JSR HXY
        JSR HLINTO
        JMP XHP1
XHPX    RTS
; 「X,Y」→ TX TY。画面の外ならエラー
HXY     LDA HPAG
        BEQ XFC1        ;HGR をまだ使っていない
        JSR FRMNUM
        JSR GETADR
        LDA LINNUM
        STA TX
        LDX LINNUM+1
        STX TX+1
        CPX #1
        BCC HXY1
        BNE XFC1
        CMP #24
        BCS XFC1
HXY1    JSR CHKCOM
        JSR GETBYT
        CPX #192
        BCS XFC1
        STX TY
        RTS
; HX HY に点を打つ
HPLOT0  LDA HY          ;番地を求める
        AND #$C0
        LSR A
        STA T
        LSR A
        LSR A
        ORA T
        STA GBASL
        LDA HY
        AND #8
        ASL A
        ASL A
        ASL A
        ASL A
        ORA GBASL
        STA GBASL
        LDA HY
        LSR A
        LSR A
        LSR A
        LSR A
        AND #3
        STA T
        LDA HY
        AND #7
        ASL A
        ASL A
        ORA T
        ORA HPAG
        STA GBASL+1
        LDY #0          ;X を 7 で割る
        LDA HX
        LDX HX+1
        BEQ HPD1
        LDY #36
        ADC #4          ;256 = 36 x 7 + 4 (C=0)
HPD1    CMP #7
        BCC HPD2
        SBC #7
        INY
        BNE HPD1
HPD2    TAX
        LDA HCOL        ;奇数バイトでは色の並びが入れ替わる
        PHA
        ASL A
        BEQ HPD3        ;黒
        CMP #$FE
        BEQ HPD3        ;白
        TYA
        LSR A
        PLA
        BCC HPD4
        EOR #$7F
        .BYTE $24
HPD3    PLA
HPD4    EOR (GBASL),Y
        AND HMSK,X
        EOR (GBASL),Y
        STA (GBASL),Y
        RTS
HMSK    .BYTE $81,$82,$84,$88,$90,$A0,$C0
; HX HY から TX TY まで線を引く
HLINTO  LDX #1          ;DX=|TX-HX|
        SEC
        LDA TX
        SBC HX
        STA DX
        LDA TX+1
        SBC HX+1
        STA DX+1
        BPL HLT1
        LDX #$FF
        SEC
        LDA #0
        SBC DX
        STA DX
        LDA #0
        SBC DX+1
        STA DX+1
HLT1    STX SGX
        LDX #1          ;DY=|TY-HY|
        SEC
        LDA TY
        SBC HY
        BCS HLT2
        EOR #$FF
        ADC #1
        LDX #$FF
HLT2    STX SGY
        STA DY
        LDA #0
        STA DY+1
        SEC             ;ERR=DX-DY
        LDA DX
        SBC DY
        STA ERR
        LDA DX+1
        SBC #0
        STA ERR+1
HLT3    JSR HPLOT0
        LDA HX          ;着いたか
        CMP TX
        BNE HLT4
        LDA HX+1
        CMP TX+1
        BNE HLT4
        LDA HY
        CMP TY
        BNE HLT4
        RTS
HLT4    LDA ERR         ;E2=2*ERR を H2/V2 へ
        ASL A
        STA H2
        LDA ERR+1
        ROL A
        STA V2
        CLC             ;E2+DY > 0 なら X を進める
        LDA H2
        ADC DY
        TAX
        LDA V2
        ADC #0
        BMI HLT6
        BNE HLT5
        TXA
        BEQ HLT6
HLT5    SEC
        LDA ERR
        SBC DY
        STA ERR
        BCS *+4
        DEC ERR+1
        LDA SGX
        BMI HLT51
        INC HX
        BNE HLT6
        INC HX+1
        BNE HLT6
HLT51   LDA HX
        BNE HLT52
        DEC HX+1
HLT52   DEC HX
HLT6    SEC             ;E2-DX < 0 なら Y を進める
        LDA H2
        SBC DX
        LDA V2
        SBC DX+1
        BPL HLT3
        CLC
        LDA ERR
        ADC DX
        STA ERR
        LDA ERR+1
        ADC DX+1
        STA ERR+1
        LDA HY
        CLC
        ADC SGY
        STA HY
        JMP HLT3
;--- 小さな部品 ---
; 300.3FFW / 300.3FFT：カセット。範囲を表示した後なので ST=先頭 XAM=終わり
MTRNG   LDX ST
        LDY ST+1
        LDA XAM
        STA ST
        LDA XAM+1
        STA ST+1
        STX XAM
        STY XAM+1
        JMP INCST
MTWR    JSR MTRNG
        LDX #64
        JSR TWRITE
        JMP MTEND
MTRD    JSR MTRNG
        JSR TREAD
        BCC MTEND
        JSR PRERR
MTEND   JSR BELL
        JMP NEXT
MRDLN   LDA #'*'+$80    ;1 行入力
        STA PROMPT
        JMP A2GETL
IRQ1    STX SX
        LDX SX
        JMP BREAK
;--- 画面の番地。A=行 → BASL ---
BASC1   PHA
        LSR A
        AND #3
        ORA #4
        STA BASL+1
        PLA
        AND #$18
        BCC BASC2
        ADC #$7F
BASC2   STA BASL
        ASL A
        ASL A
        ORA BASL
        STA BASL
        RTS
VTAB1   LDA CV
VTABZ1  JSR BASCALC
        CLC
        ADC WNDLFT
        STA BASL
        RTS
;--- 文字を出す ---
COUT1B  CMP #$A0
        BCC COUTZ
        AND INVFLG
COUTZ   STY YSAV1
        PHA
        JSR VIDOUT
        PLA
        LDY YSAV1
        RTS
VIDO1   CMP #$A0
        BCS STOADV
        TAY
        BPL STOADV      ;反転・点滅の文字
        CMP #$8D
        BEQ CR1
        CMP #$8A
        BEQ LF1
        CMP #$88
        BEQ BS1
        CMP #$87
        BNE VIDX
        JMP BELL1
STOADV  LDY CH
        STA (BASL),Y
ADV1A   INC CH
        LDA CH
        CMP WNDWTH
        BCS CR1
VIDX    RTS
BS1     DEC CH
        BPL VIDX
        LDA WNDWTH
        STA CH
        DEC CH
UP1     LDA WNDTOP
        CMP CV
        BCS VIDX
        DEC CV
        JMP VTAB1
CR1     LDA #0
        STA CH
LF1     INC CV
        LDA CV
        CMP WNDBTM
        BCC VTABZ1
        DEC CV
SCRL1   LDA WNDTOP      ;1 行上へ
        PHA
        JSR VTABZ1
SCRL2   LDA BASL
        STA BAS2L
        LDA BASL+1
        STA BAS2L+1
        LDY WNDWTH
        DEY
        PLA
        ADC #1
        CMP WNDBTM
        BCS SCRL4
        PHA
        JSR VTABZ1
SCRL3   LDA (BASL),Y
        STA (BAS2L),Y
        DEY
        BPL SCRL3
        BMI SCRL2
SCRL4   LDY #0
        JSR CLEOLZ1
        JMP VTAB1
CLREO1  LDY CH          ;ここから下を消す
        LDA CV
CLE1    PHA
        JSR VTABZ1
        JSR CLEOLZ1
        LDY #0
        PLA
        CLC
        ADC #1
        CMP WNDBTM
        BCC CLE1
        JMP VTAB1
HOME1   LDA WNDTOP
        STA CV
        LDY #0
        STY CH
        BEQ CLE1
CLEOL1  LDY CH
CLEOLZ1 LDA #$A0
CLEOL2  STA (BASL),Y
        INY
        CPY WNDWTH
        BCC CLEOL2
        RTS
WAIT1   SEC
WAIT2   PHA
WAIT3   SBC #1
        BNE WAIT3
        PLA
        SBC #1
        BNE WAIT2
        RTS
BELL1   LDA #$40        ;1kHz を 0.1 秒
        JSR WAIT
        LDY #$C0
BELL3   LDA #$0C
        JSR WAIT
        LDA SPKR
        DEY
        BNE BELL3
        RTS
;--- 文字を読む ---
RDKEY1  LDY CH          ;カーソルを点滅させる
        LDA (BASL),Y
        PHA
        AND #$3F
        ORA #$40
        STA (BASL),Y
        PLA
        JMP (KSWL)
KEYIN1  INC RNDL
        BNE KEYIN2
        INC RNDL+1
KEYIN2  BIT KBD
        BPL KEYIN1
        STA (BASL),Y
        LDA KBD
        BIT KBDSTB
        RTS
RDCHR1  JSR RDKEY
        CMP #$9B        ;ESC で画面の編集
        BNE RDCX
        JSR RDKEY
        JSR ESCAP
        JMP RDCHR1
RDCX    RTS
ESCAP   CMP #'@'+$80
        BEQ ESHOME
        CMP #'A'+$80
        BEQ ESADV
        CMP #'K'+$80
        BEQ ESADV
        CMP #'B'+$80
        BEQ ESBS
        CMP #'J'+$80
        BEQ ESBS
        CMP #'C'+$80
        BEQ ESLF
        CMP #'M'+$80
        BEQ ESLF
        CMP #'D'+$80
        BEQ ESUP
        CMP #'I'+$80
        BEQ ESUP
        CMP #'E'+$80
        BEQ ESEOL
        CMP #'F'+$80
        BNE RDCX
        JMP CLREO1
ESHOME  JMP HOME1
ESADV   JMP ADV1A
ESBS    JMP BS1
ESLF    JMP LF1
ESUP    JMP UP1
ESEOL   JMP CLEOL1
GETLZ1  JSR CROUT
A2GETL  LDA PROMPT      ;1 行読む → IN、X=長さ
        JSR COUT
        LDX #1
GLBS    TXA
        BEQ GETLZ1
        DEX
GLNXT   JSR RDCHAR
        CMP #$95        ;→ は画面の文字を写す
        BNE GL1
        LDA (BASL),Y
GL1     CMP #$E0
        BCC GL2
        AND #$DF        ;大文字に
GL2     CMP #$83        ;Ctrl-C は無視
        BEQ GLNXT
        STA IN,X
        CMP #$8D
        BEQ GLCR
        CMP #$88
        BEQ GLBK
        CMP #$98        ;Ctrl-X 取り消し
        BEQ GLCAN
        LDA INVFLG
        PHA
        LDA #$FF
        STA INVFLG
        LDA IN,X
        JSR COUT
        PLA
        STA INVFLG
        CPX #$F8
        BCC GL3
        JSR BELL
GL3     INX
        BNE GLNXT
GLCAN   LDA #'\'+$80
        JSR COUT
        JMP GETLZ1
GLBK    TXA
        BEQ GETLZ1
        LDA #$88
        JSR COUT
        JMP GLBS
GLCR    JSR CLREOL
        LDA #$8D
        JMP COUT
;--- 低解像度 ---
PLOT1   LSR A           ;A=縦 Y=横
        PHP
        JSR GBASC
        PLP
        LDA #$0F
        BCC PLOT2
        ADC #$E0
PLOT2   STA MASK
        LDA (GBASL),Y
        EOR LCOLOR
        AND MASK
        EOR (GBASL),Y
        STA (GBASL),Y
        RTS
GBASC   PHA             ;文字画面と同じ並び
        LSR A
        AND #3
        ORA #4
        STA GBASL+1
        PLA
        AND #$18
        BCC GBAS2
        ADC #$7F
GBAS2   STA GBASL
        ASL A
        ASL A
        ORA GBASL
        STA GBASL
        RTS
HLIN1   PHA             ;A=縦 Y=左 H2=右
        STA V2
HLIN2   LDA V2
        JSR PLOT1
        CPY H2
        INY
        BCC HLIN2
        PLA
        RTS
VLIN1   PHA             ;A=上 V2=下 Y=横
        JSR PLOT1
        PLA
        CMP V2
        BCS VLINX
        ADC #1
        BNE VLIN1
VLINX   RTS
CLRS1   LDY #47
        BNE CLRS2
CLRT1   LDY #39
CLRS2   STY V2
        LDY #39
        LDA LCOLOR
        PHA
        LDA #0
        STA LCOLOR
CLRS3   LDA #0
        JSR VLIN1
        DEY
        BPL CLRS3
        PLA
        STA LCOLOR
        RTS
SETC1   AND #$0F
        STA LCOLOR
        ASL A
        ASL A
        ASL A
        ASL A
        ORA LCOLOR
        STA LCOLOR
        RTS
SCRN1   LSR A           ;A=縦 Y=横 → 色
        PHP
        JSR GBASC
        LDA (GBASL),Y
        PLP
        BCC SCRN2
        LSR A
        LSR A
        LSR A
        LSR A
SCRN2   AND #$0F
        RTS
PREAD1  LDA PTRIG       ;X=番号 → Y=0-255
        LDY #0
        NOP
        NOP
PRD1    LDA PADDL0,X
        BPL PRD2
        INY
        BNE PRD1
        DEY
PRD2    RTS
INIT1   LDA #0
        STA HPAG
        STA WRAPF
        LDA LORES
        LDA LOWSCR
SETTX1  LDA TXTSET
        LDA #0
        BEQ SETW1
SETGR1  LDA TXTCLR
        LDA MIXSET
        LDA LOWSCR
        JSR CLRT1
        LDA #20
SETW1   STA WNDTOP
        LDA #0
        STA WNDLFT
        LDA #40
        STA WNDWTH
        LDA #24
        STA WNDBTM
        LDA #23
        STA CV
        JMP VTAB1
PRBY1   PHA
        LSR A
        LSR A
        LSR A
        LSR A
        JSR PRHX1
        PLA
PRHX1   AND #$0F
        CMP #10
        BCC PRHX2
        ADC #6
PRHX2   ADC #'0'+$80
        JMP COUT
PRER1   LDA #'E'+$80
        JSR COUT
        LDA #'R'+$80
        JSR COUT
        JSR COUT
        JMP BELL
RESET   CLD
        JSR SETNORM
        JSR INIT
        JSR SETVID
        JSR SETKBD
        JSR INITMN
        LDX #$FF
        TXS
        JSR HOME
        LDX #0          ;題名
RESE1   LDA TITLE,X
        BEQ MON
        JSR COUT
        INX
        BNE RESE1
MON     CLD
        JSR BELL
ESC
GETLIN  JMP GETLN
TITLE   .BYTE $A0,$A0,$A0,$A0,$A0,$A0,$A0,$A0,$A0,$A0,$A0,$A0,'R'+$80,'E'+$80,'T'+$80,'R'+$80,'O'+$80,'-'+$80,'6'+$80,'5'+$80,'0'+$80,'2'+$80,' '+$80,'I'+$80,'I'+$80,$8D,0
;
;==============================================================
; 実機と同じ番地の入口
;==============================================================
        .ORG $F800
PLOT    JMP PLOT1       ;F800 点
        .ORG $F819
HLINE   JMP HLIN1       ;F819 横線
        .ORG $F828
VLINE   JMP VLIN1       ;F828 縦線
        .ORG $F832
        JMP CLRS1       ;F832 低解像度の画面を消す
        .ORG $F836
        JMP CLRT1       ;F836 上の 40 行だけ
        .ORG $F864
SETCOL  JMP SETC1       ;F864 色
        .ORG $F871
        JMP SCRN1       ;F871 色を読む
        .ORG $FB1E
        JMP PREAD1      ;FB1E パドル
        .ORG $FB2F
INIT    JMP INIT1       ;FB2F
        .ORG $FB39
SETTXT  JMP SETTX1      ;FB39 文字画面
        .ORG $FB40
SETGR   JMP SETGR1      ;FB40 低解像度
        .ORG $FBC1
BASCALC JMP BASC1       ;FBC1
        .ORG $FBDD
        JMP BELL1       ;FBDD
        .ORG $FBF4
        JMP ADV1A       ;FBF4
        .ORG $FBFD
VIDOUT  JMP VIDO1       ;FBFD
        .ORG $FC10
        JMP BS1         ;FC10
        .ORG $FC1A
        JMP UP1         ;FC1A
        .ORG $FC22
VTAB    JMP VTAB1       ;FC22
        .ORG $FC42
        JMP CLREO1      ;FC42
        .ORG $FC58
HOME    JMP HOME1       ;FC58 画面を消す
        .ORG $FC62
        JMP CR1         ;FC62
        .ORG $FC66
        JMP LF1         ;FC66
        .ORG $FC70
        JMP SCRL1       ;FC70
        .ORG $FC9C
CLREOL  JMP CLEOL1      ;FC9C
        .ORG $FCA8
WAIT    JMP WAIT1       ;FCA8 待つ
        .ORG $FD0C
RDKEY   JMP RDKEY1      ;FD0C キー入力
        .ORG $FD1B
KEYIN   JMP KEYIN1      ;FD1B
        .ORG $FD35
RDCHAR  JMP RDCHR1      ;FD35
        .ORG $FD67
        JMP GETLZ1      ;FD67
        JMP A2GETL      ;FD6A 1 行入力
        .ORG $FD8E
CROUT   LDA #$8D        ;FD8E 改行
        BNE COUT
        .ORG $FDDA
PRBYTE  JMP PRBY1       ;FDDA
        .ORG $FDE3
PRHEX   JMP PRHX1       ;FDE3
        .ORG $FDED
ECHO
COUT    JMP (CSWL)      ;FDED 1 文字表示
COUT1   JMP COUT1B      ;FDF0
        .ORG $FE80
SETINV  LDA #$3F        ;FE80 反転
        BNE SETIF
SETNORM LDA #$FF        ;FE84 ふつう
SETIF   STA INVFLG
        RTS
SETKBD  LDA #<KEYIN     ;FE89
        STA KSWL
        LDA #>KEYIN
        STA KSWL+1
        RTS
        .ORG $FE93
SETVID  LDA #<COUT1     ;FE93
        STA CSWL
        LDA #>COUT1
        STA CSWL+1
        RTS
        .ORG $FF2D
PRERR   JMP PRER1       ;FF2D
        .ORG $FF3A
BELL    JMP BELL1       ;FF3A
        .ORG $FF3F
        LDA SP          ;FF3F レジスタを戻す
        PHA
        LDA SA
        LDX SX
        LDY SY
        PLP
        RTS
        STA SA          ;FF4A レジスタを保存
        STX SX
        STY SY
        PHP
        PLA
        STA SP
        TSX
        STX SS
        CLD
        RTS
        .ORG $FF59
        JMP RESET       ;FF59
        .ORG $FF65
        JMP MON         ;FF65 モニター
        .ORG $FF69
        JMP GETLIN      ;FF69
IRQ     STA SA
        PLA
        PHA
        AND #$10
        BNE IRQ2
        JMP (IRQLOC)
IRQ2    JMP IRQ1
        .ORG $FFFA
        .WORD $03FB
        .WORD RESET
        .WORD IRQ
        .END RESET
`};
MACHINES.apple2={
id:'apple2',name:'Apple II',clock:1022727,files:['fonts.js','basic-apple2.js'],screen:{w:560,h:384,cssW:700,cssH:480},sound:true,joystick:true,
ramTop:0xc000,isRom:a=>a>=0xc100,romBase:0xf800,firmware:APPLE2_SRC,
boots:[{id:'basic',name:'BASIC',keys:'D000R\r'},{id:'mon',name:'モニター',keys:''}],
basic:{cold:'D000R\r',txttab:0x801,ctrl:{BELL:7,LEFT:8,DOWN:10}},
samples:()=>SAMPLES_APPLE2,basicSamples:()=>[...BASIC_APPLE2,...BASIC_SAMPLES],
hint:'BASIC の印は「]」、モニターの印は「*」。BASIC からモニターへは「BYE」、戻るのは「Q」。← で 1 文字戻り、→ で画面の文字を写します。グラフィックから文字の画面に戻すには「TEXT」。',
romNote:'実機の ROM をお持ちなら、12KB のものは D000 に、モニターだけなら F800 に読み込めます。このサイトに実機の ROM は含まれていません。文字の形はこのページのものを使います。',
tapeHelp:`<table><tr><td>BASIC</td><td>SAVE で書き、NEW のあと LOAD で読みます（名前は付けません）</td></tr><tr><td>モニター</td><td>300.3FFW で書く、300.3FFT で読む（実機の R は、ここでは実行に使っています）</td></tr><tr><td>中止</td><td>信号を待っているときに何かキーを押す</td></tr></table>`,tapeNote:'信号は Apple II のカセットと同じ方式です。先頭音のあと、0 を 2000Hz、1 を 1000Hz の 1 周期で表し、最後に検査用の 1 バイトが付きます。',
help:`<h3>はじめに</h3>
<p>1977 年の Apple II です（RAM 48KB、ディスクなしの構成に仮想ディスクを追加）。文字、40x48 の低解像度 16 色、280x192 の高解像度 6 色とスピーカーが使えます。ファームウェアは一から書いたもので、よく使われる入口の番地は実機と同じです。</p>
<h3>BASIC</h3>
<p>Microsoft が公開したソースの Apple 用の設定を土台にしました。公開されたソースにグラフィックの文はないので、Applesoft BASIC と同じ書き方の文を足しています。</p>
<table>
<tr><td>GR　COLOR=n</td><td>低解像度の画面（下 4 行は文字）/ 色 0～15</td></tr>
<tr><td>PLOT x,y</td><td>点。HLIN a,b AT y と VLIN a,b AT x で線</td></tr>
<tr><td>HGR　HGR2</td><td>高解像度の画面。HGR2 は全画面</td></tr>
<tr><td>HCOLOR=n</td><td>0 黒 1 緑 2 紫 3 白 4 黒 5 橙 6 青 7 白</td></tr>
<tr><td>HPLOT x,y TO x,y</td><td>点と線。TO はいくつでも続けられます。HPLOT TO x,y は前の点から</td></tr>
<tr><td>TEXT　HOME</td><td>文字の画面に戻す / 画面を消す</td></tr>
<tr><td>VTAB n　HTAB n</td><td>カーソルの行（1～24）と桁（1～40）</td></tr>
<tr><td>INVERSE　FLASH　NORMAL</td><td>反転 / 点滅 / ふつうの文字</td></tr>
<tr><td>CALL 番地</td><td>機械語を呼ぶ。CALL -936 のような負の数も使えます</td></tr>
<tr><td>SAVE "名前"　LOAD "名前"</td><td>仮想ディスク。"D2:名前" "H1:名前" でドライブを指定。名前なしならカセット</td></tr>
<tr><td>CATALOG "H1:"</td><td>一覧。省略すると D1:</td></tr>
<tr><td>BYE</td><td>モニターへ</td></tr>
</table>
<p>SCRN( と PDL( 、図形（DRAW など）、ONERR はありません。HGR は 8192～16383 番地を使うので、大きなプログラムは消えることがあります（実機も同じ）。中断は <kbd>Ctrl</kbd>+<kbd>C</kbd>、GET の入力待ちだけは「リセット」で止めます。</p>
<h3>モニター</h3>
`+HELP_MON('<tr><td>300.3FFW　300.3FFT</td><td>カセットへ書く / カセットから読む</td></tr>')+`
<h3>ジョイスティック</h3>
<p>上のメニューで「矢印：ジョイスティック」を選ぶと、矢印キーがパドル 0 と 1、Z と X がボタンになります。その間、Z と X の文字は打てません。</p>
<h3>メモリと入出力</h3>
<table>
<tr><td>0300-03CF</td><td>機械語を置くのにおすすめの場所</td></tr>
<tr><td>0400-07FF / 0800-</td><td>文字と低解像度の画面 / BASIC のプログラム（0801 から）</td></tr>
<tr><td>2000-3FFF / 4000-5FFF</td><td>高解像度の画面 1 / 2</td></tr>
<tr><td>C000 / C010 / C030</td><td>キーボード / 受け取りの合図 / スピーカー</td></tr>
<tr><td>C050-C057</td><td>画面の切り替え</td></tr>
<tr><td>C100-CFFF</td><td>オリジナルの追加 ROM（カセット・DOS・モニター）</td></tr>
<tr><td>D000-F117</td><td>BASIC</td></tr>
<tr><td>FDED / FD0C / FDDA / FC58</td><td>1 文字表示 / キー入力 / 16 進 2 桁 / 画面消去</td></tr>
</table>`,
run:a=>({boot:'mon',keys:Asm6502.hex(a,4)+'R\r'}),
create(host){
const mem=new Uint8Array(65536),cass=new Cassette(1022727),disk=new DiskController(),now=()=>host.cycles(),font=font57();
let protect=true,typed=[],pasted=[],kbd=0,lastPoll=-1e9,polls=0,idle=0,sw={text:1,mix:0,page2:0,hires:0},spk=[],lvl=1,aT=0,pdlT=-1e9,joy={x:127,y:127,b0:0,b1:0};
const arrow=new Set();const joySet=()=>{joy.x=arrow.has('ArrowLeft')?0:arrow.has('ArrowRight')?255:127;joy.y=arrow.has('ArrowUp')?0:arrow.has('ArrowDown')?255:127};
const io=(a,w)=>{const t=now();
if(a<0xc010){if(w)return 0;if(t-lastPoll<=40)polls++;else polls=0;lastPoll=t;
if(!(kbd&128)){if(typed.length)kbd=typed.shift()|128;else if(pasted.length&&polls>=3)kbd=pasted.shift()|128;else if(polls>=3)idle++;else idle=0}
if(kbd&128){idle=0;polls=0}return kbd}
if(a<0xc020){kbd&=127;return kbd}
if(a<0xc030){cass.toggle(t);return 0}
if(a<0xc040){if(spk.length<20000)spk.push(t);return 0}
if(a<0xc050)return 0;
if(a<0xc058){switch(a&7){case 0:sw.text=0;break;case 1:sw.text=1;break;case 2:sw.mix=0;break;case 3:sw.mix=1;break;case 4:sw.page2=0;break;case 5:sw.page2=1;break;case 6:sw.hires=0;break;case 7:sw.hires=1}return 0}
if(a<0xc060)return 0;
if(a<0xc070)switch(a&7){case 0:return cass.input(t)?0x80:0;case 1:return joy.b0?0x80:0;case 2:return joy.b1?0x80:0;case 4:return t-pdlT<joy.x*11+8?0x80:0;case 5:return t-pdlT<joy.y*11+8?0x80:0;case 6:case 7:return t-pdlT<2800?0x80:0;default:return 0}
if(a<0xc080){pdlT=t;return 0}
return 0};
const LO=[[0,0,0],[221,0,51],[0,0,153],[221,34,221],[0,119,34],[85,85,85],[34,34,255],[102,170,255],[136,85,0],[255,102,0],[170,170,170],[255,153,136],[17,221,0],[255,255,0],[68,255,153],[255,255,255]].map(c=>rgb(...c));
const VIO=rgb(255,68,253),GRN=rgb(20,245,60),BLU=rgb(20,207,253),ORG=rgb(255,106,60),WHT=rgb(255,255,255),BLK=rgb(0,0,0),PH=rgb(89,255,143),DK=rgb(2,12,6);
const rowAdr=y=>((y&7)<<7)+(y>>3)*40;
const M={mem,cass,disk,arrows:'cursor',
get idle(){return idle},set idle(v){idle=v},get protect(){return protect},set protect(v){protect=v},get queued(){return pasted.length+typed.length},
ready:()=>idle>200&&!typed.length&&!pasted.length,
key(c){if(c>=97&&c<=122)c-=32;if(c===127)c=8;if(c===3){pasted=[];typed=[];kbd=0x83;return}typed.push(c)},
paste(s){for(const ch of s.replace(/\r\n?|\n/g,'\r')){let c=ch.charCodeAt(0);if(c>=97&&c<=122)c-=32;if(c===13||(c>=32&&c<96)||(c<32&&c!==10))pasted.push(c)}},
keyEvent(e,dn){if(M.arrows==='joy'){if(/^Arrow/.test(e.key)){dn?arrow.add(e.key):arrow.delete(e.key);joySet();return true}if(e.key==='z'||e.key==='Z'||e.key==='Alt'){joy.b0=dn;return true}if(e.key==='x'||e.key==='X'){joy.b1=dn;return true}}
if(!dn)return false;const k={ArrowLeft:8,ArrowRight:21,ArrowUp:11,ArrowDown:10}[e.key];if(k){M.key(k);return true}return false},
releaseKeys(){arrow.clear();joySet();joy.b0=joy.b1=0},
flushKeys(){typed=[];pasted=[];kbd=0},
reset(){typed=[];pasted=[];kbd=0;sw={text:1,mix:0,page2:0,hires:0}},
frame(t){cass.tick(t)},
rd(a){if(a<0xc000)return mem[a];if(a<0xc100)return a>=0xc0f0&&a<0xc0f4?disk.rd(a&3):io(a,false);return mem[a]},
wr(a,v){if(a<0xc000){mem[a]=v;return}if(a<0xc100){if(a>=0xc0f0&&a<0xc0f4)disk.wr(a&3,v);else io(a,true);return}if(!protect)mem[a]=v},
text(){let o='';for(let y=0;y<24;y++){let l='';for(let x=0;x<40;x++){const c=mem[0x400+rowAdr(y)+x]&63;l+=String.fromCharCode(c<32?c+64:c)}o+=l.trimEnd()+'\n'}return o.trimEnd()+'\n'},
draw(px){const blink=(Math.floor(now()/260000)&1)===1,W=560,tp=sw.page2?0x800:0x400;
const put=(x,y,c)=>{const p=y*2*W+x*2;px[p]=px[p+1]=px[p+W]=px[p+W+1]=c};
const textRow=(r,fg,bg)=>{for(let x=0;x<40;x++){const v=mem[tp+rowAdr(r)+x],inv=v<64||(v<128&&blink),g=(v&63)^32;for(let y=0;y<8;y++){const b=font[g*8+y];for(let k=0;k<7;k++)put(x*7+k,r*8+y,((b>>k&1)!==0)!==inv?fg:bg)}}};
const last=sw.text?0:sw.mix?20:24;
if(!sw.text){if(sw.hires){const hp=sw.page2?0x4000:0x2000,bits=new Uint8Array(284);for(let y=0;y<last*8;y++){const base=hp+((y&7)<<10)+rowAdr(y>>3);bits.fill(0);for(let x=0;x<40;x++){const b=mem[base+x];for(let k=0;k<7;k++)bits[1+x*7+k]=b>>k&1?1|(b>>6&2):b>>6&2}
for(let x=0;x<280;x++){const c=bits[x+1],l=bits[x]&1,r=bits[x+2]&1;let col=BLK;if(c&1)col=l||r?WHT:x&1?(c&2?ORG:GRN):(c&2?BLU:VIO);else if(l&&r)col=x&1?(bits[x]&2?BLU:VIO):(bits[x]&2?ORG:GRN);put(x,y,col)}}}
else for(let r=0;r<last;r++)for(let x=0;x<40;x++){const v=mem[tp+rowAdr(r)+x];for(let y=0;y<8;y++){const c=LO[y<4?v&15:v>>4];for(let k=0;k<7;k++)put(x*7+k,r*8+y,c)}}}
for(let r=last;r<24;r++)sw.text?textRow(r,PH,DK):textRow(r,WHT,BLK)},
audio(rate){const n=Math.min(8192,Math.floor((now()-aT)*rate/1022727)),o=new Float32Array(n);let i=0;const st=1022727/rate;let v=M._v||0;for(let k=0;k<n;k++){const t1=aT+(k+1)*st;let on=0,last=t1-st;while(i<spk.length&&spk[i]<t1){on+=lvl*(Math.max(last,spk[i])-last);last=Math.max(last,spk[i]);lvl=-lvl;i++}on+=lvl*(t1-last);const s=on/st*.18;v=v*.995+(s-(M._l||0));M._l=s;o[k]=v}
M._v=v;spk=spk.slice(i);aT+=n*st;if(now()-aT>2e5){aT=now();spk=[]}return o},
loadRoms(){mem.fill(0xff,0xc100);const b=Asm6502.assemble(BASIC_SRC);A2_BSYM=b.sym;const f=Asm6502.assemble(APPLE2_SRC());const used=new Set();for(const r of[b,f]){if(r.errors.length)throw new Error('ROM: '+r.errors.slice(0,9).map(e=>e.line+' '+e.msg+' | '+r.lines[e.line-1]).join('\n'));for(const[a,v]of r.bytes)if(a>=0xc100){if(used.has(a))throw new Error('ROM が重なっています: '+a.toString(16));used.add(a);mem[a]=v}}
const s=new Map(f.sym);for(const[k,v]of b.sym)if(!s.has(k))s.set(k,v);M.sym=s;return s}};
return M}};
