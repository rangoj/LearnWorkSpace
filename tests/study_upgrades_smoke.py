"""Local-only integration: DOCX timetable import, exact originals and HTTP Range."""
import http.cookiejar,io,json,urllib.request,urllib.error,uuid,zipfile
BASE='http://127.0.0.1:5173'
client=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def req(path,payload=None,method=None):
 data=json.dumps(payload).encode() if payload is not None else None
 with client.open(urllib.request.Request(BASE+path,data=data,method=method,headers={'Content-Type':'application/json'}),timeout=60) as r:return json.load(r)
def upload(path,name,content,fields={}):
 boundary='test-'+uuid.uuid4().hex;body=b''
 for k,v in fields.items():body+=f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
 body+=f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode()+content+f'\r\n--{boundary}--\r\n'.encode()
 with client.open(urllib.request.Request(BASE+path,data=body,headers={'Content-Type':'multipart/form-data; boundary='+boundary}),timeout=60) as r:return json.load(r)
client.open(BASE+'/signin-with-chatgpt?return_to=/',timeout=60).read();w=req('/api/workspace');cid='upgrade-test-'+uuid.uuid4().hex;w['state']['courses'].append({'id':cid,'title':'测试课程','description':'临时测试'});req('/api/workspace',{'state':w['state'],'version':w['version']},'PUT')
try:
 content=io.BytesIO()
 with zipfile.ZipFile(content,'w',zipfile.ZIP_DEFLATED) as z:
  z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>课程表测试</w:t></w:r></w:p><w:p><w:r><w:t>测试课程 2026年12月8日 09:00-12:00</w:t></w:r></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>')
 raw=content.getvalue();doc=upload('/api/documents','课表测试.docx',raw,{'courseId':cid});meta=req('/api/documents/'+doc['id']);assert meta['hasOriginal'] and meta['mime'].endswith('document');assert '2026年12月8日' in meta['pages'][0]['text']
 full=client.open(BASE+'/api/documents/'+doc['id']+'?original=1');assert full.headers['Content-Disposition'].startswith('inline');assert full.read()==raw
 r=client.open(urllib.request.Request(BASE+'/api/documents/'+doc['id']+'?original=1',headers={'Range':'bytes=0-31'}));assert r.status==206 and r.read()==raw[:32];assert r.headers['Content-Range']==f'bytes 0-31/{len(raw)}'
 try:client.open(urllib.request.Request(BASE+'/api/documents/'+doc['id']+'?original=1',headers={'Range':'bytes=999999-'}));raise AssertionError('missing416')
 except urllib.error.HTTPError as e:assert e.code==416
 table=upload('/api/timetable','课表.docx',raw);assert len(table['rows'])==1 and table['rows'][0]['start']=='2026-12-08T09:00';before=req('/api/workspace');assert before['state']['sessions']==w['state']['sessions'], 'upload must not change actual timetable'
 export=req('/api/export');assert any(d['id']==doc['id'] for d in export['documents'])
 print('PASS: DOCX text, original byte identity, inline MIME, HTTP206/416, timetable extraction, confirmation boundary, export')
finally:
 latest=req('/api/workspace');req('/api/courses/'+cid,{'version':latest['version']},'DELETE')
