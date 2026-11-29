const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");

function defaultExec(cmd, args, cwd) {
  return spawnSync(cmd, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/**
 * Resolves FLY_API_TOKEN from DichVu/.env first, falling back to ~/.fly/config.yml.
 */
function resolveFlyToken(dichVuDir) {
  const envPath = path.join(dichVuDir, ".env");
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, "utf8");
    const match = envContent.match(/^\s*FLY_API_TOKEN\s*=\s*["']?(.*?)["']?\s*$/m);
    if (match && match[1].trim()) {
      return { token: match[1].trim(), source: ".env" };
    }
  }

  const flyConfigPath = path.join(os.homedir(), ".fly", "config.yml");
  if (fs.existsSync(flyConfigPath)) {
    const yaml = fs.readFileSync(flyConfigPath, "utf8");
    const match = yaml.match(/access_token:\s*(.+)/);
    if (match && match[1].trim()) {
      return { token: match[1].trim(), source: "~/.fly/config.yml" };
    }
  }

  return { token: "", source: "none" };
}

/**
 * Verifies local repository hygiene and TypeScript health before allowing a Fly deploy:
 * 1. Current branch must be `main`
 * 2. Working tree under DichVu/ must have zero uncommitted or untracked files (except .env)
 * 3. Local HEAD must exactly match `origin/main` (0 ahead, 0 behind)
 * 4. `npx tsc --noEmit` must exit 0
 */
function checkDeploySafety(options = {}) {
  const dichVuDir = options.dichVuDir || path.resolve(__dirname, "../..");
  const exec = options.exec || defaultExec;
  const errors = [];

  const topRes = exec("git", ["rev-parse", "--show-toplevel"], dichVuDir);
  if (topRes.status !== 0 || !topRes.stdout.trim()) {
    return {
      ok: false,
      errors: [`Không tìm thấy git repo root từ ${dichVuDir}: ${topRes.stderr || ""}`],
      repoRoot: null,
      branch: null,
    };
  }
  const repoRoot = topRes.stdout.trim();

  const branchRes = exec("git", ["rev-parse", "--abbrev-ref", "HEAD"], repoRoot);
  const branch = (branchRes.stdout || "").trim();
  if (branchRes.status !== 0 || branch !== "main") {
    errors.push(
      `Chỉ được deploy từ nhánh 'main' (nhánh hiện tại: '${branch || "unknown"}').`
    );
  }

  const statusRes = exec("git", ["status", "--porcelain", "--", "DichVu"], repoRoot);
  if (statusRes.status !== 0) {
    errors.push(`Không thể kiểm tra git status: ${statusRes.stderr || ""}`);
  } else {
    const dirtyLines = (statusRes.stdout || "")
      .split(/\r?\n/)
      .map((line) => line.trimEnd())
      .filter((line) => line.length > 0 && !line.endsWith("DichVu/.env"));

    if (dirtyLines.length > 0) {
      const preview = dirtyLines.slice(0, 8).join("\n  ");
      const more = dirtyLines.length > 8 ? `\n  ... và ${dirtyLines.length - 8} file nữa` : "";
      errors.push(
        `Có ${dirtyLines.length} thay đổi chưa commit trong DichVu/ (chặn deploy để tránh đóng gói nhầm code cũ giữa Lap & PC):\n  ${preview}${more}`
      );
    }
  }

  const fetchRes = exec("git", ["fetch", "origin", "main", "--quiet"], repoRoot);
  if (fetchRes.status !== 0) {
    errors.push(
      `Không thể đồng bộ origin/main (git fetch origin main thất bại): ${(fetchRes.stderr || "").trim()}`
    );
  } else {
    const revRes = exec(
      "git",
      ["rev-list", "--left-right", "--count", "HEAD...origin/main"],
      repoRoot
    );
    if (revRes.status !== 0) {
      errors.push(`Không thể so sánh HEAD với origin/main: ${(revRes.stderr || "").trim()}`);
    } else {
      const parts = (revRes.stdout || "").trim().split(/\s+/);
      const ahead = Number(parts[0] || 0);
      const behind = Number(parts[1] || 0);
      if (ahead !== 0 || behind !== 0) {
        errors.push(
          `Local HEAD không khớp origin/main (chưa push: ${ahead} commit, chưa pull: ${behind} commit). Hãy git pull / git push đồng bộ 2 máy trước!`
        );
      }
    }
  }

  const localTscJs = path.join(dichVuDir, "node_modules", "typescript", "bin", "tsc");
  const tscRes =
    !options.exec && fs.existsSync(localTscJs)
      ? exec(process.execPath, [localTscJs, "--noEmit"], dichVuDir)
      : exec("npx", ["tsc", "--noEmit"], dichVuDir);
  if (tscRes.status !== 0) {
    const details = ((tscRes.stdout || "") + "\n" + (tscRes.stderr || "")).trim();
    errors.push(
      `Kiểm tra TypeScript (npx tsc --noEmit) thất bại — chặn deploy:\n${details.slice(0, 600)}`
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    repoRoot,
    branch,
  };
}

function runGuardedFlyDeploy({
  remoteOnly = true,
  appName = "daitruongstore",
  dichVuDir = path.resolve(__dirname, "../.."),
  argv = process.argv.slice(2),
} = {}) {
  const checkOnly = argv.includes("--check-only");
  const result = checkDeploySafety({ dichVuDir });

  if (!result.ok) {
    console.error("\n[DEPLOY BLOCKED] Chốt an toàn đã chặn deploy từ máy local:\n");
    for (const err of result.errors) {
      console.error(`- ${err}\n`);
    }
    console.error(
      "Cách chuẩn: commit & push lên nhánh main để GitHub Actions tự kiểm tra và deploy."
    );
    process.exit(1);
  }

  console.log("[DEPLOY GUARD OK] Git sạch, khớp origin/main và TypeScript pass.");
  if (checkOnly) {
    process.exit(0);
  }

  const { token, source } = resolveFlyToken(dichVuDir);
  if (!token) {
    console.error("No FLY_API_TOKEN found in .env or ~/.fly/config.yml");
    process.exit(1);
  }

  const deployArgs = ["deploy"];
  if (remoteOnly) deployArgs.push("--remote-only");
  if (appName) deployArgs.push("-a", appName);

  const flyBin = process.platform === "win32" ? "fly.exe" : "fly";
  console.log(`Starting ${flyBin} ${deployArgs.join(" ")} (token from ${source})...`);
  const child = spawn(flyBin, deployArgs, {
    cwd: dichVuDir,
    stdio: "inherit",
    env: { ...process.env, FLY_API_TOKEN: token, FLY_ACCESS_TOKEN: token },
  });

  child.on("exit", (code) => {
    console.log("fly deploy exited with code:", code);
    process.exit(code || 0);
  });
}

module.exports = {
  checkDeploySafety,
  resolveFlyToken,
  runGuardedFlyDeploy,
};
