"""Installed web1 adapter. Run with python3 -I from a trusted local Git mirror."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
import tempfile
import time

HERE = Path(__file__).resolve().parent
CONFIG = Path("/etc/solyx-rpg")
STATE = Path("/var/lib/solyx-rpg")
SHA = r"[a-f0-9]{40}"
DIGEST = r"sha256:[a-f0-9]{64}"
PUBLIC = ("PUSHER_APP_KEY", "PUSHER_APP_CLUSTER", "TURNSTILE_SITE_KEY")
FILES = ("app", "artisan", "bootstrap", "composer.json", "composer.lock", "config",
         "database/migrations", "database/seeders", "database/factories",
         "docs/frontend-expedition", "package.json", "package-lock.json",
         "public", "resources", "routes", "vite.config.js")
EXCLUDES = (":(exclude)public/build", ":(exclude)public/storage",
         ":(exclude)public/hot", ":(exclude)bootstrap/cache")
ENV = {"PATH": "/usr/bin:/bin", "GIT_NO_REPLACE_OBJECTS": "1",
       "GIT_TERMINAL_PROMPT": "0", "GIT_CONFIG_NOSYSTEM": "1",
       "GIT_CONFIG_GLOBAL": "/dev/null"}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def command(*args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE):
    result = subprocess.run(args, check=True, env=ENV, stdin=stdin, stdout=stdout)
    return result.stdout.strip() if result.stdout else b""


def source(sha):
    require(re.fullmatch(SHA, sha), "expected full lowercase commit")
    require(command("git", "rev-parse", "--verify", sha + "^{commit}") == sha.encode(),
            "commit mismatch")
    entries = command("git", "ls-tree", "-rz", sha, "--", *FILES).split(b"\0")
    paths = set()
    for entry in filter(None, entries):
        meta, name = entry.split(b"\t", 1)
        require(meta.split()[0] in (b"100644", b"100755"), "link or submodule")
        require(not any(piece.startswith(b".env") or piece in (b"auth.json", b".npmrc")
                        for piece in name.split(b"/")), "unexpected config")
        paths.add(name)
    require({b"composer.lock", b"package-lock.json", b"public/index.php",
             b"artisan", b"vite.config.js"} <= paths, "incomplete source")
    return [p for p in FILES if any(n == p.encode() or n.startswith(p.encode() + b"/") for n in paths)]


def inputs(config):
    args = []
    for key, image in (("PHP", "php"), ("NODE", "node"), ("COMPOSER", "composer")):
        pin = config[key]
        require(re.fullmatch(image + "@" + DIGEST, pin), "invalid image pin")
        args += ["--build-arg", key + "=" + pin]
    for key in PUBLIC:
        require(re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", config[key]), "invalid public key")
        args += ["--build-arg", "VITE_" + key + "=" + config[key]]
    return args


def archive(sha, stream):
    command("git", "archive", "--format=tar", sha, "--", *source(sha), *EXCLUDES, stdout=stream)
    stream.seek(0)
    with tarfile.open(fileobj=stream, mode="a") as tar:
        tar.add(HERE / "Dockerfile", arcname="Dockerfile")
    stream.seek(0)


def build(sha, config):
    args = inputs(config)
    with tempfile.TemporaryFile() as stream:
        archive(sha, stream)
        image = command("docker", "build", "--quiet", "--pull", *args,
                        "--tag", "solyx-rpg:" + sha,
                        "--label", "org.opencontainers.image.revision=" + sha,
                        "-", stdin=stream).decode()
    require(re.fullmatch(DIGEST, image), "missing image ID")
    # Exercise HTTP liveness without credentials, jobs, a published port or egress.
    container = command("docker", "run", "--detach", "--network=none",
                        "--memory=512m", "--cpus=1", "--pids-limit=128",
                        "--security-opt=no-new-privileges",
                        "--pull=never", "--env", "APP_KEY=base64:" + "A"*43 + "=",
                        "--env", "LOG_CHANNEL=stderr", "--env", "SESSION_DRIVER=array",
                        "--env", "CACHE_STORE=array", image).decode()
    try:
        for _ in range(45):
            status = command("docker", "inspect", "-f", "{{.State.Health.Status}}", container)
            if status == b"healthy":
                return image
            require(status == b"starting", "isolated HTTP check failed")
            time.sleep(1)
        raise ValueError("isolated HTTP check timed out")
    finally:
        command("docker", "rm", "-f", container)


def runtime(path, config):
    """Check a Docker --env-file without sourcing or displaying its values."""
    values = {}
    raw = path.read_bytes()
    require(b"\r" not in raw and b"\0" not in raw, "expected LF only")
    for line in raw.decode().split("\n"):
        if not line or line.startswith("#"):
            continue
        key, sep, value = line.partition("=")
        require(sep and re.fullmatch("[A-Z][A-Z0-9_]*", key) and key not in values
                and value == value.strip() and not value.startswith(("'", '"'))
                and "${" not in value, "invalid raw runtime file")
        values[key] = value
    expected = dict(APP_ENV="production", APP_DEBUG="false", APP_URL="https://solyx.gg",
                    SESSION_SECURE_COOKIE="true", SESSION_HTTP_ONLY="true",
                    SESSION_DRIVER="database", SESSION_SAME_SITE="lax", SESSION_PATH="/",
                    SANCTUM_STATEFUL_DOMAINS="solyx.gg", QUEUE_CONNECTION="database",
                    DB_CONNECTION="mysql", DB_HOST=config["DB_HOST"], DB_DATABASE=config["DB_DATABASE"],
                    BROADCAST_CONNECTION="pusher", SOLYX_RPG_HEALTH_ENABLED="false")
    for key in PUBLIC:
        expected[key] = config[key]
    require(all(values.get(k) == v and v for k, v in expected.items()), "runtime mismatch")
    require(all(k not in values for k in ("SESSION_DOMAIN", "DB_URL", "DB_SOCKET",
                "SOLYX_RPG_HEALTH_PRIVATE_IPS", "SOLYX_RPG_HEALTH_TOKEN_SHA256")),
            "unexpected override")
    require(all(values.get(k) for k in ("APP_KEY", "DB_USERNAME", "DB_PASSWORD",
                "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "DISCORD_CLIENT_ID",
                "DISCORD_CLIENT_SECRET", "PUSHER_APP_ID", "PUSHER_APP_SECRET",
                "TURNSTILE_SECRET_KEY")), "missing credentials")
    require(values.get("BETTERSTACK_HEARTBEAT_URL", "").startswith("https://"), "heartbeat")
    return hashlib.sha256(raw).hexdigest()


def receipt(sha, image, config, backup, restore, artifact, now):
    require(re.fullmatch(DIGEST, image), "invalid image ID")
    require(0 < backup["frozen_at"] <= backup["completed_at"] <= restore["checked_at"]
            <= now <= backup["frozen_at"] + 3600, "expired or unordered evidence")
    require(backup["operator"] and restore["operator"]
            and backup["operator"] != restore["operator"], "independent verifier required")
    require(re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", config["player_source"]), "source ID")
    require(artifact.is_file() and not artifact.is_symlink() and artifact.stat().st_size,
            "missing encrypted backup")
    with artifact.open("rb") as stream:
        checksum = hashlib.file_digest(stream, "sha256").hexdigest()
    for record in (backup, restore):
        require(record["source"] == config["player_source"] and record["sha"] == sha
                and record["image"] == image and record["sha256"] == checksum,
                "backup binding mismatch")
    for key in ("writers_stopped", "existing_players", "off_host_verified"):
        require(backup[key] is True, "missing backup evidence")
    for key in ("scratch_only", "egress_disabled", "jobs_disabled", "counts_match",
                "schema_reviewed", "upgrade_rehearsed", "post_write_recovery_reviewed"):
        require(restore[key] is True, "missing restore evidence")


def main():
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument("stage", choices=("plan", "build", "verify"))
    parser.add_argument("sha")
    args = parser.parse_args()
    sha = args.sha
    source(sha)
    if args.stage == "plan":
        print("Source only:", sha, "-> build -> isolated /up -> verify frozen recovery evidence")
        return
    with (STATE / "stage.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        config = json.loads((CONFIG / "release.json").read_text())
        require(config["approved_sha"] == sha, "unapproved revision")
        pins = inputs(config)
        record = STATE / (sha + ".json")
        if args.stage == "build":
            require(not record.exists(), "image already recorded")
            image = build(sha, config)
            with record.open("x") as output:
                json.dump({"image": image, "pins": pins}, output)
        else:
            saved = json.loads(record.read_text())
            require(saved["pins"] == pins, "build inputs changed")
            image = saved["image"]
            restore = json.loads((CONFIG / "restore.json").read_text())
            require(runtime(CONFIG / "runtime.env", config) == restore["runtime_sha256"],
                    "runtime changed since review")
            receipt(sha, image, config,
                    json.loads((CONFIG / "backup.json").read_text()),
                    restore,
                    CONFIG / "players.enc", int(time.time()))
            revision = command("docker", "image", "inspect", "--format",
                               '{{index .Config.Labels "org.opencontainers.image.revision"}}', image)
            require(revision == sha.encode(), "image revision mismatch")
        print(image)


if __name__ == "__main__":
    os.umask(0o077)
    try:
        main()
    except (OSError, KeyError, TypeError, ValueError, subprocess.SubprocessError, tarfile.TarError):
        sys.exit("RPG stage blocked. Check source, lock, approval, image and recovery evidence.")
