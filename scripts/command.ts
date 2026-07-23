import path from "node:path";
import process from "node:process";

export function commandForSpawn(command: string, args: string[]): { executable: string; args: string[] } {
  if (process.platform !== "win32" || (command !== "npm" && command !== "npx")) return { executable: command, args };
  const npmCli = process.env.npm_execpath ?? path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  const cli = command === "npm" ? npmCli : path.join(path.dirname(npmCli), "npx-cli.js");
  return { executable: process.execPath, args: [cli, ...args] };
}
