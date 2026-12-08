"""Commit changed ciphertext to the data branch. The runner has no decryption key."""
import base64
import json
import os
import re
import subprocess
from urllib.error import HTTPError
from urllib.request import Request, urlopen

SOURCE = 'https://bloom-family-sync-vudh1.resilientfudge65.chatgpt.site/snapshot'
TARGET = 'https://api.github.com/repos/vudh1/constraction-timer/contents/bloom-family.enc.json'


def read(request):
    try:
        with urlopen(request, timeout=20) as response:
            return json.load(response)
    except HTTPError as error:
        if error.code != 404:
            raise
        return None


download = subprocess.run(
    ['curl', '--silent', '--show-error', '--max-time', '25', '--write-out', '\n%{http_code}', SOURCE],
    capture_output=True, text=True, check=True,
)
body, status = download.stdout.rsplit('\n', 1)
if status not in ('200', '404'):
    raise RuntimeError('Snapshot download failed with HTTP ' + status)
snapshot = json.loads(body) if status == '200' else None
if snapshot is None:
    raise SystemExit('No snapshot yet.')
if (snapshot.get('version') != 1 or not re.fullmatch(r'[\w-]{16}', snapshot['iv'], re.ASCII)
        or not re.fullmatch(r'[\w-]{22,750000}', snapshot['ciphertext'], re.ASCII)):
    raise ValueError('Unexpected snapshot format')
encoded = base64.b64encode(json.dumps(snapshot, separators=(',', ':')).encode()).decode()
headers = {'Authorization': 'Bearer ' + os.environ['GH_TOKEN'], 'Accept': 'application/vnd.github+json'}
current = read(Request(TARGET + '?ref=data', headers=headers))
if current and ''.join(current['content'].split()) == encoded:
    raise SystemExit('Already current.')
payload = {'message': 'Back up encrypted family history', 'branch': 'data', 'content': encoded}
if current:
    payload['sha'] = current['sha']
with urlopen(Request(TARGET, data=json.dumps(payload).encode(), headers=headers, method='PUT'), timeout=20):
    print('Encrypted snapshot committed.')
