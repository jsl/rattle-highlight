"""Run a local, bounded checker tool for a model that can call check_antt."""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
TOOL = json.loads((ROOT / 'antt-check.tool.json').read_text())

def check_antt(source):
    def failed(reason):
        return dict(status='failed', verdict=None, goals=[],
                    errors=[dict(code='host', message=reason, location=None)])
    if not isinstance(source, str) or len(source.encode('utf8', 'surrogatepass')) > 65536:
        return failed('Expected at most 65536 bytes of UTF-8 text.')
    try:
        p = subprocess.run(['node', str(ROOT/'checker/cli.mjs')],
            input=json.dumps({'source':source}), encoding='utf-8', capture_output=True, timeout=15)
        result = json.loads(p.stdout)
        status = result['status']
        if p.returncode != {'accepted':0,'rejected':1,'open':1,'failed':2}[status]:
            return failed('Checker status does not match exit code.')
        if not isinstance(result['goals'],list) or not isinstance(result['errors'],list):
            return failed('Incomplete checker response.')
        if status == 'accepted' and (result['errors'] or result['goals'] or result.get('verdict') != 'accepted'):
            return failed('Inconsistent checker verdict.')
        return result
    except subprocess.TimeoutExpired:
        return failed('Timed out.')
    except (KeyError, TypeError, ValueError, OSError):
        return failed('Checker unavailable or invalid response.')

if __name__ == '__main__':
    result = check_antt(sys.stdin.read(65537))
    print(json.dumps(result, ensure_ascii=False))
    sys.exit({'accepted':0,'open':1,'rejected':1,'failed':2}[result['status']])
