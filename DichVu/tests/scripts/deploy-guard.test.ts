import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const dichVuDir = path.resolve(process.cwd());
const repoRoot = path.resolve(dichVuDir, "..");

describe("Fly Deploy Safety Guard & GitHub Actions Workflow", () => {
  it("evaluates clean synced main branch with zero TS errors as safe", async () => {
    const guard = await import("../../scripts/lib/deploy-guard.js");
    const runSpy = (cmd: string, args: string[]) => {
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--show-toplevel") {
        return { status: 0, stdout: repoRoot + "\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--abbrev-ref") {
        return { status: 0, stdout: "main\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "status") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "fetch") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-list") {
        return { status: 0, stdout: "0\t0\n", stderr: "" };
      }
      if (cmd === "npx" || cmd.startsWith("npx")) {
        return { status: 0, stdout: "", stderr: "" };
      }
      return { status: 1, stdout: "", stderr: "unexpected command" };
    };

    const result = guard.checkDeploySafety({ exec: runSpy, dichVuDir });
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("blocks deploy when working tree has uncommitted changes in DichVu", async () => {
    const guard = await import("../../scripts/lib/deploy-guard.js");
    const runSpy = (cmd: string, args: string[]) => {
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--show-toplevel") {
        return { status: 0, stdout: repoRoot + "\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--abbrev-ref") {
        return { status: 0, stdout: "main\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "status") {
        return {
          status: 0,
          stdout: " M DichVu/src/components/Navbar.tsx\n?? DichVu/src/tmp.ts\n",
          stderr: "",
        };
      }
      if (cmd === "git" && args[0] === "fetch") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-list") {
        return { status: 0, stdout: "0\t0\n", stderr: "" };
      }
      return { status: 0, stdout: "", stderr: "" };
    };

    const result = guard.checkDeploySafety({ exec: runSpy, dichVuDir });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/chưa commit|uncommitted/i);
    expect(result.errors.join("\n")).toContain("Navbar.tsx");
  });

  it("blocks deploy when local HEAD diverges ahead or behind origin/main", async () => {
    const guard = await import("../../scripts/lib/deploy-guard.js");
    const runSpy = (cmd: string, args: string[]) => {
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--show-toplevel") {
        return { status: 0, stdout: repoRoot + "\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--abbrev-ref") {
        return { status: 0, stdout: "main\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "status") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "fetch") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-list") {
        return { status: 0, stdout: "1\t2\n", stderr: "" };
      }
      return { status: 0, stdout: "", stderr: "" };
    };

    const result = guard.checkDeploySafety({ exec: runSpy, dichVuDir });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/origin\/main/i);
  });

  it("blocks deploy when TypeScript check (tsc --noEmit) fails", async () => {
    const guard = await import("../../scripts/lib/deploy-guard.js");
    const runSpy = (cmd: string, args: string[]) => {
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--show-toplevel") {
        return { status: 0, stdout: repoRoot + "\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--abbrev-ref") {
        return { status: 0, stdout: "main\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "status") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "fetch") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-list") {
        return { status: 0, stdout: "0\t0\n", stderr: "" };
      }
      if (args.some((a) => String(a).includes("tsc"))) {
        return { status: 2, stdout: "error TS2305: missing export", stderr: "" };
      }
      return { status: 0, stdout: "", stderr: "" };
    };

    const result = guard.checkDeploySafety({ exec: runSpy, dichVuDir });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/TypeScript|tsc/i);
  });

  it("blocks deploy when not on main branch", async () => {
    const guard = await import("../../scripts/lib/deploy-guard.js");
    const runSpy = (cmd: string, args: string[]) => {
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--show-toplevel") {
        return { status: 0, stdout: repoRoot + "\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-parse" && args[1] === "--abbrev-ref") {
        return { status: 0, stdout: "feat/wip\n", stderr: "" };
      }
      if (cmd === "git" && args[0] === "status") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "fetch") {
        return { status: 0, stdout: "", stderr: "" };
      }
      if (cmd === "git" && args[0] === "rev-list") {
        return { status: 0, stdout: "0\t0\n", stderr: "" };
      }
      return { status: 0, stdout: "", stderr: "" };
    };

    const result = guard.checkDeploySafety({ exec: runSpy, dichVuDir });
    expect(result.ok).toBe(false);
    expect(result.errors.join("\n")).toMatch(/main/i);
  });

  it("includes GitHub Actions workflow at repo root running tsc, build, and fly deploy", () => {
    const workflowPath = path.join(repoRoot, ".github", "workflows", "deploy-dichvu.yml");
    expect(fs.existsSync(workflowPath)).toBe(true);
    const yml = fs.readFileSync(workflowPath, "utf8");
    expect(yml).toContain("working-directory: ./DichVu");
    expect(yml).toContain("npx tsc --noEmit");
    expect(yml).toContain("npm run build");
    expect(yml).toContain("FLY_API_TOKEN");
    expect(yml).toContain("daitruongstore");
  });

  it("wires all local Fly deploy scripts through deploy-guard", () => {
    for (const name of ["fly-deploy.js", "deploy-fly.js", "run-fly-deploy.js"]) {
      const content = fs.readFileSync(path.join(dichVuDir, "scripts", name), "utf8");
      expect(content).toContain("deploy-guard");
    }
  });
});
