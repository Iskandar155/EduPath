"""Test-only access to the first published EduPath source snapshot."""
import hashlib
import io
from pathlib import Path
import subprocess

REPO = Path(__file__).resolve().parents[1]
PUBLICATION = '8e81614716d601edad177692f5360762809cc384'


def publication_hashes(paths):
    """Read exact blobs in one Git process, without checking out old code."""
    queries = ''.join(f'{PUBLICATION}:{path}\n' for path in paths).encode()
    try:
        result = subprocess.run(
            ['git', '--no-replace-objects', 'cat-file', '--batch'], cwd=REPO,
            input=queries, capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError) as exc:
        raise RuntimeError(f'Git and publication commit {PUBLICATION} required') from exc
    stream = io.BytesIO(result.stdout)
    digests = {}
    for relative in paths:
        header = stream.readline().split()
        if len(header) != 3 or header[1] != b'blob':
            raise AssertionError(f'Missing Git blob {PUBLICATION}:{relative}; check clone depth')
        size = int(header[2])
        data = stream.read(size)
        if len(data) != size or stream.read(1) != b'\n':
            raise AssertionError(f'Incomplete Git blob: {relative}')
        digests[relative] = hashlib.sha256(data).hexdigest()
    return digests
