import {unzipSync,strFromU8} from 'fflate';
import {XMLParser} from 'fast-xml-parser';
import {getDocumentProxy,extractText} from 'unpdf';
export const DOCX_MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export function documentMime(name:string){const ext=name.toLowerCase().split('.').pop();return ext==='pdf'?'application/pdf':ext==='docx'?DOCX_MIME:ext==='doc'?'application/msword':ext==='txt'||ext==='md'?'text/plain':'application/octet-stream';}
export function wordEntries(bytes:Uint8Array){let expanded=0;let files=0;const entries=unzipSync(bytes,{filter:entry=>{files++;expanded+=entry.originalSize;if(files>1500||expanded>40*1024*1024||entry.originalSize>12*1024*1024)throw Error('Word解压内容过大，请拆分文档');return entry.name==='word/document.xml'||entry.name==='[Content_Types].xml';}});if(!entries['word/document.xml']||!entries['[Content_Types].xml'])throw Error('不是有效的DOCX文档');return entries;}
export function extractWordText(bytes:Uint8Array){const entries=wordEntries(bytes);const xml=strFromU8(entries['word/document.xml']);if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('不支持含外部实体的Word文件');const parsed=new XMLParser({ignoreAttributes:true,removeNSPrefix:true,preserveOrder:true,trimValues:false,processEntities:true}).parse(xml);let out='';function walk(nodes:any){if(!Array.isArray(nodes))return;for(const node of nodes)for(const [key,value]of Object.entries(node)){if(key==='t'){for(const x of value as any[])if(x['#text']!==undefined)out+=String(x['#text']);}else if(key==='tab')out+='\t';else if(key==='br'||key==='cr')out+='\n';else{walk(value);if(key==='p')out+='\n';if(key==='tc')out+='\t';if(key==='tr')out+='\n';}}}walk(parsed);return out.replace(/\n+\t/g,'\t').replace(/\n{3,}/g,'\n\n').trim();}
export async function parseFile(name:string,bytes:ArrayBuffer):Promise<{mime:string;pages:{page:number;text:string}[];indexed:boolean;warning?:string}>{
 if(!bytes.byteLength||bytes.byteLength>25*1024*1024)throw Error('请选择非空文件，最大25MB');
 const mime=documentMime(name);let pages:{page:number;text:string}[]=[];let warning:string|undefined;
 if(mime==='application/pdf'){
  const pdf=await getDocumentProxy(new Uint8Array(bytes.slice(0)),{maxImageSize:1});
  try{if(pdf.numPages>300)throw Error('支持300页以内PDF，请拆分后上传');const result=await extractText(pdf);pages=(result.text as string[]).map((text,i)=>({page:i+1,text:text.normalize('NFKC')}));}finally{await(pdf as any).destroy?.();}
 }else if(mime===DOCX_MIME){pages=[{page:1,text:extractWordText(new Uint8Array(bytes))}];warning='Word文字用于检索，分页以原件预览为准。';}
 else if(mime==='application/msword'){
  const magic=new Uint8Array(bytes);if(![0xd0,0xcf,0x11,0xe0,0xa1,0xb1,0x1a,0xe1].every((n,i)=>magic[i]===n))throw Error('不是有效的旧版DOC文件，请另存为DOCX后上传');
  warning='旧版DOC已保存原件，可下载后使用Word打开。如需在线预览和文字检索，请另存为DOCX再上传。';
 }else if(mime==='text/plain')pages=[{page:1,text:new TextDecoder().decode(bytes)}];else throw Error('支持PDF、Word（DOCX/DOC）、TXT和Markdown文件');
 if(JSON.stringify(pages).length>1200000)throw Error('提取文字过多，请拆分文件');const indexed=pages.some(p=>p.text.trim().length>0);
 if(!indexed&&!warning)warning='原件已保存，但未提取到可检索文字；可能是扫描件，可按原版式查看。';
 return {mime,pages,indexed,warning};
}
export function parseByteRange(header:string|null,size:number):{offset:number;length:number}|'invalid'|null{
 if(!header)return null;const m=/^bytes=(\d*)-(\d*)$/.exec(header);if(!m||(!m[1]&&!m[2])||size<=0)return 'invalid';
 let start:number,end:number;if(!m[1]){const suffix=Number(m[2]);if(!suffix)return 'invalid';start=Math.max(0,size-suffix);end=size-1;}else{start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;}
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start)return 'invalid';return {offset:start,length:end-start+1};
}
