// サンプルプログラム
const SAMPLES_APPLE1=[
{name:'ハローワールド',file:'HELLO',src:`; ハローワールド：モニターの ECHO ($FFEF) で文字を出す
; アセンブル後、モニターで  300R  と打つと実行
ECHO    = $FFEF         ;A の文字を表示 (最上位ビットは 1 にする)
MONITR  = $FF1F         ;モニターへ戻る
        .ORG $0300
START   LDX #0
LOOP    LDA MSG,X
        BEQ DONE        ;0 なら終わり
        ORA #$80
        JSR ECHO
        INX
        BNE LOOP
DONE    JMP MONITR
MSG     .BYTE $0D,'HELLO, WORLD!  THIS IS A 6502.',$0D,0
        .END START
`},
{name:'エコー（打った文字を 16 進で）',file:'ECHO',src:`; 打った文字と、その文字コードを表示。ESC でモニターへ戻る
KBD     = $D010         ;キーボード データ
KBDCR   = $D011         ;BIT7=1 なら入力あり
ECHO    = $FFEF
PRBYTE  = $FFDC         ;A を 16 進 2 桁で表示
MONITR  = $FF1A
        .ORG $0300
START   LDA #$8D
        JSR ECHO
LOOP    LDA KBDCR
        BPL LOOP        ;入力を待つ
        LDA KBD
        CMP #$9B        ;ESC?
        BEQ EXIT
        PHA
        CMP #$A0        ;制御文字は表示しない
        BCC SKIP
        JSR ECHO
        LDA #'='+$80
        JSR ECHO
SKIP    PLA
        AND #$7F
        JSR PRBYTE
        LDA #' '+$80
        JSR ECHO
        JMP LOOP
EXIT    JMP MONITR
        .END START
`},
{name:'文字の表',file:'CHARS',src:`; Apple I で表示できる 64 文字を 16 個ずつ並べる
ECHO    = $FFEF
PRBYTE  = $FFDC
MONITR  = $FF1F
CH      = $10           ;いまの文字
        .ORG $0300
START   LDA #$20
        STA CH
ROW     LDA #$8D
        JSR ECHO
        LDA CH
        JSR PRBYTE
        LDA #':'+$80
        JSR ECHO
COL     LDA #' '+$80
        JSR ECHO
        LDA CH
        ORA #$80
        JSR ECHO
        INC CH
        LDA CH
        CMP #$60
        BEQ DONE
        AND #$0F
        BNE COL
        BEQ ROW
DONE    JMP MONITR
        .END START
`},
{name:'素数（エラトステネスのふるい）',file:'SIEVE',src:`; 素数：エラトステネスのふるいで 2～1000 の素数を 10 進で表示
ECHO    = $FFEF
MONITR  = $FF1F
N       = 1000
TABLE   = $1000         ;ふるい用の表
I       = $10           ;調べる数 (2 バイト)
P       = $12           ;表を指すポインタ
NUM     = $14
ZF      = $16           ;0 でない桁が出たか
        .ORG $0300
START   LDA #<TABLE     ;表を 0 で埋める (4 ページ)
        STA P
        LDA #>TABLE
        STA P+1
        LDX #4
        LDY #0
        TYA
CLR     STA (P),Y
        INY
        BNE CLR
        INC P+1
        DEX
        BNE CLR
        LDA #2
        STA I
        STX I+1
        LDA #$8D
        JSR ECHO
NEXT    CLC             ;P = TABLE + I
        LDA I
        ADC #<TABLE
        STA P
        LDA I+1
        ADC #>TABLE
        STA P+1
        LDY #0
        LDA (P),Y
        BNE SKIP        ;消されていれば素数ではない
        JSR PDEC
MARK    CLC             ;倍数を消す
        LDA P
        ADC I
        STA P
        LDA P+1
        ADC I+1
        STA P+1
        LDA P
        CMP #<TABLE+N+1
        LDA P+1
        SBC #>TABLE+N+1
        BCS SKIP
        LDA #1
        STA (P),Y
        BNE MARK
SKIP    INC I
        BNE SKIP1
        INC I+1
SKIP1   LDA I           ;I <= N の間くり返す
        CMP #<N+1
        LDA I+1
        SBC #>N+1
        BCC NEXT
        JMP MONITR
; I を 10 進で表示して空白を 1 つ。Y は 0 に戻す
PDEC    LDA I
        STA NUM
        LDA I+1
        STA NUM+1
        LDX #3
        LDA #0
        STA ZF
PD1     LDY #'0'+$80-1
PD2     INY             ;10 のべき乗を引けるだけ引く
        SEC
        LDA NUM
        SBC TENL,X
        PHA
        LDA NUM+1
        SBC TENH,X
        BCC PD3
        STA NUM+1
        PLA
        STA NUM
        JMP PD2
PD3     PLA
        TYA
        CPX #0
        BEQ PD4         ;1 の位は必ず出す
        CMP #'0'+$80
        BNE PD4
        BIT ZF
        BPL PD5         ;先頭の 0 は出さない
PD4     JSR ECHO
        LDA #$80
        STA ZF
PD5     DEX
        BPL PD1
        LDA #' '+$80
        JSR ECHO
        LDY #0
        RTS
TENL    .BYTE <1,<10,<100,<1000
TENH    .BYTE >1,>10,>100,>1000
        .END START
`},
{name:'ライフゲーム（40x23）',file:'LIFE',src:`; ライフゲーム。Apple I の端末は上書きできないので画面が下から流れます。
; 速度は「最高速」がおすすめ。何かキーを押すとモニターへ戻る
ECHO    = $FFEF
KBD     = $D010
KBDCR   = $D011
MONITR  = $FF1A
W       = 40
H       = 23
OLD     = $1000         ;いまの世代 (まわりに 1 マスの枠)
NEW     = $1800
STRIDE  = W+2
SP1     = $10           ;OLD を指す
DP1     = $12           ;NEW を指す
ROWS    = $14
SEED    = $15
CNT     = $16
        .ORG $0300
START   LDA #$A7        ;乱数の種
        STA SEED
        LDX #0          ;両方の盤面を消す
        TXA
CLR     STA OLD,X
        STA OLD+$100,X
        STA OLD+$200,X
        STA OLD+$300,X
        STA OLD+$400,X
        STA NEW,X
        STA NEW+$100,X
        STA NEW+$200,X
        STA NEW+$300,X
        STA NEW+$400,X
        INX
        BNE CLR
        JSR SETP
FILL    LDY #STRIDE+1   ;ランダムに置く
FILL1   JSR RND
        AND #3
        BNE FILL2
        LDA #1
        STA (SP1),Y
FILL2   INY
        CPY #STRIDE+1+W
        BNE FILL1
        JSR DOWN
        BNE FILL
GEN     JSR SETP        ;表示
        LDA #$8D
        JSR ECHO
SHOW    LDY #STRIDE+1
SHOW1   LDA (SP1),Y
        BEQ SHOW2
        LDA #'*'+$80
        .BYTE $2C       ;次の 2 バイトを飛ばす
SHOW2   LDA #' '+$80
        JSR ECHO
        INY
        CPY #STRIDE+1+W
        BNE SHOW1
        JSR DOWN
        BNE SHOW
        LDA KBDCR
        BPL CALC
        LDA KBD
        JMP MONITR
CALC    JSR SETP        ;次の世代を NEW に作る
CALC1   LDX #W
CALC2   LDY #0          ;まわりの 8 マスを数える
        CLC
        LDA (SP1),Y
        INY
        ADC (SP1),Y
        INY
        ADC (SP1),Y
        LDY #STRIDE
        ADC (SP1),Y
        LDY #STRIDE+2
        ADC (SP1),Y
        LDY #STRIDE+STRIDE
        ADC (SP1),Y
        INY
        ADC (SP1),Y
        INY
        ADC (SP1),Y
        LDY #STRIDE+1
        CMP #3
        BEQ LIVE
        CMP #2
        BNE DEAD
        LDA (SP1),Y     ;2 なら変わらない
        .BYTE $2C
DEAD    LDA #0
        .BYTE $2C
LIVE    LDA #1
        STA (DP1),Y
        INC SP1
        BNE CALC3
        INC SP1+1
CALC3   INC DP1
        BNE CALC4
        INC DP1+1
CALC4   DEX
        BNE CALC2
        LDA #STRIDE-W   ;次の行へ
        JSR ADDP
        BNE CALC1
        JSR SETP        ;NEW → OLD
        LDX #5
        LDY #0
COPY    LDA (DP1),Y
        STA (SP1),Y
        INY
        BNE COPY
        INC SP1+1
        INC DP1+1
        DEX
        BNE COPY
        JMP GEN
SETP    LDA #<OLD
        STA SP1
        LDA #>OLD
        STA SP1+1
        LDA #<NEW
        STA DP1
        LDA #>NEW
        STA DP1+1
        LDA #H
        STA ROWS
        RTS
DOWN    LDA #STRIDE
ADDP    PHA
        CLC
        ADC SP1
        STA SP1
        BCC ADDP1
        INC SP1+1
ADDP1   PLA
        CLC
        ADC DP1
        STA DP1
        BCC ADDP2
        INC DP1+1
ADDP2   DEC ROWS
        RTS
RND     LDA SEED        ;8 ビットの疑似乱数
        ASL A
        BCC RND1
        EOR #$1D
RND1    STA SEED
        RTS
        .END START
`},
{name:'BASIC から呼ぶ機械語（USR）',file:'USR',src:`; BASIC の USR 関数から呼べる機械語。値を 2 倍して返す
; 1. 「アセンブル」を押す  2. BASIC で次のように打つ
;    POKE 11,0:POKE 12,3        (USR の飛び先を $0300 に)
;    PRINT USR(21)
FACEXP  = $A0           ;BASIC の浮動小数点アキュムレータの指数
        .ORG $0300
DOUBLE  LDA FACEXP      ;0 はそのまま
        BEQ DONE
        INC FACEXP      ;指数を 1 増やす = 2 倍
DONE    RTS
        .END DOUBLE
`}];
const BASIC_SAMPLES=[
{name:'KUKU（九九）',file:'KUKU',src:`10 REM KUKU - MULTIPLICATION TABLE
20 FOR I=1 TO 9
30 FOR J=1 TO 9
40 N=I*J
50 IF N<10 THEN PRINT " ";
60 PRINT MID$(STR$(N),2);" ";
70 NEXT J
80 PRINT
90 NEXT I
`},
{name:'GUESS（数当て）',file:'GUESS',src:`10 REM GUESS THE NUMBER
20 INPUT "TYPE ANY NUMBER TO START";S
30 X=RND(-ABS(S)-1)
40 N=INT(RND(1)*100)+1:T=0
50 PRINT "I HAVE A NUMBER FROM 1 TO 100."
60 INPUT "YOUR GUESS";G
70 T=T+1
80 IF G<N THEN PRINT "TOO SMALL":GOTO 60
90 IF G>N THEN PRINT "TOO BIG":GOTO 60
100 PRINT "YES! YOU GOT IT IN";T;"TRIES."
110 INPUT "AGAIN (Y/N)";A$
120 IF LEFT$(A$,1)="Y" THEN 40
`},
{name:'PRIMES（素数）',file:'PRIMES',src:`10 REM PRIMES - SIEVE OF ERATOSTHENES
20 N=500:DIM F%(500)
30 FOR I=2 TO N
40 IF F%(I) THEN 80
50 PRINT I;
60 IF I*I>N THEN 80
70 FOR J=I*I TO N STEP I:F%(J)=1:NEXT
80 NEXT I
90 PRINT
`},
{name:'SINE（サインカーブ）',file:'SINE',src:`10 REM SINE CURVE
20 FOR A=0 TO 12.6 STEP .3
30 PRINT TAB(18+INT(16*SIN(A)+.5));"*"
40 NEXT
`},
{name:'HANOI（ハノイの塔）',file:'HANOI',src:`10 REM TOWERS OF HANOI
20 INPUT "HOW MANY DISKS (1-8)";N
30 IF N<1 OR N>8 THEN 20
40 DIM K(20),A(20),B(20):C=0:P=1
50 K(1)=N:A(1)=1:B(1)=3
60 GOSUB 100
70 PRINT C;"MOVES":END
100 IF K(P)=0 THEN RETURN
110 P=P+1:K(P)=K(P-1)-1:A(P)=A(P-1):B(P)=6-A(P-1)-B(P-1)
120 GOSUB 100:P=P-1
130 C=C+1:PRINT "DISK";K(P);"FROM";A(P);"TO";B(P)
140 P=P+1:K(P)=K(P-1)-1:A(P)=6-A(P-1)-B(P-1):B(P)=B(P-1)
150 GOSUB 100:P=P-1
160 RETURN
`},
{name:'LANDER（月着陸）',file:'LANDER',src:`10 REM MOON LANDER
20 H=500:V=50:F=120:T=0
30 PRINT "LAND SOFTLY! SPEED UNDER 5 AT HEIGHT 0"
40 PRINT "BURN 0-30 EACH SECOND. GRAVITY IS 5."
50 PRINT
60 PRINT "TIME";T;" HEIGHT";INT(H);" SPEED";INT(V);" FUEL";F
70 B=0:IF F<=0 THEN PRINT "OUT OF FUEL":GOTO 110
80 INPUT "BURN";B
90 IF B<0 OR B>30 THEN PRINT "0 TO 30 PLEASE":GOTO 80
100 IF B>F THEN B=F
110 F=F-B:W=V+5-B:H=H-(V+W)/2:V=W:T=T+1
120 IF H>0 THEN 60
130 PRINT:PRINT "TOUCHDOWN AT SPEED";INT(V)
140 IF V<=5 THEN PRINT "PERFECT LANDING!":END
150 IF V<=15 THEN PRINT "ROUGH, BUT YOU ARE ALIVE.":END
160 PRINT "YOU MADE A NEW CRATER."
`},
];
const BASIC_APPLE1=[...BASIC_SAMPLES,
{name:'MAZE（迷路もよう）',file:'MAZE',src:`10 REM RANDOM MAZE PATTERN
20 FOR I=1 TO 760
30 PRINT CHR$(47+45*INT(RND(1)*2));
40 NEXT
50 PRINT
`},
{name:'DISKTEST（ディスクの使い方）',file:'DISKTEST',src:`10 REM TRY THESE COMMANDS:
20 REM   SAVE "DISKTEST"      TO D1:
30 REM   SAVE "D2:MYPROG"     TO D2:
40 REM   SAVE "H1:MYPROG"     TO HARD DISK
50 REM   CATALOG    CATALOG "H1:"
60 REM   LOAD "H1:MYPROG"
70 REM   SAVE       TO CASSETTE
80 REM   LOAD       FROM CASSETTE
90 LIST
`}];
