# retro-6502

ブラウザで動く 6502 エミュレータです。最初の機種は Apple I です。

公開ページ: https://suzumrnob.github.io/retro-6502/

- **CPU**: NMOS 6502 の全命令（未定義命令を含む）
- **モニター**: Woz Monitor と同じ書き方のオリジナル。逆アセンブル、1 命令実行、ブレークポイントを追加（原本は同梱していません）
- **BASIC**: Microsoft BASIC for 6502 v1.1 の移植版。SAVE / LOAD / CATALOG / BYE を追加
- **アセンブラ**: MOS 標準表記（.ORG / .BYTE / .WORD）
- **保存**: ACI 互換カセット（WAV の書き出しと読み込み）、仮想 FDD（D1: D2:）、仮想 HDD（H1:）

使い方はページの「使い方」タブにあります。同じ作りの 8080 版は [intellec-8080](https://github.com/suzumrnob/intellec-8080) です。

## ファイル

| ファイル | 内容 |
|---|---|
| `cpu.js` `asm.js` `devices.js` | 6502、アセンブラ、カセットと仮想ディスク（機種共通） |
| `machine-apple1.js` | Apple I。機種はここと同じ形で `MACHINES` に登録する |
| `monitor.js` | モニター・DOS・カセット ROM のソース |
| `basic.js` | BASIC のソース（`tools/convert-basic.mjs` が作る。直接編集しない） |
| `basictool.js` `samples.js` `app.js` `index.html` | BASIC の文字と保存形式の変換、サンプル、画面 |

## BASIC の作り直し

    git clone https://github.com/microsoft/BASIC-M6502
    node tools/convert-basic.mjs BASIC-M6502/m6502.asm basic.js

原本（PDP-10 の MACRO-10 用）を MOS 標準表記に変換し、入出力の部分を足します。変更した所には `[RETRO-6502]` と書いてあります。

## テスト

    node test/apple1.test.mjs
    git clone https://github.com/Klaus2m5/6502_65C02_functional_tests
    node test/cpu.test.mjs 6502_65C02_functional_tests

## ライセンス

`basic.js` の BASIC は Copyright (c) Microsoft Corporation、[MIT License](LICENSES/BASIC-M6502.txt) です。Apple 社・Microsoft 社とは関係ありません。
