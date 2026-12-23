"""Publish successful H5 builds only, without running a public dev server."""
import ctypes, os, re, subprocess, tempfile, time
from pathlib import Path

web = Path.cwd() / 'web'
state = Path.cwd() / 'state'
live = state / 'preview'
status = state / 'preview-status.txt'

def report(msg):
    line = time.strftime('%F %T ') + msg
    print(line, flush=True)
    status.write_text(line + '\n')

def snapshot():
    files = list((web/'src').rglob('*'))
    files.extend(web/n for n in ('index.html','package.json','package-lock.json','vite.config.ts','tsconfig.json'))
    return sorted((str(p), s.st_mtime_ns, s.st_size, s.st_ino) for p in files
                  if not p.name.startswith('.') and not p.name.endswith(('~','.swp','.tmp'))
                  and p.is_file() and (s:=p.stat()))

def publish(version):
    with tempfile.TemporaryDirectory(dir=state, prefix='.build-') as tmp:
        out = Path(tmp)/'h5'
        report('正在编译 H5')
        subprocess.run(['npm','run','build:h5'],cwd=web,check=True,
                       env=dict(os.environ,UNI_OUTPUT_DIR=str(out)))
        html = (out/'index.html').read_text()
        refs = re.findall(r'(?:href|src)="(/assets/[^"]+)"',html)
        if not any(x.endswith('.js') for x in refs) or not all((out/x[1:]).is_file() for x in refs):
            raise ValueError('入口资源不完整')
        if snapshot() != version:
            report('编译期间源码变化，等待重新编译')
            return False
        # Linux RENAME_EXCHANGE swaps both directories in one operation.
        if live.exists():
            libc = ctypes.CDLL(None,use_errno=True)
            if libc.renameat2(-100,os.fsencode(out),-100,os.fsencode(live),2):
                raise OSError(ctypes.get_errno(), '预览目录切换失败')
        else:
            out.rename(live)
        report('已发布 H5，刷新 3000 页面即可')
        return True

last = pending = None
while True:
    try:
        now = snapshot()
        if now != pending:
            pending = now
        elif now != last:
            last = now
            try:
                if not publish(now):
                    last = None
            except Exception as exc:
                report(f'编译或发布失败，保留原预览。{exc}，详见 journalctl --user -u apptsl-preview')
    except OSError as exc:
        print(exc,flush=True)
    time.sleep(1)
