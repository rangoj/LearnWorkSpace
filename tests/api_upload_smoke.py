"""Local-only regression for multipart bodies above the framework's former 1MB limit.
Run with the local dev server: python3 tests/api_upload_smoke.py
"""
import hashlib
import http.cookiejar
import json
import urllib.error
import urllib.request
import uuid

BASE = 'http://127.0.0.1:5173'
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def request(path, payload=None, method=None):
    body = json.dumps(payload).encode() if payload is not None else None
    with client.open(urllib.request.Request(BASE + path, data=body, method=method,
        headers={'Content-Type': 'application/json'}), timeout=60) as response:
        return json.load(response)

client.open(BASE + '/signin-with-chatgpt?return_to=/', timeout=30).read()
workspace = request('/api/workspace')
course_id = 'upload-regression-' + uuid.uuid4().hex
workspace['state']['courses'].append({'id': course_id, 'title': '上传边界临时测试', 'description': '仅本地测试'})
request('/api/workspace', {'state': workspace['state'], 'version': workspace['version']}, 'PUT')
try:
    content = (b'learning boundary ' * 62000)  # Above 1MiB, below extracted-text cap.
    assert len(content) > 1024 * 1024
    boundary = 'upload-test-' + uuid.uuid4().hex
    body = ('--' + boundary + '\r\nContent-Disposition: form-data; name="courseId"\r\n\r\n' + course_id +
        '\r\n--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="boundary.txt"\r\n'
        'Content-Type: text/plain\r\n\r\n').encode() + content + ('\r\n--' + boundary + '--\r\n').encode()
    with client.open(urllib.request.Request(BASE + '/api/documents', data=body,
        headers={'Content-Type': 'multipart/form-data; boundary=' + boundary}), timeout=60) as response:
        uploaded = json.load(response)
    assert uploaded['pages'] == 1
    original = client.open(BASE + '/api/documents/' + uploaded['id'] + '?download=1', timeout=60).read()
    assert hashlib.sha256(original).digest() == hashlib.sha256(content).digest()
    print('PASS: multipart >1MiB accepted and original preserved exactly')
finally:
    latest = request('/api/workspace')
    request('/api/courses/' + course_id, {'version': latest['version']}, 'DELETE')
