// Display only. Never derive grades, entry rules or pathway membership from prose.
const operator = /^(?:DAN|ATAU|DAN\s*\/\s*ATAU|SERTA|AND|OR|AND\s*\/\s*OR)$/i;
const marker = /^(?:[•▪●–-]\s*|\(?(?:\d+|[a-z]|[ivx]+)[.)]\s+)/i;
const heading = /^(?:\[|LEPASAN\b|LALUAN ALTERNATIF\b|Syarat (?:Am|Khas)\b|Nota\b|Catatan\b|Pengecualian\b|Terbuka kepada\b|APEL\b)/i;
const malay = /\b(?:syarat|kepujian|sekurang-kurangnya|mata pelajaran|kelayakan|lepasan|pemohon|mendapat|lulus|memiliki|keputusan|calon)\b/i;

export function isMalayRequirement(text){
  return malay.test(text);
}

// Only relocate an exact programme heading beside its code. Never remove a
// line just because it contains a duration, a code or the word "Diploma".
function headerLength(lines,i,programme){
  const code=programme?.officialCode;
  if(!code||lines[i].toUpperCase()!==programme.name?.trim().toUpperCase())return 0;
  const codes=lines[i+1]?.split(/\s*\/\s*/);
  if(codes?.[0]!==code||!codes.every(s=>/^[A-Z0-9-]+$/.test(s)))return 0;
  return /^\(\d[\d ½¼¾.]* tahun\s*\/\s*\d+ semester\)$/i.test(lines[i+2])?3:2;
}

function continuation(previous,line){
  if(!previous||!line||/[.:;!?]$/.test(previous)||operator.test(previous)||
    /^(?:Syarat (?:Am|Khas) Universiti|LEPASAN\b.*|LALUAN ALTERNATIF\b.*|\[.*\])$/i.test(previous))return false;
  if(operator.test(line)||marker.test(line)||heading.test(line))return false;
  return /^[a-z]/.test(line)||/[,/]$/.test(previous)||
    /\b(?:dalam|termasuk|pelajaran|mata|bagi|dan|atau|gred|dengan|peringkat|Negeri|Bahasa|Sarjana|oleh|and)$/i.test(previous)||
    (/Information and Communication$/.test(previous)&&/^Technology\b/.test(line))||
    (/^\d{4}\)/.test(line)&&previous.includes('('));
}

export function requirementBlocks(text,programme){
  // Unknown layouts / possible tables: leave the original available verbatim.
  if(/\t|[^\s•] {3,}\S|\|/.test(text))return [];
  const rows=text.split(/\r\n?|\n/).map(s=>s.trim());
  const blocks=[];
  let paragraph='';
  function flush(){
    if(!paragraph)return;
    const kind=operator.test(paragraph)?'operator':marker.test(paragraph)?'item':
      heading.test(paragraph)?'heading':'paragraph';
    blocks.push({kind,text:paragraph});
    paragraph='';
  }
  for(let i=0;i<rows.length;i++){
    const line=rows[i];
    const length=headerLength(rows,i,programme);
    if(length){
      flush();
      blocks.push({kind:'metadata',text:rows.slice(i,i+length).join('\n')});
      i+=length-1;
      continue;
    }
    if(!continuation(paragraph,line))flush();
    if(!line)continue;
    // Keep the hyphen in repeated Malay words such as "syarat-\nsyarat".
    const repeat=paragraph.match(/\b([a-z]+)-$/i)?.[1];
    const joint=repeat&&line.split(/\s/)[0]===repeat;
    paragraph+=(paragraph&&!joint?' ':'')+line;
  }
  flush();
  return blocks;
}
