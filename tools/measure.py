"""Run against isolated local L0, L1 and L2 stacks. Writes one demo key per stack.
python3 tools/measure.py > docs/measurements.json
"""
import http.client
import json
import platform
import time
from datetime import datetime, timezone

def measure(layer):
    client = http.client.HTTPConnection('127.0.0.1', 8000 + layer, timeout=10)
    def request(method, path, body=None):
        client.request(method, path, body, {'Content-Type': 'application/json'})
        response = client.getresponse()
        payload = json.loads(response.read())
        if response.status != 200 or not payload.get('success'):
            raise RuntimeError((layer, response.status, payload))
        return payload

    request('POST', '/write', json.dumps(dict(key='layerlab-bench', value='x'*128)))
    runs = []
    for i in range(320):
        start = time.perf_counter_ns()
        data = request('GET', '/read/layerlab-bench')
        elapsed = (time.perf_counter_ns()-start)/1e6
        if data['value'] != 'x'*128 or (layer == 2 and i and not data['from_cache']):
            raise RuntimeError('Unexpected response')
        if i >= 20:
            runs.append(round(elapsed, 4))
    client.close()
    return runs

if __name__ == '__main__':
    print(json.dumps(dict(recorded=datetime.now(timezone.utc).isoformat(),
                          machine=platform.machine(), samples=[measure(i) for i in range(3)])))
