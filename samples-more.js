// PET 2001・Apple II・Atari 800 のサンプル
const BASIC_PET=[
{name:'HEARTS（図形文字もよう）',file:'HEARTS',src:`10 REM GRAPHIC CHARACTERS ON THE SCREEN
20 PRINT "{CLR}"
30 FOR I=1 TO 300
40 P=32768+INT(RND(1)*1000)
50 C=INT(RND(1)*4):IF C=0 THEN POKE P,83
60 IF C=1 THEN POKE P,65
70 IF C=2 THEN POKE P,90
80 IF C=3 THEN POKE P,88
90 NEXT
100 PRINT "{HOME}{RVS} {$D3}{$C1}{$DA}{$D8} PET 2001 {OFF}"
`},
{name:'BOUNCE（はねる玉と音）',file:'BOUNCE',src:`10 REM BOUNCING BALL WITH SOUND
20 PRINT "{CLR}":X=5:Y=3:A=1:B=1:S=32768
30 POKE 59467,16:POKE 59466,15
40 FOR I=0 TO 39:POKE S+I,102:POKE S+960+I,102:NEXT
50 FOR I=0 TO 24:POKE S+I*40,102:POKE S+I*40+39,102:NEXT
60 FOR T=1 TO 400
70 POKE S+Y*40+X,32:X=X+A:Y=Y+B:N=0
80 IF X=1 OR X=38 THEN A=-A:N=150
90 IF Y=1 OR Y=23 THEN B=-B:N=200
100 POKE S+Y*40+X,81:POKE 59464,N
110 NEXT
120 POKE 59467,0:POKE 59464,0:PRINT "{CLR}BYE!"
`},
{name:'CLOCK（時計）',file:'CLOCK',src:`10 REM DIGITAL CLOCK - PRESS STOP TO END
20 INPUT "TIME (HHMMSS)";A$
30 IF LEN(A$)<>6 THEN 20
40 TI$=A$:PRINT "{CLR}"
50 T$=TI$:IF T$=L$ THEN 50
60 L$=T$
70 PRINT "{HOME}{DOWN}{DOWN}{RIGHT}{RIGHT}{RVS} ";LEFT$(T$,2);":";MID$(T$,3,2);":";RIGHT$(T$,2);" "
80 GOTO 50
`},
{name:'MAZE（迷路もよう）',file:'MAZE',src:`10 REM ENDLESS MAZE - PRESS STOP TO END
20 PRINT CHR$(205.5+RND(1));:GOTO 20
`},
{name:'FILES（ファイルの読み書き）',file:'FILES',src:`10 REM WRITE AND READ A TEXT FILE
20 OPEN 1,8,2,"D1:NOTES,S,W"
30 FOR I=1 TO 5:PRINT#1,"LINE";I:NEXT
40 CLOSE 1
50 OPEN 1,8,2,"D1:NOTES,S,R"
60 INPUT#1,A$:PRINT A$
70 IF ST=0 THEN 60
80 CLOSE 1
`}];
const SAMPLES_PET=[
{name:'ハローワールド',file:'HELLO',src:`; ハローワールド：KERNAL の CHROUT ($FFD2) で文字を出す
; モニターなら 033AR、BASIC なら SYS 826 で実行
CHROUT  = $FFD2
        .ORG $033A
START   LDX #0
LOOP    LDA MSG,X
        BEQ DONE        ;0 なら終わり
        JSR CHROUT
        INX
        BNE LOOP
DONE    RTS
MSG     .BYTE 13,'HELLO, WORLD!  THIS IS A PET.',13,0
        .END START
`},
{name:'画面いっぱいに文字の表',file:'CHARS',src:`; 画面のメモリ ($8000) に 256 文字を直接書く
SCREEN  = $8000
PTR     = $FD
        .ORG $033A
START   LDA #$93        ;画面を消す
        JSR $FFD2
        LDA #<SCREEN+84
        STA PTR
        LDA #>SCREEN+84
        STA PTR+1
        LDX #0          ;文字コード
ROW     LDY #0
COL     TXA
        STA (PTR),Y
        INX
        BEQ DONE
        INY
        CPY #32
        BNE COL
        CLC
        LDA PTR
        ADC #40
        STA PTR
        BCC ROW
        INC PTR+1
        BNE ROW
DONE    LDX #12         ;カーソルを下へ
DOWN    LDA #17
        JSR $FFD2
        DEX
        BNE DOWN
        RTS
        .END START
`},
{name:'割り込みで時計を表示',file:'IRQCLK',src:`; 60 分の 1 秒ごとの割り込みに割り込んで、右上に数字を出し続ける
; BASIC に戻っても動き続ける。もう一度実行すると止まる
CINV    = $90           ;割り込みの行き先
TIME    = $8D           ;時計 (3 バイト)
SCREEN  = $8000
        .ORG $033A
START   SEI
        LDA CINV+1
        CMP #>TICK
        BNE ON
        LDA OLD         ;元に戻す
        STA CINV
        LDA OLD+1
        STA CINV+1
        CLI
        RTS
ON      LDA CINV
        STA OLD
        LDA CINV+1
        STA OLD+1
        LDA #<TICK
        STA CINV
        LDA #>TICK
        STA CINV+1
        CLI
        RTS
TICK    LDA TIME+1
        LDX #36
        JSR HEX
        LDA TIME+2
        LDX #38
        JSR HEX
        JMP (OLD)
HEX     PHA
        LSR A
        LSR A
        LSR A
        LSR A
        JSR DIGIT
        PLA
        AND #$0F
DIGIT   CMP #10
        BCC NUM
        SBC #9          ;A-F は画面コード 1-6
        BNE PUT
NUM     ORA #$30
PUT     ORA #$80        ;反転文字
        STA SCREEN,X
        INX
        RTS
OLD     .WORD 0
        .END START
`}];
