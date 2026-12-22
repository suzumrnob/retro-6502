// PET 2001（BASIC 2 相当・40 桁・RAM 32KB）
// KERNAL と画面エディタはオリジナル。呼び出し口と主な番地は実機に合わせてある
let PET_BSYM=null;
const PET_SRC=()=>{const s=PET_BSYM||(PET_BSYM=Asm6502.assemble(BASIC_SRC).sym);
const eq=['CHRGOT','CHRGET','LET','FRMEVL','FRESTR','FRMNUM','GETADR','GETBYT','CHKCOM','RUNC','LNKPRG','READY','NEWSTT','STOP','SNERR','TYPERR','STROUT','INIT','VARTAB','TXTTAB','MEMSIZ','CURLIN','LINNUM','INDEX','TXTPTR'].map(n=>`${n.padEnd(8)}= $${Asm6502.hex(s.get(n),4)}`).join('\n');
return String.raw`;==============================================================
; RETRO-6502 KERNAL / EDITOR / MONITOR for PET 2001
;   オリジナル。Commodore 社のコードは含みません。
;   FFC0-FFEA の呼び出し口と、ゼロページの主な番地は実機と同じ。
;==============================================================
;--- BASIC の中の番地（組み立てのときに自動で入る） ---
${eq}
;--- ハードウェア ---
PIAPA   = $E810         ;PIA1 A: 下 4 ビット=キーボードの行
PIACRA  = $E811         ;BIT7=カセットの信号
PIAPB   = $E812         ;キーボードの列 (0=押されている)
PIACRB  = $E813         ;BIT7=垂直帰線 (60Hz)
VIAPB   = $E840         ;BIT3=カセットへの出力
VIAT1L  = $E844
VIAT1H  = $E845
VIAT2L  = $E848
VIAT2H  = $E849
VIAACR  = $E84B
VIAPCR  = $E84C
VIAIFR  = $E84D
VIAIER  = $E84E
SCREEN  = $8000
;--- ゼロページ（実機と同じ場所） ---
TIME    = $8D           ;時計 (上位が先)
CINV    = $90           ;IRQ の行き先
CBINV   = $92           ;BRK の行き先
NMINV   = $94
STATUS  = $96           ;ST
LSTX    = $97           ;いま押されているキー
SHFLAG  = $98
STKEY   = $9B           ;STOP キー ($EF=押されている)
VERCK   = $9D           ;1=VERIFY
NDX     = $9E           ;キーボード バッファの文字数
RVS     = $9F
INDX    = $A1           ;入力行の長さ
LXSP    = $A3           ;入力を始めた行と桁
BLNSW   = $A7           ;0=カーソル点滅
BLNCT   = $A8
GDBLN   = $A9           ;カーソルの下の文字
BLNON   = $AA
CRSW    = $AC           ;1=画面から読み取り中
LDTND   = $AE           ;開いているファイルの数
DFLTN   = $AF           ;入力装置
DFLTO   = $B0           ;出力装置
PNT     = $C4           ;カーソルのある行の先頭
PNTR    = $C6           ;桁
XAM     = $C7           ;転送の先頭
ST      = $C9           ;転送の終わり+1
QTSW    = $CD           ;引用符の中
FNLEN   = $D1
LA      = $D2
SECADR  = $D3
FA      = $D4           ;装置番号
LNMX    = $D5           ;行の長さ-1
VAL     = $D6
TBLX    = $D8           ;行
DATA    = $D9
NAMP    = $DA           ;ファイル名
INSRT   = $DC           ;挿入した空きの数
SCROW   = $DE           ;キー走査用
LDTB1   = $E0           ;行のつながり (BIT7=1 行の先頭)
SPC     = $FB
SAL     = $FD           ;スクロール用
;--- 作業場所 ---
IN      = $0200
LAT     = $0251         ;ファイル表 (番号・装置・2次番地)
FAT     = $025B
SAT     = $0265
KEYD    = $026F         ;キーボード バッファ (10)
TBUF    = $027A         ;カセット バッファ (192)
MAGIC   = $03C0         ;--- モニター ---
MODE    = $03C2
YSAV    = $03C3
ADRF    = $03C4
BYT     = $03C4
CNT     = $03C5
SA      = $03C6
SX      = $03C7
SY      = $03C8
SP      = $03C9
SS      = $03CA
BPL_    = $03CB
BPH_    = $03CF
BPO_    = $03D3
BPON    = $03D7
XQ      = $03D8
LEN     = $03E1
FMT     = $03E2
OPC     = $03E3
CHKSM   = $03E4         ;--- カセット ---
PASS    = $03E5
TERR    = $03E6
;--- 仮想ディスク装置（オリジナル） ---
DKCMD   = $E8F0
DKPAR   = $E8F1
DKDAT   = $E8F2
DKEOF   = $E8F3
;
;==============================================================
; B000: DOS とモニター
;==============================================================
        .ORG $B000
        JMP MONIN       ;B000 モニターへ (SYS 45056)
        JMP CATLOG      ;B003
        JMP BYE         ;B006
        JMP XLETC       ;B009
; CATALOG と BYE は予約語表に入りきらないので、代入文の前に見分ける
XLETC   LDY #0
XCAT1   LDA XCATN,Y
        BEQ XCAT2
        CMP (TXTPTR),Y
        BNE XBYE
        INY
        BNE XCAT1
XCAT2   JSR XSKIP
        JMP CATLOG
XBYE    LDY #0
XBYE1   LDA XBYEN,Y
        BEQ XBYE2
        CMP (TXTPTR),Y
        BNE XLETN
        INY
        BNE XBYE1
XBYE2   JSR XSKIP
        JMP BYE
XSKIP   DEY             ;Y 文字進める
        TYA
        CLC
        ADC TXTPTR
        STA TXTPTR
        BCC XSKIP1
        INC TXTPTR+1
XSKIP1  JMP CHRGET
XCATN   .BYTE 'CATA',$BC,0 ;LOG は予約語なので 1 バイト
XBYEN   .BYTE 'BYE',0
XLETN   JMP LET
CATLOG  LDX #0          ;CATALOG [ドライブ]
        STX FNLEN
        JSR CHRGOT
        BEQ CATL1
        JSR STRARG
CATL1   JSR SENDNM
        JSR DCAT
        BCS CATERR
        RTS
CATERR  JMP DKERR
BYE     BNE CATRTS
        JMP MONIN
CATRTS  RTS
${FW.dos({top:'$80'})};--- モニターの入口 ---
MONIN   JSR INITMN
ESC     LDA #'\'+$80
        JSR ECHO
GETLIN  JMP GETLN
MWARM   LDX #$FA        ;BASIC へ
        TXS
        JMP READY
BRKENT  PLA             ;BRK。IRQ の入口で積んだ Y X A を戻す
        TAY
        PLA
        TAX
        PLA
        STA SA
        CLI
        JSR INITMS
        JMP BREAK
; レジスタの表示を壊さないように、初めてのときだけ初期化する
INITMS  LDA MAGIC
        CMP #$65
        BNE INITM1
        LDA MAGIC+1
        CMP #$02
        BEQ INITM2
INITM1  TXA
        PHA
        LDA SA
        PHA
        JSR INITMN
        PLA
        STA SA
        PLA
        TAX
INITM2  RTS
MRDLN   LDY #0          ;1 行入力（画面エディタを使う）
MRD1    JSR CHRIN
        ORA #$80
        STA IN,Y
        CMP #$8D
        BEQ MRD2
        INY
        CPY #80
        BNE MRD1
        LDA #$8D
        STA IN,Y
MRD2    RTS
ECHO    PHA
        AND #$7F
        JSR CHROUT
        PLA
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
${FW.monitor({help:['300.30F DUMP     300:A9 00 STORE','300R RUN  300L LIST  300S STEP','300K BREAK  U CLEAR  X REGS  G GO','/CAT /LOAD N /SAVE N 300.3FF /RUN N','Q RETURN TO BASIC']})}${FW.tables};
;==============================================================
; F000: KERNAL
;==============================================================
        .ORG $F000
RESET   LDX #$FF
        SEI
        TXS
        CLD
        LDA #0          ;0 と 2 ページを消す（3 ページの機械語は残す）
        TAX
RES1    STA $00,X
        STA $0200,X
        INX
        BNE RES1
        JSR IOINIT
        LDA #3
        STA DFLTO
        JSR CLRSCR
        CLI
        JMP INIT        ;BASIC を起動
IOINIT  LDA #<IRQDEF
        STA CINV
        LDA #>IRQDEF
        STA CINV+1
        LDA #<BRKENT
        STA CBINV
        LDA #>BRKENT
        STA CBINV+1
        LDA #<NMIDEF
        STA NMINV
        LDA #>NMIDEF
        STA NMINV+1
        LDA #0
        STA PIACRA      ;A: 下 4 ビット出力
        LDA #$0F
        STA PIAPA
        LDA #$3C
        STA PIACRA
        LDA #0          ;B: 入力
        STA PIACRB
        STA PIAPB
        LDA #$3D        ;CB1 で割り込み
        STA PIACRB
        LDA #$1E
        STA VIAPB+2
        STA VIAPB
        LDA #$0C        ;大文字と図形
        STA VIAPCR
        LDA #$FF
        STA LSTX
        STA STKEY
        RTS
NMIDEF  JMP READY
;--- 割り込み ---
IRQENT  PHA
        TXA
        PHA
        TYA
        PHA
        TSX
        LDA $0104,X
        AND #$10
        BEQ IRQE1
        JMP (CBINV)
IRQE1   JMP (CINV)
IRQDEF  JSR UDTIM
        LDA BLNSW       ;カーソル
        BNE IRQD2
        DEC BLNCT
        BNE IRQD2
        LDA #20
        STA BLNCT
        LDY PNTR
        LDA BLNON
        BNE IRQD1
        LDA (PNT),Y
        STA GDBLN
        INC BLNON
        EOR #$80
        STA (PNT),Y
        BCC IRQD2
        BCS IRQD2
IRQD1   LDA GDBLN
        STA (PNT),Y
        DEC BLNON
IRQD2   JSR SCNKEY
        BIT PIAPB       ;割り込みの印を消す
        PLA
        TAY
        PLA
        TAX
        PLA
        RTI
UDTIM   INC TIME+2      ;1/60 秒
        BNE UDT1
        INC TIME+1
        BNE UDT1
        INC TIME
UDT1    LDA TIME        ;24 時間で 0 に戻す
        CMP #$4F
        BCC UDT2
        LDA TIME+1
        CMP #$1A
        BCC UDT2
        LDA #0
        STA TIME
        STA TIME+1
        STA TIME+2
UDT2    LDA #9          ;STOP キー
        STA PIAPA
        LDA PIAPB
        ORA #$EF
        CMP #$EF
        BEQ UDT3
        LDA #$FF
UDT3    STA STKEY
        RTS
;--- キーボード ---
SCNKEY  LDA #0
        STA SHFLAG
        LDA #$FF
        STA DATA+4      ;$DD: 見つけたキー
        LDX #0          ;行
        LDY #0          ;表の位置
SCN1    STX PIAPA
        LDA PIAPB
        STX SCROW
        LDX #8
SCN2    LSR A
        BCS SCN4
        PHA
        LDA KEYTAB,Y
        BNE SCN3
        INC SHFLAG      ;シフト
        BNE SCN5
SCN3    STY DATA+4
SCN5    PLA
SCN4    INY
        DEX
        BNE SCN2
        LDX SCROW
        INX
        CPX #10
        BNE SCN1
        LDY DATA+4
        CPY LSTX
        BEQ SCNX        ;押しっぱなし
        STY LSTX
        CPY #$FF
        BEQ SCNX
        LDA KEYTAB,Y
        CMP #$FF
        BEQ SCNX
        LDX SHFLAG
        BEQ SCN6
        ORA #$80
SCN6    LDX NDX
        CPX #10
        BCS SCNX
        STA KEYD,X
        INC NDX
SCNX    RTS
; キーの並び（行ごとに 8 個。0=シフト、FF=なし）
KEYTAB  .BYTE '!','#','%','&','(',$5F,$13,$1D
        .BYTE '"','$',$27,'\',')',$FF,$11,$14
        .BYTE 'Q','E','T','U','O',$5E,'7','9'
        .BYTE 'W','R','Y','I','P',$FF,'8','/'
        .BYTE 'A','D','G','J','L',$FF,'4','6'
        .BYTE 'S','F','H','K',':',$FF,'5','*'
        .BYTE 'Z','C','B','M',';',$0D,'1','3'
        .BYTE 'X','V','N',',','?',$FF,'2','+'
        .BYTE 0,'@',']',$FF,'>',0,'0','-'
        .BYTE $12,'[',' ','<',$03,$FF,'.','='
;--- STOP の検査 ---
STKCHK  LDA STKEY
        CMP #$EF
        BNE STKX
        PHP
        JSR CLRCHN
        LDA #0
        STA NDX
        PLP
STKX    RTS
STOPR   JSR STKCHK
        JMP STOP        ;BASIC の STOP 文（Z=0 ならすぐ戻る）
;--- 1 文字取り出す（なければ 0） ---
GETIN   LDA DFLTN
        BNE CHRDEV
        LDA NDX
        BEQ GETX
        SEI
        STX SAL
        LDA KEYD
        PHA
        LDX #0
GETI1   LDA KEYD+1,X
        STA KEYD,X
        INX
        CPX #9
        BNE GETI1
        DEC NDX
        LDX SAL
        PLA
        CLI
GETX    RTS
;--- 1 文字入力。キーボードなら 1 行を画面から読む ---
CHRIN   LDA DFLTN
        BEQ CHRKB
CHRDEV  CMP #3
        BNE *+5
        JMP CHRSCR
        CMP #8
        BNE CHRD1
        BIT DKEOF       ;ディスク
        BMI CHRD3
        LDA DKDAT
        BIT DKEOF
        BPL CHRD2
        PHA
        LDA #$40        ;ST=64: 終わり
        STA STATUS
        PLA
CHRD2   RTS
CHRD3   LDA #$42        ;終わりを過ぎた
        STA STATUS
CHRD1   LDA #13
        RTS
CHRKB   LDA CRSW
        BNE CHRSCR
        TYA
        PHA
        TXA
        PHA
        LDA TBLX        ;打ち始めの位置
        STA LXSP
        LDA PNTR
        STA LXSP+1
KWAIT   LDA NDX
        STA BLNSW
        BEQ KWAIT
KWAITE  JSR CUROFF
        JSR GETIN
        CMP #$83        ;シフト+STOP = LOAD と RUN
        BNE KEY1
        LDX #9
        SEI
        STX NDX
KRUN    LDA RUNTXT-1,X
        STA KEYD-1,X
        DEX
        BNE KRUN
        CLI
        BEQ KWAIT
KEY1    CMP #13
        BEQ KEYCR
        CMP #$8D
        BEQ KEYCR
        JSR SCRPUT
        JMP KWAIT
RUNTXT  .BYTE 'LOAD',13,'RUN',13
KEYCR   LDY LNMX        ;行の終わりを探す
KCR1    LDA (PNT),Y
        CMP #$20
        BNE KCR2
        DEY
        BPL KCR1
KCR2    INY
        STY INDX
        LDY #0
        STY QTSW
        STY INSRT
        STY PNTR
        LDX TBLX        ;打ち始めと同じ行なら、そこから
        CPX LXSP
        BNE KCR3
        LDA LXSP+1
        CMP LNMX
        BCS KCR3
        STA PNTR
KCR3    INC CRSW
        PLA
        TAX
        PLA
        TAY
CHRSCR  STY SAL         ;画面から 1 文字
        LDY PNTR
        LDA CRSW
        BEQ CHS0
        CPY INDX
        BCS CHSEND
CHS0    LDA (PNT),Y
        STA DATA
        AND #$3F
        ASL DATA
        BIT DATA
        BPL CHS1
        ORA #$80
CHS1    BCC CHS2
        LDY QTSW
        BNE CHS3
CHS2    BVS CHS3
        ORA #$40
CHS3    INC PNTR
        JSR QUOTE
        LDY SAL
        RTS
CHSEND  LDA #0
        STA CRSW
        STA QTSW
        LDY SAL
        LDA #13
        RTS
QUOTE   CMP #'"'
        BNE QUOX
        PHA
        LDA QTSW
        EOR #1
        STA QTSW
        PLA
QUOX    RTS
CUROFF  SEI
        LDA #1
        STA BLNSW
        LDA BLNON
        BEQ CURO1
        LDA GDBLN
        LDY PNTR
        STA (PNT),Y
        LDA #0
        STA BLNON
CURO1   LDA #2
        STA BLNCT
        CLI
        RTS
;--- 1 文字出力 ---
CHROUT  PHA
        LDA DFLTO
        CMP #3
        BNE CHO1
        PLA
        JMP SCRPUT
CHO1    CMP #8
        BNE CHO2
        PLA
        CMP #10         ;改行は CR だけ書く
        BEQ CHO3
        STA DKDAT
CHO3    RTS
CHO2    PLA             ;ほかの装置へは捨てる
        RTS
; 画面へ。A X Y は変わらない
SCRPUT  STA DATA
        PHA
        TXA
        PHA
        TYA
        PHA
        LDA #0
        STA CRSW
        LDA DATA
        BPL *+5
        JMP PUTHI
        CMP #13
        BEQ PUTCR
        CMP #$20
        BCC PUTCTL
        CMP #$60
        BCC PUT1
        AND #$DF
        BNE PUT2
PUT1    AND #$3F
PUT2    PHA
        LDA DATA
        JSR QUOTE
        PLA
PUTSC   LDX RVS
        BEQ PUTSC1
PUTRV   ORA #$80
PUTSC1  LDX INSRT
        BEQ PUTSC2
        DEC INSRT
PUTSC2  LDY PNTR
        STA (PNT),Y
        JSR ADVANC
PUTX    PLA
        TAY
        PLA
        TAX
        PLA
        RTS
PUTCR   JSR DOCR
        JMP PUTX
PUTCTL  CMP #20         ;削除
        BNE PUTC1
        JSR DODEL
        JMP PUTX
PUTC1   LDX INSRT       ;引用符の中では反転文字で表す
        BNE PUTRV0
        LDX QTSW
        BEQ PUTC2
PUTRV0  CMP #10
        BEQ PUTX
        BNE PUTRV
PUTC2   CMP #17
        BNE PUTC3
        JSR CDOWN
        JMP PUTX
PUTC3   CMP #18
        BNE PUTC4
        STA RVS
        BEQ PUTX
        BNE PUTX
PUTC4   CMP #19
        BNE PUTC5
        JSR HOME
        JMP PUTX
PUTC5   CMP #29
        BNE PUTC6
        JSR ADVANC
        JMP PUTX
PUTC6   CMP #14         ;小文字の画面へ
        BNE PUTX
        LDA #$0E
        STA VIAPCR
        BNE PUTX
PUTHI   AND #$7F
        CMP #$7F
        BNE PUTH1
        LDA #$5E        ;パイ
PUTH1   CMP #$20
        BCC PUTH2
        ORA #$40
        JMP PUTSC
PUTH2   CMP #13
        BEQ PUTCR
        LDX QTSW
        BEQ PUTH3
        ORA #$40
        JMP PUTRV
PUTH3   CMP #20
        BNE PUTH4
        JSR DOINS
        JMP PUTX
PUTH4   LDX INSRT
        BEQ PUTH5
        ORA #$40
        JMP PUTRV
PUTH5   CMP #17
        BNE PUTH6
        JSR CUP
        JMP PUTX
PUTH6   CMP #18
        BNE PUTH7
        LDA #0
        STA RVS
        JMP PUTX
PUTH7   CMP #29
        BNE PUTH8
        JSR CLEFT
        JMP PUTX
PUTH8   CMP #19
        BNE PUTH9
        JSR CLRSCR
        JMP PUTX
PUTH9   CMP #14         ;大文字の画面へ
        BNE PUTH0
        LDA #$0C
        STA VIAPCR
PUTH0   JMP PUTX
;--- カーソルの動き。TBLX=行、PNT=つながった行の先頭、PNTR=桁 (0-79) ---
SETLIN  LDX TBLX        ;TBLX と PNTR(0-39) から決め直す
        LDA LDTB1,X
        BMI SETL1
        DEX
        LDA PNTR
        CLC
        ADC #40
        STA PNTR
SETL1   LDA LDTB1,X
        ORA #$80
        STA PNT+1
        LDA LINLO,X
        STA PNT
        LDA #39
        CPX #24
        BCS SETL2
        LDY LDTB1+1,X
        BMI SETL2
        LDA #79
SETL2   STA LNMX
        RTS
ADVANC  INC PNTR
        LDA PNTR
        CMP #40
        BEQ ADV40
        CMP #80
        BNE ADVX
        JMP DOCRL       ;80 桁を越えたら次の行へ
ADV40   LDX TBLX        ;40 桁を越えた
        CPX #24
        BNE ADV1
        JSR SCROLL
        LDX TBLX
        BPL ADV2
ADV1    LDA LNMX
        CMP #79
        BEQ ADV3
ADV2    LDA LDTB1+1,X   ;次の行を続きにする
        AND #$7F
        STA LDTB1+1,X
        LDA #79
        STA LNMX
ADV3    INC TBLX
ADVX    RTS
DOCR    LDA #0
        STA RVS
        STA QTSW
        STA INSRT
DOCRL   LDA #0
        STA PNTR
        LDX TBLX        ;つながった行の次へ
DCR1    INX
        CPX #25
        BCS DCR2
        LDA LDTB1,X
        BPL DCR1
DCR2    DEX
        STX TBLX
        JMP DOWN1
CDOWN   LDX TBLX
        INX
        CPX #25
        BCS DOWN1
        LDA LDTB1,X
        BMI DOWN1
        LDA PNTR        ;続きの行へ
        CLC
        ADC #40
        STA PNTR
        STX TBLX
        RTS
DOWN1   LDX TBLX
        CPX #24
        BNE DOWN2
        JSR SCROLL
DOWN2   INC TBLX
COL40   LDA PNTR
        CMP #40
        BCC COL41
        SBC #40
        STA PNTR
COL41   JMP SETLIN
CUP     LDX TBLX
        BEQ CUPX
        DEC TBLX
        JMP COL40
CUPX    RTS
CLEFT   LDA PNTR
        BNE CLE1
        LDX TBLX
        BEQ CUPX
        DEC TBLX
        LDA #39
        STA PNTR
        JMP SETLIN
CLE1    DEC PNTR
        LDA PNTR
        CMP #39
        BNE CUPX
        DEC TBLX
        RTS
HOME    LDA #0
        STA TBLX
        STA PNTR
        JMP SETLIN
CLRSCR  LDX #24         ;画面を消す
CLS1    LDA LINHI,X
        STA LDTB1,X
        DEX
        BPL CLS1
        LDX #0
        LDA #$20
CLS2    STA SCREEN,X
        STA SCREEN+$100,X
        STA SCREEN+$200,X
        STA SCREEN+$300,X
        INX
        BNE CLS2
        JMP HOME
DODEL   LDA PNTR        ;左の 1 文字を消して詰める
        BNE DEL1
        JSR CLEFT
        LDY PNTR
        LDA #$20
        STA (PNT),Y
        RTS
DEL1    JSR CLEFT
        LDY PNTR
DEL2    CPY LNMX
        BEQ DEL3
        INY
        LDA (PNT),Y
        DEY
        STA (PNT),Y
        INY
        BNE DEL2
DEL3    LDA #$20
        STA (PNT),Y
        RTS
DOINS   LDY LNMX        ;1 文字分あける
        LDA (PNT),Y
        CMP #$20
        BNE INSX
        CPY PNTR
        BEQ INSX
INS1    DEY
        LDA (PNT),Y
        INY
        STA (PNT),Y
        DEY
        CPY PNTR
        BNE INS1
        LDA #$20
        STA (PNT),Y
        INC INSRT
INSX    RTS
; 1 行上へ。行の先頭が欠けないところまで送る
SCROLL  LDX #0
SCR1    LDA LINLO,X
        STA SAL
        LDA LINHI,X
        STA SAL+1
        LDA LINLO+1,X
        STA VAL
        LDA LINHI+1,X
        STA VAL+1
        LDY #39
SCR2    LDA (VAL),Y
        STA (SAL),Y
        DEY
        BPL SCR2
        LDA LDTB1+1,X   ;つながりの印も移す
        AND #$80
        STA DATA
        LDA LINHI,X
        AND #$7F
        ORA DATA
        STA LDTB1,X
        INX
        CPX #24
        BNE SCR1
        LDA LINHI+24
        STA LDTB1+24
        LDY #39
        LDA #$20
SCR3    STA SCREEN+960,Y
        DEY
        BPL SCR3
        DEC TBLX
        LDA LDTB1
        BPL SCROLL
        LDA PNT         ;PNT も 1 行分 (か 2 行分) 上へ
        PHA
        LDX TBLX
        LDA LDTB1,X
        BMI SCR4
        DEX
SCR4    LDA LINLO,X
        STA PNT
        LDA LINHI,X
        STA PNT+1
        PLA
        RTS
LINLO   .BYTE ${Array.from({length:25},(_,i)=>'$'+Asm6502.hex(i*40&255,2)).join(',')}
LINHI   .BYTE ${Array.from({length:25},(_,i)=>'$'+Asm6502.hex(0x80+(i*40>>8),2)).join(',')}
;--- 入出力の切り替え ---
CLALL   LDA #0
        STA LDTND
CLRCHN  LDA #0
        STA DFLTN
        LDA #3
        STA DFLTO
        RTS
CHKIN   JSR FNDFIL
        LDA FA
        STA DFLTN
        LDA #0
        STA STATUS
        RTS
CHKOUT  JSR FNDFIL
        LDA FA
        STA DFLTO
        RTS
; X=ファイル番号 → FA SECADR。なければエラー
FNDFIL  TXA
        JSR FNDF0
        BNE FNDERR
        LDA FAT,Y
        STA FA
        LDA SAT,Y
        STA SECADR
        RTS
FNDF0   LDY LDTND
FNDF1   DEY
        BMI FNDF2
        CMP LAT,Y
        BNE FNDF1
FNDF2   RTS             ;Z=1 なら見つかった
FNDERR  LDX #0
IOERR   STX TERR        ;X=文の位置。BASIC のエラーにする
        JSR CLRCHN
        LDA #13
        JSR CHROUT
        LDA #'?'
        JSR CHROUT
        LDX TERR
IOE1    LDA MSGS,X
        PHA
        AND #$7F
        JSR CHROUT
        INX
        PLA
        BPL IOE1
        JMP TYPERR      ;「 ERROR」と行番号
MSGS
M_NOPEN .BYTE 'FILE NOT OPE','N'+$80
M_OPEN  .BYTE 'FILE OPE','N'+$80
M_LOAD  .BYTE 'LOA','D'+$80
M_DEV   .BYTE 'DEVICE NOT PRESEN','T'+$80
M_VER   .BYTE 'VERIF','Y'+$80
M_NAME  .BYTE 'FILE NAM','E'+$80
M_SRCH  .BYTE 13,'SEARCHIN','G'+$80
M_FND   .BYTE 13,'FOUND',' '+$80
M_LDG   .BYTE 13,'LOADIN','G'+$80
M_VRG   .BYTE 13,'VERIFYIN','G'+$80
M_OK    .BYTE 13,'O','K'+$80
M_WRT   .BYTE 13,'WRITING',' '+$80
PRMSG   LDY CURLIN+1    ;直接実行のときだけ表示
        INY
        BNE PRMX
PRMSG1  LDA MSGS,X
        PHA
        AND #$7F
        JSR CHROUT
        INX
        PLA
        BPL PRMSG1
PRMX    RTS
;--- 引数 ---
STRARG  JSR FRMEVL      ;文字列 → FNLEN NAMP
        JSR FRESTR
        STA FNLEN
        LDA INDEX
        STA NAMP
        LDA INDEX+1
        STA NAMP+1
        RTS
BYTARG  JSR CHKCOM      ;「,数」→ X
        JMP GETBYT
SENDNM  LDA FNLEN       ;DOS にファイル名を渡す
        LDX NAMP
        LDY NAMP+1
        JMP SETNAM
; LOAD SAVE VERIFY の引数: [名前[,装置[,2次番地]]]
; 装置を省くと、名前があればディスク (8)、なければカセット (1)
LSARG   LDA #0
        STA FNLEN
        STA SECADR
        LDA #1
        STA FA
        JSR CHRGOT
        BEQ LSAX
        LDA #8
        STA FA
        JSR STRARG
        JSR CHRGOT
        BEQ LSAX
        JSR BYTARG
        STX FA
        JSR CHRGOT
        BEQ LSAX
        JSR BYTARG
        STX SECADR
LSAX    RTS
CHKDEV  LDX #M_DEV-MSGS
        LDA FA
        CMP #1
        BEQ LSAX
        CMP #8
        BEQ LSAX
        JMP IOERR
DKERR   LDA #13         ;DOS のエラー
        JSR CHROUT
        JSR DERR
        LDX #M_LOAD-MSGS
        JMP IOERR
PRGRNG  LDA TXTTAB
        STA XAM
        LDA TXTTAB+1
        STA XAM+1
        LDA VARTAB
        STA ST
        LDA VARTAB+1
        STA ST+1
        RTS
;--- SAVE ---
SAVE    JSR LSARG
        JSR CHKDEV
        CMP #1
        BEQ SAVET
        JSR SENDNM
        JSR PRGRNG
        LDA #'B'
        JSR DSAVE
        BCS DKERR
        RTS
SAVET   JMP TSAVE
;--- LOAD / VERIFY ---
VERIFY  LDA #1
        .BYTE $2C
LOAD    LDA #0
        STA VERCK
        JSR LSARG
        JSR CHKDEV
        CMP #1
        BEQ LOADT
        LDY #0          ;"$" なら一覧
        LDA (NAMP),Y
        CMP #'$'
        BNE LOAD1
        STY FNLEN
        JSR SENDNM
        JSR DCAT
        RTS
LOAD1   JSR SENDNM
        LDA MEMSIZ+1
        STA VAL
        LDA VERCK
        BNE VERD
        LDA #0          ;保存したときの番地へ
        JSR DLOAD
        BCS DKERR
        LDA NAMP
        STA XAM
        LDA NAMP+1
        STA XAM+1
LODEND  LDA XAM         ;BASIC の先頭に読んだか
        CMP TXTTAB
        BNE LODML
        LDA XAM+1
        CMP TXTTAB+1
        BNE LODML
        LDA ST
        STA VARTAB
        LDA ST+1
        STA VARTAB+1
        JSR RUNC
        JSR LNKPRG
        LDX CURLIN+1
        INX
        BEQ LODDIR
        JMP NEWSTT      ;プログラムの中なら続けて実行
LODDIR  JMP READY
LODML   RTS
LOADT   JMP TLOAD
VERD    LDA #1          ;ディスクの照合
        JSR DKDO
        BNE VERDE
        LDX #5
VERD1   LDA DKDAT
        DEX
        BNE VERD1
        JSR PRGRNG
        LDY #0
VERD2   BIT DKEOF
        BMI VERD3
        LDA DKDAT
        CMP (XAM),Y
        BNE VERBAD
        JSR INCXAM
        BCC VERD2
        BIT DKEOF
        BPL VERBAD
VEROK   LDX #M_OK-MSGS
        JMP PRMSG
VERD3   JSR CMPXAM
        BCS VEROK
VERBAD  LDX #M_VER-MSGS
        JMP IOERR
VERDE   JMP DKERR
;--- SYS ---
SYS     JSR FRMNUM
        JSR GETADR
        JMP (LINNUM)
;--- OPEN / CLOSE ---
OPEN    JSR GETBYT
        STX LA
        LDA #0
        STA SECADR
        STA FNLEN
        LDA #1
        STA FA
        JSR CHRGOT
        BEQ OPEN1
        JSR BYTARG
        STX FA
        JSR CHRGOT
        BEQ OPEN1
        JSR BYTARG
        STX SECADR
        JSR CHRGOT
        BEQ OPEN1
        JSR CHKCOM
        JSR STRARG
OPEN1   LDA LA
        JSR FNDF0
        BNE OPEN2
        LDX #M_OPEN-MSGS
        JMP IOERR
OPEN2   LDX LDTND
        CPX #10
        BCS OPENE
        LDA LA
        STA LAT,X
        LDA FA
        STA FAT,X
        LDA SECADR
        STA SAT,X
        LDA FA
        CMP #8
        BNE OPEN5
        LDA FNLEN
        BEQ OPEN5       ;名前がなければ命令用 (15)
        LDY #0          ;「,」の前までが名前
OPEN3   LDA (NAMP),Y
        CMP #','
        BEQ OPEN4
        INY
        CPY FNLEN
        BNE OPEN3
OPEN4   TYA
        PHA
        LDX #1          ;1=読む 2=書く
        LDY FNLEN
        DEY
        LDA (NAMP),Y    ;最後が W なら書く
        CMP #'W'
        BNE OPEN6
        DEY
        LDA (NAMP),Y
        CMP #','
        BNE OPEN6
        INX
OPEN6   STX DATA
        PLA
        STA FNLEN
        JSR SENDNM
        LDA DATA
        JSR DKDO
        BNE OPENDE
        LDX #5          ;読むときは見出し 5 バイトを飛ばす
        LDA DATA
        CMP #2
        BEQ OPEN8
OPEN7   LDA DKDAT
        DEX
        BNE OPEN7
        BEQ OPEN5
OPEN8   LDA #'T'
        STA DKDAT
        LDA #0
        STA DKDAT
        STA DKDAT
        LDX LDTND       ;書き込み中の印
        LDA #1
        STA SAT,X
OPEN5   INC LDTND
        RTS
OPENE   LDX #M_OPEN-MSGS
        JMP IOERR
OPENDE  JMP DKERR
CLOSE   JSR GETBYT
        TXA
        JSR FNDF0
        BNE CLOSEX
        LDA FAT,Y
        CMP #8
        BNE CLOS1
        LDA SAT,Y
        CMP #1
        BNE CLOS1
        LDA #3
        JSR DKDO
        BNE OPENDE
CLOS1   LDX LDTND       ;最後の項目で埋める
        DEX
        STX LDTND
        LDA LAT,X
        STA LAT,Y
        LDA FAT,X
        STA FAT,Y
        LDA SAT,X
        STA SAT,Y
CLOSEX  RTS
;==============================================================
; カセット（Commodore 形式。パルスの長さ S=352 M=512 L=672us）
;==============================================================
; 半周期を 1 つ書く。X: 0=S 1=M 2=L
WHALF   LDA #$20
WHA1    BIT VIAIFR      ;前の半周期が終わるまで待つ
        BEQ WHA1
        LDA VIAPB
        EOR #8
        STA VIAPB
        LDA PLO,X
        STA VIAT2L
        LDA PHI,X
        STA VIAT2H
        RTS
PLO     .BYTE <174,<254,<334
PHI     .BYTE >174,>254,>334
WPULSE  JSR WHALF       ;1 周期
        JMP WHALF
WBIT    BCS WBIT1       ;0=S,M 1=M,S
        LDX #0
        JSR WPULSE
        LDX #1
        JMP WPULSE
WBIT1   LDX #1
        JSR WPULSE
        LDX #0
        JMP WPULSE
WBYTE   STA BYT         ;頭の印 L,M ＋ 8 ビット ＋ 奇数パリティ
        LDX #2
        JSR WPULSE
        LDX #1
        JSR WPULSE
        LDA #1
        STA CNT
        LDY #8
WBY1    LSR BYT
        BCC WBY2
        INC CNT
WBY2    JSR WBIT
        DEY
        BNE WBY1
        LSR CNT
        JMP WBIT
; 短いパルスを Y x 256 個
WLEAD   LDX #0
WLE1    TXA
        PHA
        LDX #0
        JSR WPULSE
        PLA
        TAX
        DEX
        BNE WLE1
        DEY
        BNE WLE1
        RTS
; XAM-ST の範囲を 2 回書く。Y=先頭音の長さ
WBLOCK  JSR WLEAD
        LDA #$80
        STA PASS
WBK1    LDA XAM
        PHA
        LDA XAM+1
        PHA
        LDA #9          ;数え下げ 9..1
WBK2    PHA
        ORA PASS
        JSR WBYTE
        PLA
        SEC
        SBC #1
        BNE WBK2
        STA CHKSM
WBK3    LDY #0
        LDA (XAM),Y
        PHA
        EOR CHKSM
        STA CHKSM
        PLA
        JSR WBYTE
        JSR INCXAM
        BCC WBK3
        LDA CHKSM
        JSR WBYTE
        LDX #2          ;終わりの印 L,S
        JSR WPULSE
        LDX #0
        JSR WPULSE
        PLA
        STA XAM+1
        PLA
        STA XAM
        LDY #79
WBK4    LDX #0
        JSR WPULSE
        DEY
        BNE WBK4
        LDA PASS
        BEQ WBKX
        LDA #0
        STA PASS
        BEQ WBK1
WBKX    RTS
; 見出し (192 バイト) を作る
MKHDR   LDX #0
        LDA #$20
MKH1    STA TBUF,X
        INX
        CPX #192
        BNE MKH1
        LDA #1
        STA TBUF
        LDX #3
MKH2    LDA XAM,X
        STA TBUF+1,X
        DEX
        BPL MKH2
        LDY #0
MKH3    CPY FNLEN
        BCS MKHX
        LDA (NAMP),Y
        STA TBUF+5,Y
        INY
        CPY #16
        BNE MKH3
MKHX    RTS
HDRRNG  LDA #<TBUF
        STA XAM
        LDA #>TBUF
        STA XAM+1
        LDA #<TBUF+192
        STA ST
        LDA #>TBUF+192
        STA ST+1
        RTS
TSAVE   LDX #M_WRT-MSGS
        JSR PRMSG
        JSR PRNAM
        JSR PRGRNG
        JSR MKHDR
        SEI
        LDX #0
        STX VIAIER+0
        LDA PLO
        STA VIAT2L
        LDA #0
        STA VIAT2H
        JSR HDRRNG
        LDY #40         ;約 3.6 秒
        JSR WBLOCK
        JSR PRGRNG
        LDY #16         ;約 1.4 秒
        JSR WBLOCK
        CLI
        RTS
PRNAM   LDY CURLIN+1
        INY
        BNE PRNX
        LDY #0
PRN1    CPY FNLEN
        BCS PRNX
        LDA (NAMP),Y
        JSR CHROUT
        INY
        BNE PRN1
PRNX    RTS
; 1 周期を読む。A: 0=S $20=M $60=L。C=1 なら STOP
RPULSE  LDA PIAPB
        AND #$10
        BEQ RPSTOP
        BIT PIACRA
        BPL RPULSE
        LDA PIAPA       ;印を消す
        LDA VIAIFR
        PHA
        LDA #1          ;T2=432us T1=592us を測り直す
        STA VIAT2H
        LDA #2
        STA VIAT1H
        PLA
        AND #$60
        CLC
        RTS
RPSTOP  SEC
        RTS
; 1 バイト読む。C=0 なら A に値、V は使わない。C=1: A=0 終わりの印 / 1 誤り / 2 STOP
RBYTE   JSR RPULSE      ;L を探す
        BCS RBSTP
        CMP #$60
        BNE RBYTE
RBYTE1  JSR RPULSE
        BCS RBSTP
        CMP #$20
        BEQ RBY1
        LDA #0          ;L,S = 終わり
        SEC
        RTS
RBSTP   LDA #2
        RTS
RBY1    LDA #1
        STA CNT
        LDY #9
RBY2    JSR RPULSE
        BCS RBSTP
        PHA
        JSR RPULSE
        BCS RBSTP1
        STA DATA
        PLA
        CMP DATA        ;M,S なら 1
        BEQ RBERR
        PHP
        DEY
        BEQ RBPAR
        PLP
        ROR BYT
        BIT BYT
        BPL RBY2
        INC CNT
        BNE RBY2
RBPAR   PLP
        LDA CNT
        ADC #0
        LSR A           ;1 の数＋パリティ＋1 は偶数
        BCS RBERR
        LDA BYT
        CLC
        RTS
RBSTP1  PLA
        JMP RBSTP
RBERR   LDA #1
        SEC
        RTS
; 1 ブロックを XAM から読む（1 回目が誤りなら 2 回目）。C=1 失敗、A=2 なら STOP
RBLOCK  LDA #$80
        STA PASS
RBK0    LDA #9
        STA PIAPA
        LDA #<430       ;タイマーの下位を用意
        STA VIAT2L
        LDA #<590
        STA VIAT1L
        LDA #0
        STA VIAACR
        LDX #0
RBK1    JSR RPULSE      ;先頭音: 短いのが 40 個続く
        BCC *+5
        JMP RBKSTP
        CMP #0
        BNE RBK0
        INX
        CPX #40
        BNE RBK1
RBK2    JSR RBYTE       ;数え下げ
        BCS RBKE
        TAX
        AND #$7F
        CMP #1
        BNE RBK2
        TXA
        AND #$80
        CMP PASS
        BEQ RBK3
        LDA PASS        ;2 回目を読むはずが 1 回目だった
        BEQ RBK0
        LDA #0          ;1 回目を逃した
        STA PASS
RBK3    LDA XAM
        PHA
        LDA XAM+1
        PHA
        LDA #0
        STA CHKSM
        STA TERR
RBK4    JSR RBYTE
        BCS RBK6
        PHA
        EOR CHKSM
        STA CHKSM
        JSR CMPXAM
        PLA
        BCS RBK4        ;最後は検査用のバイト
        LDY VERCK
        BEQ RBK5
        LDY #0
        CMP (XAM),Y
        BEQ RBK51
        LDY #$80
        STY TERR
        BNE RBK51
RBK5    STA (XAM),Y
RBK51   JSR INCXAM
        JMP RBK4
RBK6    TAY
        PLA
        TAX
        PLA
        CPY #2
        BEQ RBKSTP
        CPY #1
        BEQ RBKRT
        LDY CHKSM
        BNE RBKRT
        LDY TERR
        BNE RBKBAD
        CLC
        RTS
RBKRT   STX XAM+1       ;2 回目で読み直す
        STA XAM
        LDA PASS
        BEQ RBKBAD
        LDA #0
        STA PASS
        JMP RBK0
RBKE    CMP #2
        BNE RBKRTJ
RBKSTP  LDA #2
        SEC
        RTS
RBKRTJ  JMP RBK0
RBKBAD  LDA #1
        SEC
        RTS
; --- LOAD / VERIFY（カセット） ---
TLOAD   LDX #M_SRCH-MSGS
        JSR PRMSG
        LDA VERCK
        PHA
TLO1    LDA #0
        STA VERCK
        JSR HDRRNG
        SEI
        JSR RBLOCK
        CLI
        BCS TLERR
        LDA TBUF
        CMP #1
        BNE TLO1
        LDX #M_FND-MSGS
        JSR PRMSG
        LDY #0          ;見つけた名前
TLO2    LDA TBUF+5,Y
        LDX CURLIN+1
        INX
        BNE TLO3
        JSR CHROUT
TLO3    INY
        CPY #16
        BNE TLO2
        LDY #0          ;頼まれた名前と比べる
TLO4    CPY FNLEN
        BCS TLO5
        LDA (NAMP),Y
        CMP TBUF+5,Y
        BNE TLO1
        INY
        BNE TLO4
TLO5    PLA
        STA VERCK
        LDX #M_LDG-MSGS
        TAY
        BEQ TLO6
        LDX #M_VRG-MSGS
TLO6    JSR PRMSG
        LDX #3
TLO7    LDA TBUF+1,X
        STA XAM,X
        DEX
        BPL TLO7
        SEI
        JSR RBLOCK
        CLI
        BCS TLERR2
        LDA VERCK
        BNE TLOV
        LDA TBUF+1
        STA XAM
        LDA TBUF+2
        STA XAM+1
        LDA TBUF+3
        STA ST
        LDA TBUF+4
        STA ST+1
        JMP LODEND
TLOV    JMP VEROK
TLERR   TAX
        PLA
        TXA
TLERR2  CMP #2
        BEQ TLSTOP
        LDA VERCK
        BNE TLOVE
        LDX #M_LOAD-MSGS
        JMP IOERR
TLOVE   JMP VERBAD
TLSTOP  LDA #$EF        ;STOP キー
        STA STKEY
        JMP STOPR
;==============================================================
; 呼び出し口（実機と同じ番地）
;==============================================================
        .ORG $FFC0
        JMP OPEN        ;FFC0
        JMP CLOSE       ;FFC3
        JMP CHKIN       ;FFC6
        JMP CHKOUT      ;FFC9
        JMP CLRCHN      ;FFCC
        JMP CHRIN       ;FFCF
        JMP CHROUT      ;FFD2
        JMP LOAD        ;FFD5
        JMP SAVE        ;FFD8
        JMP VERIFY      ;FFDB
        JMP SYS         ;FFDE
        JMP STOPR       ;FFE1
        JMP GETIN       ;FFE4
        JMP CLALL       ;FFE7
        JMP UDTIM       ;FFEA
        .ORG $FFFA
        .WORD NMIENT
        .WORD RESET
        .WORD IRQENT
        .ORG $FFF0
NMIENT  JMP (NMINV)
        .END RESET
`};
MACHINES.pet={
id:'pet',name:'PET 2001',clock:1000000,files:['fonts.js','basic-pet.js'],screen:{w:352,h:232,cssW:704,cssH:464},sound:true,
ramTop:0x9000,isRom:a=>a>=0x9000&&(a<0xe800||a>=0xf000),romBase:0xf000,memStart:0x8000,firmware:PET_SRC,
boots:[{id:'basic',name:'BASIC',keys:''},{id:'mon',name:'モニター',keys:'BYE\r'}],bootWait:true,
basic:{cold:'',txttab:0x401,ctrl:{CLR:0x93,HOME:0x13,DOWN:0x11,UP:0x91,RIGHT:0x1d,LEFT:0x9d,RVS:0x12,OFF:0x92,DEL:0x14,INST:0x94,PI:0xff}},
samples:()=>SAMPLES_PET,basicSamples:()=>[...BASIC_PET,...BASIC_SAMPLES],
hint:'画面のどこでも、カーソルを動かして書き直し、Enter を押すとその行が入力されます。シフト+英字で図形文字、Esc か Ctrl+C で中断（STOP）、Shift+Home で画面消去。モニターは BASIC で「BYE」。',
romNote:'実機の ROM をお持ちなら、BASIC を C000、エディタを E000、KERNAL を F000 に読み込めます（BASIC 2 用）。このサイトに実機の ROM は含まれていません。文字の形はこのページのものを使います。実機の ROM に替えると、D1: などの仮想ディスクは使えません。',
help:`<h3>はじめに</h3>
<p>1977 年の Commodore PET 2001 です（RAM 32KB、BASIC 2 相当）。Microsoft が公開したソースには Commodore 用の設定が残っていて、それをそのまま組み立てています。そのため、予約語の番号や BASIC の中の番地が実機の BASIC 2 とそろっています。画面・キーボード・カセットを受け持つ KERNAL は、一から書いたものです。</p>
<h3>キーボード</h3>
<table>
<tr><td>矢印　Home</td><td>カーソルを動かす。リストを直接書き直して Enter で登録できます</td></tr>
<tr><td>Shift+Home</td><td>画面を消す（CLR）</td></tr>
<tr><td>Backspace　Insert</td><td>1 文字消す / 1 文字分あける</td></tr>
<tr><td>Shift+英字</td><td>図形文字（♠ や罫線）</td></tr>
<tr><td>Tab / Shift+Tab</td><td>反転文字の開始 / 終わり（RVS）</td></tr>
<tr><td>Esc か Ctrl+C</td><td>STOP。実行を中断</td></tr>
<tr><td>^　_　Shift+^</td><td>↑（べき乗）　←　π</td></tr>
</table>
<p>引用符の中でカーソルキーや CLR を押すと反転した記号になり、PRINT したときに実行されます。下の BASIC 画面では {CLR} {HOME} {DOWN} {UP} {RIGHT} {LEFT} {RVS} {OFF} {$C1} のように書きます。</p>
<h3>BASIC</h3>
<table>
<tr><td>SAVE "名前"</td><td>仮想ディスク D1: に保存。"D2:名前" "H1:名前" でドライブを指定</td></tr>
<tr><td>LOAD "名前"</td><td>読み込む。LOAD "$" でも一覧が出ます</td></tr>
<tr><td>CATALOG "H1:"</td><td>一覧。省略すると D1:</td></tr>
<tr><td>SAVE　LOAD　VERIFY</td><td>名前なし、または SAVE "名前",1 のように装置番号 1 を付けるとカセット</td></tr>
<tr><td>OPEN 1,8,2,"名前,S,W"</td><td>ディスクの文字ファイルに書く（読むときは ,S,R）。PRINT#1 INPUT#1 GET#1 CLOSE 1 で使い、終わりは ST=64。同時に開けるのは読み書き 1 つずつ</td></tr>
<tr><td>TI　TI$</td><td>時計（1/60 秒）　時刻。TI$="123000" で合わせます</td></tr>
<tr><td>SYS 番地</td><td>機械語を呼ぶ</td></tr>
<tr><td>BYE</td><td>モニターへ</td></tr>
</table>
<p>画面は 32768 番地から 1000 文字。POKE 59468,14 で小文字、12 で図形文字に切り替わります。音は POKE 59467,16:POKE 59466,15:POKE 59464,音程（0 で止める）です。</p>
<h3>モニター</h3>
`+HELP_MON()+`
<h3>メモリと入出力</h3>
<table>
<tr><td>0000-7FFF</td><td>RAM。BASIC のプログラムは 0401 から。033A-03BF は機械語に使えます</td></tr>
<tr><td>8000-83E7</td><td>画面</td></tr>
<tr><td>B000-BFFF</td><td>DOS とモニター（オリジナルの追加 ROM）</td></tr>
<tr><td>C000-E1DC</td><td>BASIC</td></tr>
<tr><td>E810 / E840 / E8F0</td><td>PIA（キーボード）/ VIA（音・タイマー・カセット）/ 仮想ディスク</td></tr>
<tr><td>F000-FFFF</td><td>KERNAL。FFD2 1 文字表示、FFCF 入力、FFE4 キー 1 文字、FFE1 STOP</td></tr>
</table>`,
tapeHelp:`<table><tr><td>BASIC</td><td>SAVE で書き、NEW のあと LOAD で読みます。SAVE "名前",1 と LOAD "名前",1 なら名前で探せます</td></tr><tr><td>中止</td><td>Esc（STOP）</td></tr></table>`,tapeNote:'信号は Commodore のデータセット（C2N）と同じ方式です。長さの違う 3 種類の波で表し、同じ内容を 2 回書きます。',
run:a=>({boot:'mon',keys:'BYE\r'+Asm6502.hex(a,4)+'R\r'}),
create(host){
const mem=new Uint8Array(65536),cass=new Cassette(1e6),disk=new DiskController(),now=()=>host.cycles(),font=petFont();
let protect=true,pasted=[],nextV=16667,retr=0,cra=0,crb=0,pa=0,ddra=0,vf=0,cf=0,down=new Map(),pb=0,lastLvl=0,romOk=true;
const via=new Via(now,(a,v)=>{if(a===0&&((v^pb)&8)){pb=v;cass.toggle(now())}else if(a===0)pb=v;sched()});
const KEYS=[['!','#','%','&','(','_','Home','ArrowRight'],['"','$',"'",'\\',')',null,'ArrowDown','Backspace'],['q','e','t','u','o','^','7','9'],['w','r','y','i','p',null,'8','/'],['a','d','g','j','l',null,'4','6'],['s','f','h','k',':',null,'5','*'],['z','c','b','m',';','Enter','1','3'],['x','v','n',',','?',null,'2','+'],['SHIFT','@',']',null,'>',null,'0','-'],['Tab','[',' ','<','Escape',null,'.','=']];
const pos=new Map();KEYS.forEach((r,i)=>r.forEach((k,j)=>{if(k)pos.set(k,[i,j])}));
// 押されているキー: 名前 → {行, 列, シフト, 離せる時刻, 離した}
const row=n=>{let b=0xff;for(const k of down.values()){if(k.r===n)b&=~(1<<k.c);if(k.sh&&n===8)b&=~1}return b};
const press=(name,id,sh)=>{const p=pos.get(name);if(!p)return false;const o=down.get(id);if(o&&!o.up)return true;const k={r:p[0],c:p[1],sh,up:false};if([...down.values()].some(x=>x.up)||wait.length)wait.push([id,k]);else{k.min=now()+40000;down.set(id,k)}return true};
// 速く打ったキーは、前のキーを離し終えてから順に押す
const wait=[];const nextKey=()=>{if(wait.length&&!down.size){const[id,k]=wait.shift();k.min=now()+40000;down.set(id,k)}};
const cassIn=()=>{const l=cass.input(now());if(l!==lastLvl){lastLvl=l;if(!l||cass.edges>1)cf=0x80}};
let snd={t:0},gap=0;
const M={mem,cass,disk,next:16667,
get protect(){return protect},set protect(v){protect=v},
paste(s){for(const ch of s.replace(/\r\n?|\n/g,'\r')){let c=ch.charCodeAt(0);if(c>=97&&c<=122)c-=32;if(c===13||(c>=32&&c<96)||c===3)pasted.push(c)}},
key(c){if(c===3||c===27){pasted=[];const id='#stop';down.set(id,{r:9,c:4,sh:false,min:now()+60000,up:true})}else M.paste(String.fromCharCode(c))},
keyEvent(e,dn){const id=e.code||e.key;if(!dn){const k=down.get(id);if(k)k.up=true;for(const w of wait)if(w[0]===id)w[1].up=true;return true}
let k=e.key,sh=e.shiftKey;if(k==='Shift'||k==='Control'||k==='CapsLock')return false;
if(e.ctrlKey){if(k.toLowerCase()==='c'){M.key(3);return true}return false}
if(k.length===1){const l=k.toLowerCase();if(l>='a'&&l<='z'){k=l;if(!sh)sh=false}else if(k==='|'||k==='~'){k='^';sh=true}else sh=false}
if(k==='ArrowLeft'){k='ArrowRight';sh=true}else if(k==='ArrowUp'){k='ArrowDown';sh=true}else if(k==='Insert'){k='Backspace';sh=true}else if(k==='Delete')k='Backspace';
if(e.repeat){if(!pos.has(k))return false;const p=pos.get(k),i=p[0]*8+p[1];if(mem[0x97]===i&&mem[0x9e]===0)mem[0x97]=0xff;return true}
return press(k,id,sh)},
releaseKeys(){for(const w of wait)w[1].up=true;for(const k of down.values())k.up=true},
flushKeys(){pasted=[];down.clear()},
reset(){pasted=[];down.clear();via.reset();cra=crb=vf=cf=0;nextV=now()+16667;sched()},
ready(){const s=M.sym;return!pasted.length&&!wait.length&&mem[0x9e]===0&&mem[0x9b]!==0xef&&!down.has('#stop')&&M.cpu.pc>=s.get('KWAIT')&&M.cpu.pc<s.get('KWAITE')},
get queued(){return pasted.length},
// 画面の文字（テスト用）
text(){let o='';for(let y=0;y<25;y++){let l='';for(let x=0;x<40;x++){const v=mem[0x8000+y*40+x]&127;l+=v<32?String.fromCharCode(v+64):v<64?String.fromCharCode(v):'~'}o+=l.trimEnd()+'\n'}return o.trimEnd()+'\n'},
frame(t){cass.tick(t)},
event(){const t=now();if(t>=nextV){nextV+=16667;if(t>=nextV)nextV=t+16667;vf=0x80;retr=t;for(const[k,v]of down)if(v.up&&t>v.min){down.delete(k);gap=1}
if(gap)gap=gap<3?gap+1:0;else nextKey();
if(pasted.length&&mem[0x9e]===0&&M.cpu.pc>=M.sym.get('KWAIT')&&M.cpu.pc<M.sym.get('KWAITE')){let n=0;while(n<10&&pasted.length){const c=pasted.shift();mem[0x26f+n++]=c;if(c===13)break}mem[0x9e]=n}}
via.update(t);sched()},
rd(a){if(a<0x8000)return mem[a];if(a<0x9000)return mem[0x8000|a&0x3ff];
if(a>=0xe800&&a<0xf000){
if(a>=0xe8f0&&a<0xe8f4)return disk.rd(a&3);
if(a<0xe820&&a>=0xe810)switch(a&3){
case 0:if(!(cra&4))return ddra;cf=0;return(pa&15)|0xf0&~0x10;
case 1:cassIn();return cra&0x3f|cf;
case 2:if(!(crb&4))return 0;vf=0;sched();return row(pa&15);
case 3:return crb&0x3f|vf}
if(a>=0xe840&&a<0xe850){const v=via.rd(a&15);if((a&15)===0)return(v&0x1f)|(now()-retr<1200?0:0x20)|0xc0;sched();return v}
return a>>8}
return mem[a]},
wr(a,v){if(a<0x8000){mem[a]=v;return}if(a<0x9000){mem[0x8000|a&0x3ff]=v;return}
if(a>=0xe800&&a<0xf000){
if(a>=0xe8f0&&a<0xe8f4){disk.wr(a&3,v);return}
if(a<0xe820&&a>=0xe810)switch(a&3){case 0:if(cra&4)pa=v;else ddra=v;return;case 1:cra=v;return;case 2:return;case 3:crb=v;sched();return}
if(a>=0xe840&&a<0xe850){soundTo(now());via.wr(a&15,v)}return}
if(!protect)mem[a]=v},
draw(px){const G=rgb(89,255,143),K=rgb(4,20,10),lo=(via.r[12]&0x0e)===0x0e?1024:0;px.fill(K);
for(let y=0;y<25;y++)for(let x=0;x<40;x++){const c=mem[0x8000+y*40+x],inv=c&128?255:0;let p=(16+y*8)*352+16+x*8;for(let r=0;r<8;r++,p+=352){const b=font[lo+(c&127)*8+r]^inv;if(b)for(let k=0;k<8;k++)if(b&(128>>k))px[p+k]=G}}},
audio(rate){soundTo(now());const n=Math.min(8192,Math.floor((now()-snd.t0)*rate/1e6)),o=new Float32Array(n);let i=0,q=snd.q;for(let k=0;k<n;k++){const t=snd.t0+k*1e6/rate;while(i<q.length-1&&q[i+1].t<=t)i++;const s=q[i];if(s.on){const b=Math.floor((t-s.t)/s.p)&7;o[k]=(s.sr>>(7-b)&1)?.12:-.12}}
snd={t0:snd.t0+n*1e6/rate,q:[q[q.length-1]]};if(now()-snd.t0>2e5)snd.t0=now();return o},
loadRoms(){mem.fill(0xff,0x9000);const b=Asm6502.assemble(BASIC_SRC);PET_BSYM=b.sym;const f=Asm6502.assemble(PET_SRC());const used=new Set();for(const r of[b,f]){if(r.errors.length)throw new Error('ROM: '+r.errors.slice(0,9).map(e=>e.line+' '+e.msg+' | '+r.lines[e.line-1]).join('\n'));for(const[a,v]of r.bytes)if(a>=0x9000){if(used.has(a))throw new Error('ROM が重なっています: '+a.toString(16));used.add(a);mem[a]=v}}
const s=new Map(f.sym);for(const[k,v]of b.sym)if(!s.has(k))s.set(k,v);s.set('VARTAB',b.sym.get('VARTAB'));M.sym=s;return s}};
snd={t0:0,q:[{t:0,on:false}]};
function soundTo(t){const on=(via.r[11]&0x1c)===0x10,p=2*((via.lat2&255)+2),sr=via.r[10],l=snd.q[snd.q.length-1];if(!l||l.on!==on||l.p!==p||l.sr!==sr){if(snd.q.length<4000)snd.q.push({t,on,p,sr})}}
function sched(){if(M.cpu)M.cpu.irq=((crb&1)&&vf)||via.irq?true:false;M.next=Math.min(nextV,via.next)}
return M}};
