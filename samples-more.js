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
const BASIC_APPLE2=[
{name:'WEB（高解像度の糸かけ）',file:'WEB',src:`10 REM STRING ART IN HI-RES
20 HGR:HCOLOR=3
30 FOR I=0 TO 150 STEP 5
40 HPLOT 20,I TO 20+I*1.6,155
50 HPLOT 260-I*1.6,5 TO 260,I+5
60 NEXT
70 VTAB 22:PRINT "TYPE TEXT TO SEE THE TEXT SCREEN"
`},
{name:'HAT（立体グラフ）',file:'HAT',src:`10 REM 3-D SURFACE  (USE MAXIMUM SPEED)
20 HGR2:HCOLOR=3
30 DIM H%(279)
40 FOR I=0 TO 279:H%(I)=192:NEXT
50 FOR Z=-8 TO 8 STEP .8
60 S=0:FOR X=-9 TO 9 STEP .15
70 R=SQR(X*X+Z*Z)+.01
80 Y=60*SIN(R)/R
90 A=INT(140+X*13+Z*2):B=INT(100-Y-Z*5)
100 IF A<0 OR A>279 OR B<0 OR B>191 THEN 130
110 IF B>=H%(A) THEN S=0:GOTO 130
120 H%(A)=B:IF S THEN HPLOT TO A,B:GOTO 130
125 HPLOT A,B:S=1
130 NEXT X,Z
`},
{name:'KALEIDO（万華鏡・低解像度）',file:'KALEIDO',src:`10 REM LO-RES KALEIDOSCOPE - CTRL-C TO STOP
20 TEXT:HOME:GR
30 FOR W=3 TO 50
40 FOR I=1 TO 19:FOR J=0 TO 19
50 K=I+J
60 C=INT(J*3/(I+3)+I*W/12):COLOR=C-INT(C/16)*16
70 PLOT I,K:PLOT K,I:PLOT 39-I,39-K:PLOT 39-K,39-I
80 PLOT K,39-I:PLOT 39-I,K:PLOT I,39-K:PLOT 39-K,I
90 NEXT J,I,W
`},
{name:'SOUND（スピーカーの音）',file:'SOUND',src:`10 REM PLAY A SCALE WITH A SHORT MACHINE CODE ROUTINE
20 FOR I=770 TO 792:READ B:POKE I,B:NEXT
30 DATA 173,48,192,136,208,5,206,1,3,240,9,202,208,245,174,0,3,76,2,3,96,96,96
40 FOR I=1 TO 8:READ P
50 POKE 768,P:POKE 769,200:CALL 770
60 NEXT
70 DATA 228,203,181,171,152,135,121,114
`},
{name:'STARS（画面の文字を操る）',file:'STARS',src:`10 REM TEXT SCREEN TRICKS
20 TEXT:HOME
30 FOR I=1 TO 40
40 VTAB INT(RND(1)*20)+3:HTAB INT(RND(1)*38)+1
50 PRINT "*";:NEXT
60 VTAB 1:INVERSE:PRINT " INVERSE ";:NORMAL:PRINT " NORMAL ";:FLASH:PRINT " FLASH ";:NORMAL
70 VTAB 23:PRINT "PRESS ANY KEY";:GET A$:HOME
`}];
const SAMPLES_APPLE2=[
{name:'ハローワールド',file:'HELLO',src:`; ハローワールド：COUT ($FDED) で文字を出す
; モニターなら 300R、BASIC なら CALL 768 で実行
COUT    = $FDED         ;A の文字を表示 (最上位ビットは 1)
        .ORG $0300
START   LDX #0
LOOP    LDA MSG,X
        BEQ DONE        ;0 なら終わり
        ORA #$80
        JSR COUT
        INX
        BNE LOOP
DONE    RTS
MSG     .BYTE 13,'HELLO, WORLD!  THIS IS AN APPLE II.',13,0
        .END START
`},
{name:'高解像度の画面を塗る',file:'FILL',src:`; 高解像度の画面を 1 色ずつ塗りつぶす。キーを押すと終わり
KBD     = $C000
STROBE  = $C010
PTR     = $06
        .ORG $0300
START   BIT $C050       ;グラフィック
        BIT $C052       ;全画面
        BIT $C054       ;1 ページ目
        BIT $C057       ;高解像度
        LDX #0
NEXT    LDA #$00
        STA PTR
        LDA #$20
        STA PTR+1
PAGE    LDY #0
FILL    TYA             ;奇数バイトは模様が入れ替わる
        LSR A
        LDA COLORS,X
        BCC EVEN
        EOR #$7F
EVEN    STA (PTR),Y
        INY
        BNE FILL
        INC PTR+1
        LDA PTR+1
        CMP #$40
        BNE PAGE
        LDA #$FF        ;少し待つ
        JSR $FCA8
        LDA KBD
        BMI DONE
        INX
        CPX #6
        BNE NEXT
        LDX #0
        BEQ NEXT
DONE    BIT STROBE
        BIT $C051       ;文字画面に戻す
        RTS
COLORS  .BYTE $2A,$55,$AA,$D5,$FF,$80
        .END START
`},
{name:'ジョイスティックでお絵かき',file:'PADDLE',src:`; 低解像度の画面にジョイスティックで描く。Esc で終わり
; 上のメニューで「矢印：ジョイスティック」にして、矢印キーで動かす
PREAD   = $FB1E         ;X=番号 → Y=0-255
PLOT    = $F800
SETCOL  = $F864
SETGR   = $FB40
WAIT    = $FCA8
X0      = $06
Y0      = $07
COL     = $08
        .ORG $0300
START   BIT $C056
        JSR SETGR
        LDA #20
        STA X0
        STA Y0
LOOP    LDX #0          ;横
        JSR PREAD
        LDX X0
        CPY #50
        BCS NOTL
        DEX
        BPL SETX
        INX
NOTL    CPY #200
        BCC SETX
        CPX #39
        BEQ SETX
        INX
SETX    STX X0
        LDX #1          ;縦
        JSR PREAD
        LDX Y0
        CPY #50
        BCS NOTU
        DEX
        BPL SETY
        INX
NOTU    CPY #200
        BCC SETY
        CPX #39
        BEQ SETY
        INX
SETY    STX Y0
        INC COL         ;色を変えながら点を打つ
        LDA COL
        LSR A
        ORA #1
        JSR SETCOL
        LDY X0
        LDA Y0
        JSR PLOT
        LDA #$70
        JSR WAIT
        LDA $C000
        CMP #$9B
        BNE LOOP
        BIT $C010
        BIT $C051
        RTS
        .END START
`}];
const BASIC_ATARI=[
{name:'FAN（色つきの線）',file:'FAN',src:`10 REM COLOR LINES IN GRAPHICS 7
20 GRAPHICS 7+16
30 SETCOLOR 0,4,8:SETCOLOR 1,12,10:SETCOLOR 2,8,6
40 FOR I=0 TO 159 STEP 3
50 COLOR INT(I/3)-3*INT(I/9)+1
60 PLOT 80,0:DRAWTO I,95
70 NEXT
80 FOR H=0 TO 15:SETCOLOR 0,H,8:SETCOLOR 1,15-H,10
90 FOR W=1 TO 200:NEXT:NEXT
100 GRAPHICS 0
`},
{name:'SHADES（256 色を見る）',file:'SHADES',src:`10 REM GTIA MODES - PRESS ANY KEY
20 FOR M=9 TO 11 STEP 2
30 GRAPHICS M:IF M=9 THEN SETCOLOR 4,9,0
40 IF M=11 THEN SETCOLOR 4,0,6
50 FOR I=0 TO 79:COLOR INT(I/5)
60 PLOT I,0:DRAWTO I,191:NEXT
70 GET A$:NEXT
80 GRAPHICS 0
`},
{name:'PIANO（音階）',file:'PIANO',src:`10 REM PLAY A TUNE WITH TWO VOICES
20 FOR I=1 TO 15:READ P,L
30 SOUND 0,P,10,8:SOUND 1,P*2+1,10,4
40 FOR W=1 TO L*60:NEXT
50 SOUND 0,0,0,0:SOUND 1,0,0,0:FOR W=1 TO 10:NEXT
60 NEXT
70 DATA 121,2,121,2,81,2,81,2,72,2,72,2,81,4
80 DATA 91,2,91,2,96,2,96,2,108,2,108,2,121,4,121,1
`},
{name:'ROCKET（動く絵とジョイスティック）',file:'ROCKET',src:`10 REM PLAYER GRAPHICS. SET ARROWS TO JOYSTICK
20 REM Z = SOUND, CTRL-C = STOP
30 GRAPHICS 0:POKE 752,1:PRINT "MOVE THE ROCKET WITH THE JOYSTICK"
40 P=96:POKE 54279,P:B=P*256
50 POKE 559,46:POKE 53277,3:POKE 704,56:POKE 53256,1
60 FOR I=B+512 TO B+639:POKE I,0:NEXT
70 X=120:Y=60:DIM S(9):FOR I=0 TO 9:READ S(I):NEXT
80 DATA 0,16,56,56,124,124,254,214,16,0
90 FOR I=0 TO 9:POKE B+512+Y+I,S(I):NEXT
100 S=PEEK(632):POKE 53248,X
110 IF S=7 OR S=5 OR S=6 THEN X=X+3
120 IF S=11 OR S=9 OR S=10 THEN X=X-3
130 IF S=14 OR S=6 OR S=10 THEN Y=Y-1:GOTO 90
140 IF S=13 OR S=5 OR S=9 THEN Y=Y+1:GOTO 90
150 IF PEEK(644)=0 THEN SOUND 0,X,8,8:GOTO 100
160 SOUND 0,0,0,0:GOTO 100
`},
{name:'BANNER（大きな文字）',file:'BANNER',src:`10 REM BIG LETTERS BY POKING THE SCREEN
20 GRAPHICS 2
30 S=PEEK(88)+256*PEEK(89)
40 A$="RETRO-6502":B$="ON ATARI 800"
50 FOR I=1 TO LEN(A$):POKE S+44+I,ASC(MID$(A$,I,1))-32:NEXT
60 FOR I=1 TO LEN(B$):POKE S+103+I,ASC(MID$(B$,I,1))-32+64:NEXT
70 FOR H=0 TO 15:SETCOLOR 0,H,10:SETCOLOR 1,H+4-16*INT((H+4)/16),8
80 FOR W=1 TO 100:NEXT:NEXT
`}];
const SAMPLES_ATARI=[
{name:'ハローワールド',file:'HELLO',src:`; ハローワールド：OS の CIO で文字を出す
; モニターなら 600R、BASIC なら CALL 1536 で実行
ICCOM   = $0342
ICBAL   = $0344
ICBLL   = $0348
CIOV    = $E456
        .ORG $0600
START   LDX #0          ;0 番 = 画面エディタ
        LDA #11         ;文字の並びを出す
        STA ICCOM,X
        LDA #<MSG
        STA ICBAL,X
        LDA #>MSG
        STA ICBAL+1,X
        LDA #<END-MSG
        STA ICBLL,X
        LDA #0
        STA ICBLL+1,X
        JMP CIOV
MSG     .BYTE $9B,'HELLO, WORLD!  THIS IS AN ATARI.',$9B
END
        .END START
`},
{name:'虹（走査線ごとに色を変える）',file:'RAINBOW',src:`; 画面の 1 本ごとに背景の色を変えて虹を流す。START (F2) で終わり
WSYNC   = $D40A         ;書くと次の走査線まで待つ
VCOUNT  = $D40B         ;いまの走査線 / 2
COLBK   = $D01A
COLPF2  = $D018
CONSOL  = $D01F
RTCLOK  = $14
        .ORG $0600
START   LDA VCOUNT
        CLC
        ADC RTCLOK      ;時間でずらす
        STA WSYNC
        STA COLPF2
        ASL A
        STA COLBK
        LDA CONSOL
        CMP #6          ;START キー
        BNE START
        RTS
        .END START
`},
{name:'4 つの声で和音',file:'CHORD',src:`; POKEY の 4 つの声で和音を鳴らし、だんだん小さくする
AUDF1   = $D200
AUDC1   = $D201
AUDCTL  = $D208
SKCTL   = $D20F
RTCLOK  = $14
        .ORG $0600
START   LDA #0
        STA AUDCTL
        LDA #3
        STA SKCTL
        LDX #6
SET     TXA
        LSR A
        TAY
        LDA NOTES,Y
        STA AUDF1,X
        DEX
        DEX
        BPL SET
        LDY #15         ;大きさ
FADE    TYA
        ORA #$A0        ;澄んだ音
        LDX #6
VOL     STA AUDC1,X
        DEX
        DEX
        BPL VOL
        LDA RTCLOK      ;12/60 秒待つ
        CLC
        ADC #12
WAIT    CMP RTCLOK
        BNE WAIT
        DEY
        BPL FADE
        LDA #0
        STA AUDC1
        STA AUDC1+2
        STA AUDC1+4
        STA AUDC1+6
        RTS
NOTES   .BYTE 121,96,81,60
        .END START
`}];
