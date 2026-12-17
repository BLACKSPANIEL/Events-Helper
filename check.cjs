const fs=require('fs');
let s=fs.readFileSync('src/app/apply/page.tsx','utf8');
let lines=s.split('\n');
let depth=0, inString=false, strChar=null, inComment=false;
for(let li=0;li<lines.length;li++){
  const line=lines[li];
  for(let i=0;i<line.length;i++){
    const c=line[i], n=line[i+1];
    if(inComment){ if(c==='*' && n==='/'){inComment=false;i++;} continue; }
    if(inString){ if(c===strChar){inString=false;} continue; }
    if(c==='/' && n==='/'){ break; }
    if(c==='/' && n==='*'){ inComment=true; i++; continue; }
    if(c==='`' || c==="'" || c==='"'){ inString=true; strChar=c; continue; }
    if(c==='{') depth++;
    if(c==='}'){ depth--; if(depth<0){ console.log('NEGATIVE at line', li+1, 'col', i+1, ':', line.trim().slice(0,80)); depth=0; } }
  }
}
console.log('final depth:', depth);
