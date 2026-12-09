"""Public, research-only evidence capture. Never overwrites a capture directory."""
import argparse
import hashlib
import html
import http.cookiejar
import json
import re
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

SOURCES = {
    'utm-computing': 'https://comp.utm.my/wp-content/uploads/2026/10/FC-UTM-UG-Handbook-2026-2027-v3.pdf',
    'uthm-ict': 'https://ceds.uthm.edu.my/images/akademik/proforma/20232024/DAT.pdf',
    'uitm-business': 'https://johor.uitm.edu.my/images/segamat/FAKULTI/FPDP/pdp/pelanpengajian/BA111.pdf',
    'uitm-accounting': 'https://accountancy.uitm.edu.my/index.php/en/programme/diploma/33-ac110-diploma-in-accountancy',
    'uitm-mat112': 'https://aims.uitm.edu.my/index.cfm?action=downloadModule&moduleId=183755',
    'utm-civil': 'https://civil.utm.my/undergraduate/wp-content/uploads/sites/2484/2024/02/Course-Synopsis_Core-Elective-PRISM-1.pdf',
    'form3-math': 'https://www.smksyp1.edu.my/v4/index.php/muat-turun-dokumen/file/34-002-dskp-kssm-matematik-tingkatan-3',
    'form3-science': 'https://www.smksyp1.edu.my/v4/index.php/muat-turun-dokumen/file/35-003-dskp-kssm-sains-tingkatan-3',
    'form3-cs': 'https://www.smksyp1.edu.my/v4/index.php/muat-turun-dokumen/file/42-010-dskp-kssm-asas-sains-komputer-tingkatan-3',
}

def capture(out):
    out.mkdir(parents=True, exist_ok=False)
    records = []
    for key, url in SOURCES.items():
        rec = {'id': key, 'requestedUrl': url, 'retrievedAt': datetime.now(timezone.utc).isoformat()}
        try:
            opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
            req = urllib.request.Request(url, headers={'User-Agent': 'EduPath-Research/1.0'})
            with opener.open(req, timeout=45) as response:
                body, final, status = response.read(), response.url, response.status
            if key.startswith('form3-'):
                # Ordinary public download form, no authentication or access-control bypass.
                page = body.decode('utf-8', errors='replace')
                form = re.search(r'<form[^>]+id="phocadownloadform"[^>]*>(.*?)</form>', page, re.S)
                if not form:
                    raise ValueError('Public download form not found')
                values = dict(re.findall(r'name="([^"]+)"\s+value="([^"]*)"', form.group(1)))
                values = {k: html.unescape(v) for k, v in values.items()}
                values['submit'] = 'Download'
                req = urllib.request.Request(url, data=urllib.parse.urlencode(values).encode(), headers={'User-Agent': 'EduPath-Research/1.0'})
                with opener.open(req, timeout=45) as response:
                    body, final, status = response.read(), response.url, response.status
            pdf = body.startswith(b'%PDF')
            suffix = '.pdf' if pdf else '.html'
            filename = key + suffix
            (out / filename).write_bytes(body)
            rec.update(status='FETCHED', httpStatus=status, finalUrl=final, file=filename,
                       sha256=hashlib.sha256(body).hexdigest(), bytes=len(body), format='PDF' if pdf else 'HTML')
            if key.startswith('form3-') and not pdf:
                rec.update(status='FAILED', error='Download returned non-PDF content; no curriculum evidence accepted')
        except Exception as exc:
            rec.update(status='FAILED', error=f'{type(exc).__name__}: {exc}')
        records.append(rec)
        print(key, rec['status'], rec.get('bytes', rec.get('error')), flush=True)
        (out / 'capture.json').write_text(json.dumps(records, indent=2), encoding='utf-8')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    capture(parser.parse_args().out)
