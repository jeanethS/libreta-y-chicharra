import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


class DeployPlaza(unittest.TestCase):
    def test_pipeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            for cmd, body in {
                'aws': """
echo "$1 $2" >> "$TMPDIR/calls"
case "$2" in
  get-function-configuration) echo "version sha";;
  create-deployment) echo '{"jobId":"12","zipUploadUrl":"https://example.invalid"}';;
  get-job) echo "$STATUS";;
esac""",
                'curl': 'echo upload >> "$TMPDIR/calls"',
            }.items():
                exe = base / cmd
                exe.write_text('#!/bin/sh\n' + body)
                exe.chmod(0o755)
            env = dict(os.environ, PATH=tmp + ':' + os.environ['PATH'], TMPDIR=tmp,
                       STATUS='SUCCEED', AWS_REGION='us-east-2', PLAZA_FUNCTION='test')
            site = base / 'web'
            site.mkdir()
            (site / 'index.html').write_text('Plaza')
            (site / 'vercel.json').touch()
            args = ['bash', 'scripts/deploy-plaza.sh', str(site)]
            subprocess.run(args, env=env, check=True)
            calls = (base / 'plaza/calls').read_text().splitlines()
            self.assertEqual(calls, ['lambda get-function-configuration', 'lambda update-function-code',
                                     'lambda wait', 'amplify create-deployment', 'upload',
                                     'amplify start-deployment', 'amplify get-job'])
            with ZipFile(base / 'plaza/web.zip') as archive:
                self.assertEqual(archive.namelist(), ['index.html'])
            with ZipFile(base / 'plaza/api.zip') as archive:
                self.assertEqual(archive.read('index.py'), Path('lambdas/plaza.py').read_bytes())
            (base / 'plaza').rename(base / 'success')
            env['STATUS'] = 'FAILED'
            self.assertNotEqual(subprocess.run(args, env=env).returncode, 0)
            self.assertIn('amplify get-job', (base / 'plaza/calls').read_text())
