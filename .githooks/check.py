"""Check Git blobs without printing matched data. Python 3.9+, no dependencies."""
import ipaddress
import os
import re
import subprocess
import sys


def git(*args, data=None):
    return subprocess.check_output(['git', *args], input=data)


def records(*args):
    return [os.fsdecode(x) for x in git(*args, '-z').split(b'\0') if x]


rules = {
    '私钥': r'-----BEGIN (?:[A-Z0-9-]+ )*PRIVATE KEY-----',
    '授权头': r'(?i)\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}',
    'URL 凭据': r'(?i)\b[a-z][a-z0-9+.-]*://[^\s/@:]+:[^\s/@]+@',
    '凭据赋值': r'''(?ix)(?<![\w])(?:[a-z0-9]+[_-])*(?:passw(?:or)?d|pwd|pgpassword|password|secret|appsecret|clientsecret|token|accessToken|refreshToken|apikey|privatekey|authorization|securitycode|amap_key|security_code|api_key|密码|密钥)\b["']?\s*(?:=(?!=)|:)\s*["']?(?!\+\+|\$|<|process\.|os\.Getenv|import\.meta|(?:null|undefined|false|true)\b)[^\s"'`;,{}()]+''',
    '常见密钥或令牌': r'\b(?:AKIA[A-Z0-9]{16}|ASIA[A-Z0-9]{16}|LTAI[\w]{16,}|gh[pousr]_[\w]{20,}|github_pat_[\w]{20,}|sk-[\w-]{20,}|xox[baprs]-[\w-]{10,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)\b',
    '微信应用标识': r'\bwx[a-fA-F0-9]{16}\b',
    '本机用户路径': r'(?<![\w.])/(?:Users|home)/[\w.-]+/',
    '车辆识别码': r'\b(?!TEST)(?=[A-Z0-9]*[A-Z])[A-HJ-NPR-Z0-9]{9}[A-HJ-NPR-Z0-9]{2}[A-HJ-NPR-Z0-9]{2}\d{4}\b',
}
patterns = [(name, re.compile(expr)) for name, expr in rules.items()]
ip_candidates = re.compile(r'(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])|(?<![\w:])[\da-fA-F]*:[\da-fA-F:]*:[\da-fA-F:]*(?![\w:])')


def inspect(text):
    for label, rule in patterns:
        if rule.search(text):
            yield label
    for match in ip_candidates.finditer(text):
        value = match[0]
        if value == '::' and text[match.start()-1:match.start()] in ("'", ')'):
            continue
        try:
            ipaddress.ip_address(value)
        except ValueError:
            continue
        yield 'IP 地址'
        break


seen = set()
issues = set()


def check(path, data):
    if re.search(r'(?i)(?:^|/)(?:\.env(?:\..*)?|id_rsa|id_ed25519|project\.private\.config\.json|credentials(?:\..*)?|secrets?|certs?|\.ssh|\.aws)(?:/|$)|\.(?:pem|key|pfx|p12|p8|ppk|jks|keystore|dump|pcap\w*|har|sqlite\w*|db|bak|env)$', path):
        issues.add((path, '私密文件路径'))
    if b'\0' in data:
        if not path.lower().endswith(('.png','.jpg','.jpeg','.webp','.glb','.ico','.woff','.woff2')):
            issues.add((path, '未识别二进制文件'))
        # Only inspect printable metadata of recognized assets.
        data = b'\n'.join(re.findall(rb'[ -~]{12,}', data))
    for label in inspect(path+'\n'+data.decode('utf-8', errors='replace')):
        issues.add((path, label))


def ignored(paths):
    if not paths:
        return
    result = subprocess.run(['git', 'check-ignore', '--no-index', '-z', '--stdin'],
                            input=b'\0'.join(os.fsencode(p) for p in paths)+b'\0',
                            stdout=subprocess.PIPE)
    if result.returncode not in (0, 1):
        sys.exit('无法核对 Git 忽略规则')
    for name in result.stdout.split(b'\0'):
        if name:
            issues.add((os.fsdecode(name), '忽略规则禁止提交'))


def scan(entries):
    entries = list(entries)
    ignored([x.split('\t',1)[1] for x in entries])
    for entry in entries:
        meta, path = entry.split('\t', 1)
        mode, _, oid = meta.split()
        if (path, oid) in seen:
            continue
        seen.add((path, oid))
        if mode == '160000':
            issues.add((path, '未检查的子模块'))
        else:
            check(path, git('cat-file','blob',oid))


def push():
    for line in sys.stdin:
        ref, new, remote_ref, old = line.split()
        if not new.strip('0'):
            continue
        if git('cat-file','-t',new).strip() == b'tag':
            check('标签信息',git('cat-file','tag',new))
        head = git('rev-parse',new+'^{commit}').strip().decode()
        args = [head]
        if old.strip('0'):
            args.append('^'+old)
        for commit in git('rev-list',*args).decode().splitlines():
            check('提交说明 '+commit[:10],git('log','-1','--format=%B',commit))
            scan(records('ls-tree','-r',commit))


if __name__ == '__main__':
    push()
    for path,label in sorted(issues):
        safe = '[敏感文件名]' if list(inspect(path)) else path
        print(f'Git 检查未通过 · {safe} · {label}',file=sys.stderr)
    sys.exit(bool(issues))
