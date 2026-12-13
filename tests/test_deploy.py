import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "deploy.sh"


class DeployTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name)
        self.git("init", "-b", "main")
        self.git("config", "user.email", "test@example.invalid")
        self.git("config", "user.name", "Test")
        (self.repo / "tracked").write_text("initial")
        (self.repo / "chicharra").mkdir()
        (self.repo / "chicharra" / "__init__.py").write_text("")
        self.git("add", "tracked", "chicharra")
        self.git("commit", "-m", "initial")
        subprocess.run(["git", "init", "--bare", str(self.repo / ".git" / "origin.git")],
                       check=True, capture_output=True)
        subprocess.run(["git", "--git-dir", str(self.repo / ".git" / "origin.git"),
                        "symbolic-ref", "HEAD", "refs/heads/main"], check=True)
        self.git("remote", "add", "origin", str(self.repo / ".git" / "origin.git"))
        self.git("push", "origin", "main")
        self.bin = self.repo / ".git" / "bin"
        self.bin.mkdir()
        remote = self.repo / ".git" / "remote"
        (remote / "app" / "chicharra").mkdir(parents=True)
        (remote / "app" / "chicharra" / "old").write_text("active")
        (remote / "sync-env.sh").write_text("#!/bin/sh\nexit 0\n")
        (remote / "sync-env.sh").chmod(0o755)
        for name, body in {
            "ssh": 'if [[ "$2" != *"release-lock"* ]]; then echo ssh >> "$CALLS"; fi\nif [[ "$2" == */sync-env.sh ]] && [ ! -d "$REMOTE/.deploy.lock" ]; then exit 1; fi\nif [ "$FAIL_SSH" = 1 ]; then exit 1; fi\ncmd=${2//\\/opt\\/libreta-y-chicharra/$REMOTE}\nbash -c "$cmd"\n',
            "curl": 'echo curl >> "$CALLS"\n[ -d "$REMOTE/.deploy.lock" ] || exit 1\nprintf "%s" "$HEALTH"\n',
        }.items():
            path = self.bin / name
            path.write_text("#!/bin/bash\n" + body)
            path.chmod(0o755)
        self.calls = self.repo / ".git" / "calls"

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=self.repo, check=True,
                              capture_output=True, text=True)

    def deploy(self, *args, health='{"ok": true}'):
        env = dict(os.environ, PATH=f"{self.bin}{os.pathsep}{os.environ['PATH']}",
                   CALLS=str(self.calls), HEALTH=health, FAIL_SSH="0",
                   REMOTE=str(self.repo / ".git" / "remote"))
        return subprocess.run(["bash", str(SCRIPT), *args], cwd=self.repo,
                              env=env, capture_output=True, text=True)

    def test_dry_run_imprime_los_pasos_sin_conectarse(self):
        result = self.deploy("--dry-run")
        self.assertEqual(result.returncode, 0, result.stderr)
        for step in ("git archive", "ssh", "sync-env.sh", "/health"):
            self.assertIn(step, result.stdout)
        self.assertFalse(self.calls.exists())

    def test_se_niega_con_arbol_sucio(self):
        (self.repo / "tracked").write_text("changed")
        result = self.deploy("--apply")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.calls.exists())

    def test_se_niega_si_main_no_es_origin(self):
        (self.repo / "tracked").write_text("new commit")
        self.git("add", "tracked")
        self.git("commit", "-m", "ahead")
        result = self.deploy("--apply")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.calls.exists())

    def test_falla_si_health_no_responde_ok(self):
        result = self.deploy("--apply", health='{"ok": false}')
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.calls.read_text().splitlines(), ["ssh", "ssh", "curl"])

    def test_aplica_con_health_ok_simulado(self):
        result = self.deploy("--apply")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.calls.read_text().splitlines(), ["ssh", "ssh", "curl"])

    def test_sin_argumentos_solo_simula(self):
        result = self.deploy()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(self.calls.exists())

    def test_falla_la_transferencia_sin_reiniciar(self):
        env = dict(os.environ, PATH=f"{self.bin}{os.pathsep}{os.environ['PATH']}",
                   CALLS=str(self.calls), HEALTH='{"ok": true}', FAIL_SSH="1",
                   REMOTE=str(self.repo / ".git" / "remote"))
        result = subprocess.run(["bash", str(SCRIPT), "--apply"], cwd=self.repo,
                                env=env, capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.calls.read_text().splitlines(), ["ssh"])

    def test_rechaza_main_remoto_actualizado(self):
        other = self.repo / ".git" / "other"
        subprocess.run(["git", "clone", str(self.repo / ".git" / "origin.git"), str(other)],
                       check=True, capture_output=True)
        subprocess.run(["git", "config", "user.email", "test@example.invalid"], cwd=other, check=True)
        subprocess.run(["git", "config", "user.name", "Test"], cwd=other, check=True)
        (other / "tracked").write_text("remote change")
        subprocess.run(["git", "commit", "-am", "remote"], cwd=other, check=True, capture_output=True)
        subprocess.run(["git", "push", "origin", "main"], cwd=other, check=True, capture_output=True)
        result = self.deploy("--apply")
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse(self.calls.exists())

    def test_falla_la_activacion_y_recupera_version_anterior(self):
        mv = self.bin / "mv"
        mv.write_text('#!/bin/bash\nif [[ "$1" == *"/.deploy."*/chicharra ]]; then exit 1; fi\nexec /bin/mv "$@"\n')
        mv.chmod(0o755)
        result = self.deploy("--apply")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.repo / ".git" / "remote" / "app" / "chicharra" / "old").read_text(), "active")
        self.assertEqual(self.calls.read_text().splitlines(), ["ssh"])

    def test_rechaza_despliegue_simultaneo(self):
        remote = self.repo / ".git" / "remote"
        (remote / ".deploy.lock").mkdir()
        result = self.deploy("--apply")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((remote / "app" / "chicharra" / "old").read_text(), "active")
        self.assertEqual(self.calls.read_text().splitlines(), ["ssh"])

    def test_el_candado_se_conserva_hasta_health_y_se_libera(self):
        result = self.deploy("--apply")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse((self.repo / ".git" / "remote" / ".deploy.lock").exists())
