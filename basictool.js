// BASIC プログラムの「文字」と「保存形式（中間コード）」の変換。予約語表は ROM から読む
const BasicTool={
words(mem,sym){const w=[];let a=sym.get('RESLST'),s='';for(;;){const c=mem[a++];if(!c&&!s)return w;s+=String.fromCharCode(c&127);if(c&128){w.push(s);s=''}}},
// 戻り値 {data, errors}。行番号のない行・重なる行番号・長すぎる行は errors に入れる
tokenize(text,words,base,ctrl={}){const lines=new Map(),errors=[];const PRINT=128+words.indexOf('PRINT'),DATA=128+words.indexOf('DATA'),REM=128+words.indexOf('REM');
text.split(/\r\n?|\n/).forEach((raw,i)=>{const l=raw.toUpperCase();if(!l.trim())return;const m=/^\s*(\d+)\s*(.*)$/.exec(l);if(!m||+m[1]>63999){errors.push({line:i+1,msg:'行番号がありません（1～63999）'});return}
if(/[^\x20-\x7e]/.test(m[2])){errors.push({line:i+1,msg:'使えない文字があります（半角の英数字と記号だけ）'});return}
if(raw.trim().replace(/\{[^}]*\}/g,'x').length>118)errors.push({line:i+1,msg:'1 行は 118 文字までです'});
const s=m[2],o=[];let p=0,data=false,skip='';
while(p<s.length){const ch=s[p];if(skip&&ch==='{'){const x=/^\{(?:\$([0-9A-F]{2})|([A-Z0-9 -]+))\}/.exec(s.slice(p));const v=x&&(x[1]?parseInt(x[1],16):ctrl[x[2]]);if(v){o.push(v);p+=x[0].length;continue}}
if(skip){o.push(ch.charCodeAt(0));if(ch===skip)skip='';p++;continue}
if(ch==='"'){skip='"';o.push(34);p++;continue}
if(data&&ch!==':'){o.push(ch.charCodeAt(0));p++;continue}
if(ch==='?'){o.push(PRINT);p++;continue}
if(ch===' '||(ch>='0'&&ch<='<'&&ch!=='<')){if(ch===':')data=false;o.push(ch.charCodeAt(0));p++;continue}
const k=words.findIndex(w=>s.startsWith(w,p));if(k<0){o.push(ch.charCodeAt(0));p++;continue}
o.push(128+k);p+=words[k].length;if(128+k===DATA)data=true;if(128+k===REM){while(p<s.length)o.push(s.charCodeAt(p++))}}
if(lines.has(+m[1]))errors.push({line:i+1,msg:'行番号 '+m[1]+' が二重です'});if(o.length)lines.set(+m[1],o);else lines.delete(+m[1])});
const out=[];for(const[n,o]of[...lines].sort((a,b)=>a[0]-b[0])){const nx=base+out.length+o.length+5;out.push(nx&255,nx>>8,n&255,n>>8,...o,0)}out.push(0,0);
return{data:Uint8Array.from(out),errors}},
detokenize(d,words,ctrl={}){let p=0,r='';const nm=new Map(Object.entries(ctrl).map(([k,v])=>[v,k]));while(p+4<d.length&&(d[p]|d[p+1])){r+=(d[p+2]|d[p+3]<<8)+' ';p+=4;let q=false;while(p<d.length&&d[p]){const c=d[p];if(c===34)q=!q;r+=q&&(c<32||c>126)?'{'+(nm.get(c)||'$'+c.toString(16).toUpperCase().padStart(2,'0'))+'}':c&128?(words[c&127]||'?'):String.fromCharCode(c);p++}p++;r+='\n'}return r}};
