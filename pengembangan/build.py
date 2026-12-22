import json, os, shutil
D=os.path.dirname(os.path.abspath(__file__)); S=os.path.join(D,'src'); O=os.path.join(D,'out')
os.makedirs(O, exist_ok=True)
css=open(S+'/style.css').read(); ui=open(S+'/ui.html').read(); app=open(S+'/app.js').read()
PRE="(function(){var m='light';try{m=localStorage.getItem('kb-tema')||'light'}catch(e){}if(!/^(light|dark|auto)$/.test(m))m='light';document.documentElement.setAttribute('data-mode',m)})();"
for n,s in [('app',app),('css',css)]:
    assert '</script' not in s.lower() and '</style' not in s.lower(), n
doc=f'''<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Koleksi Buku</title>
<meta name="description" content="Katalog koleksi buku pribadi.">
<meta name="theme-color" content="#FFFDF8">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Koleksi Buku">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap">
<style>{css}</style>
<script>{PRE}</script>
</head>
<body data-view="beranda" data-role="tamu">
{ui}
<script src="config.js"></script>
<script>{app}</script>
</body>
</html>
'''
open(O+'/index.html','w').write(doc)
for f in ['sw.js','config.js','manifest.webmanifest']: shutil.copy(S+'/'+f, O+'/'+f)
print('index.html', len(doc))
