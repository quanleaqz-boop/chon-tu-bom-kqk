import os,json,hashlib,sys
root=sys.argv[1]
files=[]
for d,_,fs in os.walk(root):
  if '/.git' in d: continue
  for f in fs:
    p=os.path.relpath(os.path.join(d,f),root)
    if p.startswith('.') or p in('sw.js','sw.tpl.js') or p.endswith(('.py','.md','.map','LICENSE')) or p.startswith('tools/'): continue
    files.append(p)
files.sort()
h=hashlib.sha1()
for p in files: h.update(p.encode()); h.update(open(os.path.join(root,p),'rb').read())
tpl=open(os.path.join(root,'tools','sw.tpl.js')).read()
open(os.path.join(root,'sw.js'),'w').write(tpl.replace('__VER__',h.hexdigest()[:10]).replace('__FILES__',json.dumps(['./']+files,indent=0)))
print(len(files),'files, version',h.hexdigest()[:10])
