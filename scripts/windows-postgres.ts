import { spawn } from "node:child_process";
import path from "node:path";

// pg_ctl start tries to create a second restricted token in Windows sandboxes.
// Run postgres as the current restricted user and still shut down via pg_ctl.
export async function startWindowsPostgres(pgCtl: string, directory: string, port: number) {
  const executable = path.join(path.dirname(pgCtl), "postgres.exe");
  const child = spawn(executable, ["-D", directory, "-h", "127.0.0.1", "-p", String(port)], {
    windowsHide: true, stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, LC_MESSAGES: "C" },
  });
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("PostgreSQL startup timed out."));
    }, 60_000);
    let buffer = "";
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      buffer = (buffer + chunk).slice(-4096);
      if (buffer.includes("database system is ready to accept connections")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.once("error", (error) => { clearTimeout(timeout); reject(error); });
    child.once("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`PostgreSQL exited before readiness (${code}).`));
    });
  });
}
