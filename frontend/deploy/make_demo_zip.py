"""Zip the static demo (frontend/dist-demo) for Hostinger: index.html at the top level, plus .htaccess.

    cd frontend && npm run build:demo && python deploy/make_demo_zip.py growth-pilot-demo.zip
Upload the zip into public_html, extract it there, and delete the zip.
"""
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "dist-demo")
out = sys.argv[1] if len(sys.argv) > 1 else "growth-pilot-demo.zip"

if not os.path.isfile(os.path.join(SRC, "index.html")):
    sys.exit("dist-demo/index.html is missing: run npm run build:demo first")

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(SRC):
        for f in sorted(files):
            full = os.path.join(root, f)
            z.write(full, os.path.relpath(full, SRC).replace(os.sep, "/"))
    z.write(os.path.join(HERE, "hostinger.htaccess"), ".htaccess")
print(out, len(z.namelist()), "files", round(os.path.getsize(out) / 1e6, 1), "MB")
