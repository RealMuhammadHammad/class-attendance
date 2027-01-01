#!/usr/bin/env python3
"""Assemble web-src/ parts into the single packaged asset.

Why assembly instead of separate local css/js files: the page CSP
allows inline script/style only (default-src 'none'), and native
code sets setAllowFileAccess(false) with request interception for
the bundled asset. Separate files would need CSP/native changes.
Joining the parts in manifest order reproduces the exact shipped
page, so behaviour, cascade order and script order cannot drift.

Usage:
  assemble-web.py             write app/src/main/assets/index.html
  assemble-web.py --check     fail if asset != joined parts
  assemble-web.py --output P  write joined page to P (build.sh)
"""
import hashlib, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'web-src')
ASSET = os.path.join(ROOT, 'app/src/main/assets/index.html')

def joined():
    names = [l.strip() for l in open(os.path.join(SRC, 'manifest.txt'))
             if l.strip() and not l.startswith('#')]
    out = b''
    for name in names:
        with open(os.path.join(SRC, name), 'rb') as f:
            out += f.read()
    return names, out

def main(argv):
    names, data = joined()
    digest = hashlib.sha256(data).hexdigest()
    if '--check' in argv:
        current = open(ASSET, 'rb').read()
        if current != data:
            print('FAIL: asset differs from web-src parts; '
                  'run tools/assemble-web.py', file=sys.stderr)
            return 1
        print(f'web-src OK: {len(names)} parts, {len(data)} bytes, '
              f'sha256 {digest}')
        return 0
    out = ASSET
    if '--output' in argv:
        out = argv[argv.index('--output') + 1]
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, 'wb') as f:
        f.write(data)
    print(f'assembled {len(names)} parts -> {out} '
          f'({len(data)} bytes, sha256 {digest})')
    return 0

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
