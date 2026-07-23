export function assertReleaseNodeVersion(version = process.versions.node): void {
  if (!/^22\./.test(version)) throw new Error(`Release validation requires Node.js 22.x; received ${version}.`);
}
