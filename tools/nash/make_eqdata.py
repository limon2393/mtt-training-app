# Builds eqdata.h (169x169 equity table) for nash.c from js/data-eq169.js
import re, json, base64, struct, sys
s = open(sys.argv[1] if len(sys.argv) > 1 else '../../js/data-eq169.js').read()
cls = json.loads(re.search(r'const EQ169_CLS = (\[.*?\]);', s, re.S).group(1))
raw = base64.b64decode(re.search(r"atob\('([^']+)'\)", s).group(1))
vals = struct.unpack('<%dH' % (len(raw) // 2), raw)
with open('eqdata.h', 'w') as f:
    f.write('static const char* CLS[169]={' + ','.join('"%s"' % c for c in cls) + '};\n')
    f.write('static const unsigned short EQ[28561]={' + ','.join(map(str, vals)) + '};\n')
