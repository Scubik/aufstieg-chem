"""Create small indexed range files for admin-side lookup. No visitor data."""
import csv, gzip, hashlib, ipaddress, json, shutil, sys, tempfile
from pathlib import Path
import subprocess
from datetime import date, timedelta

def download(path):
    month = date.today().replace(day=1)
    for _ in range(3):
        release = month.strftime('%Y-%m')
        try:
            from urllib.request import urlopen
            with urlopen(f'https://download.db-ip.com/free/dbip-city-lite-{release}.csv.gz',timeout=60) as response, path.open('wb') as out:
                shutil.copyfileobj(response, out)
            return release
        except OSError:
            month = (month - timedelta(days=1)).replace(day=1)
    root = 'https://github.com/sapics/ip-location-db/releases/download/latest/'
    with path.open('wb') as out:
        for family in ('4','6'):
            for suffix in ('.csv.gz','.gz'):
                archive = path.with_suffix('.part')
                result = subprocess.run(['curl','-fsSL','--retry','2','--max-time','120',
                                         root+'dbip-city-ipv'+family+suffix,'-o',str(archive)])
                if result.returncode == 0:
                    with archive.open('rb') as source:
                        shutil.copyfileobj(source, out)
                    break
            else:
                raise RuntimeError('DB-IP City Lite mirror unavailable')
    return 'sapics/ip-location-db'

def build(path, release):
    root = Path('dist/geo')
    version = hashlib.sha256(path.read_bytes()).hexdigest()[:16]
    folder = root / version
    folder.mkdir(parents=True, exist_ok=True)
    index = {'4': [], '6': []}
    batch = []
    def flush():
        if not batch: return
        family = '4' if len(batch[0][0]) == 8 else '6'
        num = len(index[family])
        index[family].append(batch[0][0])
        with gzip.open(folder / f'{family}-{num}.gz','wt', encoding='utf8', compresslevel=4) as out:
            json.dump(batch, out, ensure_ascii=False, separators=(',',':'))
        batch.clear()
    def key(ip):
        if ':' in ip: return ipaddress.IPv6Address(ip).packed.hex()
        return bytes(map(int,ip.split('.'))).hex()
    last = ''
    with gzip.open(path,'rt',encoding='utf8') as stream:
        for start,end,continent,country,region,city,*rest in csv.reader(stream):
            if release=='sapics/ip-location-db': country=continent
            if not city.strip() or country=='ZZ': continue
            lo,hi = key(start), key(end)
            if len(last)!=len(lo) or len(batch)>=4096: flush()
            if len(lo)==len(last) and lo<=last: raise ValueError('unsorted database')
            last = hi
            batch.append([lo,hi,country,city.strip()])
    flush()
    if not all(index.values()): raise ValueError('missing IP family')
    (root/'index.json').write_text(json.dumps(dict(version=version,starts=index,release=release,
        attribution='IP Geolocation by DB-IP https://db-ip.com — City Lite, ranges and cities extracted, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/')),encoding='utf8')
    print('DB-IP',release,version,len(index['4']),len(index['6']))

if __name__ == '__main__':
    if len(sys.argv)>1: build(Path(sys.argv[1]),'local')
    else:
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)/'city.csv.gz'
            build(path, download(path))
