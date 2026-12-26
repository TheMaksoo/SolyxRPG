"""Synthetic local tests only. No Docker daemon, secrets or player database."""
import fcntl
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import stage


class Adapter(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        cwd = Path.cwd()
        self.addCleanup(os.chdir, cwd)
        os.chdir(tmp.name)
        git = lambda *args: stage.command("git", *args)
        git("init", "-q")
        for path in ("composer.lock", "package-lock.json", "artisan", "vite.config.js",
                     "public/index.php", "public/build/old", "vendor/old", ".env"):
            file = Path(path)
            file.parent.mkdir(exist_ok=True)
            file.write_text("fixture")
        git("add", ".")
        git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "test")
        self.sha = git("rev-parse", "HEAD").decode()
        self.image = "sha256:" + "1"*64
        self.config = {key: key.lower() + "@" + self.image for key in ("PHP", "NODE", "COMPOSER")}
        self.config.update({key: "synthetic" for key in stage.PUBLIC})
        self.config.update(approved_sha=self.sha, player_source="fixture")
        self.file = Path("players.enc")
        self.file.write_bytes(b"synthetic")
        shared = dict(source="fixture", image=self.image, sha=self.sha,
                      sha256=stage.hashlib.sha256(b"synthetic").hexdigest())
        self.backup = dict(shared, operator="one", frozen_at=1, completed_at=2,
                           existing_players=True, writers_stopped=True, off_host_verified=True)
        self.restore = dict(shared, operator="two", checked_at=3, scratch_only=True,
                            jobs_disabled=True, egress_disabled=True, counts_match=True,
                            schema_reviewed=True, upgrade_rehearsed=True,
                            post_write_recovery_reviewed=True)

    def test_plan_and_archive(self):
        def run(*args):
            return subprocess.run([sys.executable, "-I", stage.__file__, *args], capture_output=True)
        self.assertIn(self.sha.encode(), run("plan", self.sha).stdout)
        for ref in ("main", "HEAD", self.sha[:12], self.sha+";id", "0"*40, self.sha+"\n"):
            self.assertNotEqual(run("plan", ref).returncode, 0)
        self.assertNotEqual(run("exec", self.sha).returncode, 0)
        Path("artisan").write_text("dirty")
        with tempfile.TemporaryFile() as stream:
            stage.archive(self.sha, stream)
            with tarfile.open(fileobj=stream) as tar:
                self.assertEqual(tar.extractfile("artisan").read(), b"fixture")
                self.assertIn("Dockerfile", tar.getnames())
                self.assertFalse(set(tar.getnames()) & {".env", "vendor/old", "public/build/old"})

    def test_lock_and_approval(self):
        with patch.object(stage, "CONFIG", Path.cwd()), patch.object(stage, "STATE", Path.cwd()), \
                patch.object(sys, "argv", ["stage", "build", self.sha]), patch.object(stage, "build") as build:
            with Path("stage.lock").open("a") as lock:
                fcntl.flock(lock, fcntl.LOCK_EX)
                with self.assertRaises(BlockingIOError):
                    stage.main()
            Path("release.json").write_text(json.dumps(dict(self.config, approved_sha="0"*40)))
            with self.assertRaises(ValueError):
                stage.main()
            build.assert_not_called()

    def test_pins(self):
        self.assertTrue(stage.inputs(self.config))
        with self.assertRaises(ValueError):
            stage.inputs(dict(self.config, PHP="php:latest"))

    def test_runtime(self):
        path = Path("runtime.env")
        config = dict(self.config, DB_HOST="fixture", DB_DATABASE="fixture")
        env = """APP_ENV=production
APP_DEBUG=false
APP_URL=https://solyx.gg
SESSION_SECURE_COOKIE=true
SESSION_HTTP_ONLY=true
SESSION_DRIVER=database
SESSION_SAME_SITE=lax
SESSION_PATH=/
SANCTUM_STATEFUL_DOMAINS=solyx.gg
QUEUE_CONNECTION=database
DB_CONNECTION=mysql
DB_HOST=fixture
DB_DATABASE=fixture
BROADCAST_CONNECTION=pusher
SOLYX_RPG_HEALTH_ENABLED=false
BETTERSTACK_HEARTBEAT_URL=https://example.invalid/fixture
"""
        for key in (*stage.PUBLIC, "APP_KEY", "DB_USERNAME", "DB_PASSWORD", "GOOGLE_CLIENT_ID",
                    "GOOGLE_CLIENT_SECRET", "DISCORD_CLIENT_ID", "DISCORD_CLIENT_SECRET",
                    "PUSHER_APP_ID", "PUSHER_APP_SECRET", "TURNSTILE_SECRET_KEY"):
            env += key + "=synthetic\n"
        path.write_text(env)
        self.assertEqual(len(stage.runtime(path, config)), 64)
        for bad in (env.replace("https:", "http:"), env + "SESSION_DOMAIN=.solyx.gg",
                    env.replace("ENABLED=false", "ENABLED=true"), env + "DB_URL=override",
                    env + "APP_DEBUG=false", env.replace("DB_HOST=fixture", "DB_HOST=local")):
            path.write_text(bad)
            with self.assertRaises(ValueError):
                stage.runtime(path, config)

    def test_recovery(self):
        def verify(now=4, **changes):
            stage.receipt(self.sha, self.image, self.config, self.backup,
                          dict(self.restore, **changes), self.file, now)
        verify()
        for change in (dict(now=4000), dict(operator="one"), dict(source="windows"),
                       dict(sha="0"*40), dict(image="wrong"), dict(jobs_disabled="true"),
                       dict(egress_disabled=False), dict(post_write_recovery_reviewed=False)):
            with self.assertRaises(ValueError):
                verify(**change)
        self.file.write_bytes(b"changed")
        with self.assertRaises(ValueError):
            verify()


if __name__ == "__main__":
    unittest.main()
