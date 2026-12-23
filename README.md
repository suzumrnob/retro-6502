# retro-6502

ブラウザで動く 6502 エミュレータです。上のメニューで 4 つの機種を切り替えられます。

公開ページ: https://suzumrnob.github.io/retro-6502/
（機種を指定して開く: `?m=apple1` `?m=pet` `?m=apple2` `?m=atari`）

| 機種 | 画面 | 音 | ファームウェア |
|---|---|---|---|
| Apple I | 40x24 文字 | なし | オリジナルのモニター |
| PET 2001 | 40x25 文字と図形文字 | あり | オリジナルの KERNAL と画面エディタ |
| Apple II | 文字、低解像度 16 色、高解像度 6 色 | あり | オリジナルのモニターとグラフィック |
| Atari 800 | ANTIC / GTIA の各モード、スプライト | あり | [AltirraOS](LICENSES/AltirraOS.txt)（自由に配布できる OS）とオリジナルのカートリッジ |

どの機種にも、次のものが入っています。

- **BASIC**: Microsoft BASIC for 6502 v1.1 の移植版。SAVE / LOAD / CATALOG / BYE と、機種ごとのグラフィックや音の文を追加
- **モニター**: Woz Monitor と同じ書き方に、逆アセンブル、1 命令実行、ブレークポイントを追加
- **アセンブラ**: MOS 標準表記（.ORG / .BYTE / .WORD）
- **保存**: 各実機と同じ方式のカセット（WAV の書き出しと読み込み）、仮想 FDD（D1: D2:）、仮想 HDD（H1:）

各社の実機の ROM は含まれていません。お持ちの ROM は「ROM」タブで読み込めます。使い方はページの「使い方」タブにあります。同じ作りの 8080 版は [intellec-8080](https://github.com/suzumrnob/intellec-8080) です。

## ファイル

| ファイル | 内容 |
|---|---|
| `cpu.js` `asm.js` `devices.js` | 6502、アセンブラ、カセット・仮想ディスク・VIA（機種共通） |
| `machines.js` | 機種の登録簿。機種を足すときの決まりも書いてある |
| `machine-*.js` | 機種ごとのハードウェアとファームウェアのソース |
| `firmware.js` | モニター・DOS・逆アセンブラのソース（機種共通） |
| `basic-*.js` | 機種ごとの BASIC のソース（`tools/convert-basic.mjs` が作る。直接編集しない） |
| `tools/targets/*.mjs` `tools/lib.mjs` | BASIC の機種ごとの設定と追加部分 |
| `fonts.js` `os-atari.js` | 文字の形、AltirraOS |
| `basictool.js` `samples*.js` `app.js` `index.html` | BASIC の文字と保存形式の変換、サンプル、画面 |

## BASIC の作り直し

    git clone https://github.com/microsoft/BASIC-M6502
    node tools/convert-basic.mjs BASIC-M6502/m6502.asm

原本（PDP-10 の MACRO-10 用）を MOS 標準表記に変換し、入出力の部分を足します。変更した所には `[RETRO-6502]` と書いてあります。

## テスト

    node test/apple1.test.mjs
    node test/pet.test.mjs
    node test/apple2.test.mjs
    node test/atari.test.mjs
    git clone https://github.com/Klaus2m5/6502_65C02_functional_tests
    node test/cpu.test.mjs 6502_65C02_functional_tests

## ライセンス

retro-6502 のコードの多くは、AI（Claude Opus 5.6 など）が著者の指示を受けて書いたものです。

retro-6502 自身のコードは [MIT License](LICENSE) です（Copyright (c) 2026 suzumrnob）。使う、直す、配る、売るなど自由にできます。条件は、この表示を残すことだけです。

次の部品には、それぞれの条件があり、上の MIT License の対象ではありません。

`basic-*.js` の BASIC は Copyright (c) Microsoft Corporation、[MIT License](LICENSES/BASIC-M6502.txt) です。`os-atari.js` の AltirraOS は Copyright (C) 2008-2018 Avery Lee（[配布条件](LICENSES/AltirraOS.txt)）、`fonts.js` の ASCII 文字は Daniel Hepper 氏の font8x8（パブリックドメイン）です。Apple・Commodore・Atari・Microsoft の各社とは関係ありません。
