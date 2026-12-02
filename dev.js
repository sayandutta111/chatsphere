const { spawn } = require("child_process");
const path = require("path");

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";

const services = [
  {
    name: "backend",
    color: "\x1b[36m",
    cmd: process.execPath,
    args: ["--watch", "server.js"],
    cwd: path.join(__dirname, "backend"),
  },
  {
    name: "frontend",
    color: "\x1b[35m",
    cmd: npmCmd,
    args: ["run", "dev"],
    cwd: path.join(__dirname, "frontend"),
  },
];

const reset = "\x1b[0m";
const children = [];
let shuttingDown = false;

function pipePrefixed(stream, prefix, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      target.write(`${prefix} ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`);
    }
  });
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed && child.pid) {
      if (isWin) {
        spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
      } else {
        child.kill("SIGTERM");
      }
    }
  }
  setTimeout(() => process.exit(exitCode), 250);
}

for (const svc of services) {
  const prefix = `${svc.color}[${svc.name}]${reset}`;
  const child = spawn(svc.cmd, svc.args, {
    cwd: svc.cwd,
    env: process.env,
    shell: isWin && svc.cmd.endsWith(".cmd"),
  });

  children.push(child);
  pipePrefixed(child.stdout, prefix, process.stdout);
  pipePrefixed(child.stderr, prefix, process.stderr);

  child.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`${prefix} exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
