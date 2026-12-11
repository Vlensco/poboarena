#!/usr/bin/env node
/**
 * POBO Arena Windows Auto-Start & Watchdog
 * - Ensures Docker MySQL (pobo-mysql) on port 3306 is reachable on boot
 * - Ensures Next.js production server on port 3000 is running (auto-restarts on crash)
 * - Runs Cloudflare Quick Tunnel pointing to http://localhost:3000 (auto-restarts on exit)
 * - Writes active public URL to LIVE_URL.txt and sends Gmail notification (if configured in .env)
 */

import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const LOGS_DIR = path.join(ROOT, 'logs');
const LOCK_FILE = path.join(__dirname, '.pobo-autostart.lock');
const LIVE_URL_FILE = path.join(ROOT, 'LIVE_URL.txt');
const WATCHDOG_LOG = path.join(LOGS_DIR, 'autostart.log');
const NEXT_LOG = path.join(LOGS_DIR, 'nextjs.log');
const TUNNEL_LOG = path.join(LOGS_DIR, 'tunnel.log');

const PORT = 3000;
const MYSQL_PORT = 3306;
const CLOUDFLARED_PATHS = [
  'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
  'C:\\Program Files\\cloudflared\\cloudflared.exe',
  'cloudflared.exe',
  'cloudflared',
];

fs.mkdirSync(LOGS_DIR, { recursive: true });

function nowWib() {
  return new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }) + ' WIB';
}

function log(msg) {
  const line = `[${nowWib()}] ${msg}\n`;
  try {
    fs.appendFileSync(WATCHDOG_LOG, line, 'utf8');
  } catch {
    // ignore log write errors
  }
}

function truncateIfHuge(filePath, maxBytes = 2 * 1024 * 1024) {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > maxBytes) {
      fs.writeFileSync(filePath, `[${nowWib()}] Log rotated automatically.\n`, 'utf8');
    }
  } catch {
    // ignore
  }
}

function isProcessAlive(pid) {
  if (!pid || Number.isNaN(Number(pid))) return false;
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch {
    return false;
  }
}

function acquireLock() {
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const existing = fs.readFileSync(LOCK_FILE, 'utf8').trim();
      const pid = Number(existing);
      if (pid && pid !== process.pid && isProcessAlive(pid)) {
        log(`Already running under PID ${pid}. Exiting duplicate instance.`);
        process.exit(0);
      }
    }
    fs.writeFileSync(LOCK_FILE, String(process.pid), 'utf8');
  } catch (err) {
    log(`Lock warning: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function releaseLock() {
  try {
    if (fs.existsSync(LOCK_FILE)) {
      const existing = fs.readFileSync(LOCK_FILE, 'utf8').trim();
      if (Number(existing) === process.pid) {
        fs.unlinkSync(LOCK_FILE);
      }
    }
  } catch {
    // ignore
  }
}

function parseEnvFile(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function isTcpPortOpen(port, host = '127.0.0.1', timeoutMs = 1500) {
  return new Promise(resolve => {
    const socket = new net.Socket();
    let done = false;
    const finish = ok => {
      if (done) return;
      done = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

async function isNextHealthy() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    const res = await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: ctrl.signal });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function tryStartDockerMysql() {
  return new Promise(resolve => {
    execFile('docker', ['start', 'pobo-mysql'], { windowsHide: true, timeout: 15000 }, err => {
      if (err) {
        log(`docker start pobo-mysql skipped/deferred: ${err.message}`);
      } else {
        log('docker start pobo-mysql succeeded.');
      }
      resolve();
    });
  });
}

async function waitForMysql(maxWaitMs = 60000) {
  const start = Date.now();
  let triedDocker = false;
  while (Date.now() - start < maxWaitMs) {
    if (await isTcpPortOpen(MYSQL_PORT)) {
      log(`MySQL port ${MYSQL_PORT} is ready.`);
      return true;
    }
    if (!triedDocker && Date.now() - start > 8000) {
      triedDocker = true;
      await tryStartDockerMysql();
    }
    await sleep(3000);
  }
  log(`MySQL port ${MYSQL_PORT} not ready after ${maxWaitMs / 1000}s; continuing startup anyway.`);
  return false;
}

function resolveCloudflaredBin() {
  for (const candidate of CLOUDFLARED_PATHS) {
    if (candidate.includes('\\')) {
      if (fs.existsSync(candidate)) return candidate;
    } else {
      return candidate;
    }
  }
  return 'cloudflared';
}

async function sendUrlEmail(liveUrl) {
  try {
    const env = { ...parseEnvFile(path.join(ROOT, '.env')), ...process.env };
    const gmailUser = env.GMAIL_USER || env.SMTP_USER;
    const gmailPass = env.GMAIL_APP_PASSWORD || env.SMTP_PASS;
    if (!gmailUser || !gmailPass) {
      log('Email notification skipped (GMAIL_USER/GMAIL_APP_PASSWORD not configured).');
      return;
    }

    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(env.SMTP_PORT || 587),
      secure: String(env.SMTP_SECURE || 'false') === 'true',
      auth: {
        user: gmailUser,
        pass: gmailPass.replace(/\s+/g, ''),
      },
    });

    const sentAt = nowWib();
    await transporter.sendMail({
      from: env.FROM_EMAIL || `POBO Arena Auto-Start <${gmailUser}>`,
      to: gmailUser,
      subject: `[POBO Arena] Link Publik Baru Aktif (${sentAt})`,
      text: [
        'Halo! PC Server POBO Arena baru saja menyala / menyambung ulang Cloudflare Quick Tunnel.',
        '',
        `Link Publik Terbaru : ${liveUrl}`,
        `Admin Panel         : ${liveUrl}/admin`,
        `Health Check        : ${liveUrl}/api/health`,
        `Waktu Aktif         : ${sentAt}`,
        '',
        'URL ini juga tersimpan otomatis di D:\\pobo-arena\\LIVE_URL.txt.',
      ].join('\n'),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;border:1px solid #e4e4e7;padding:20px;background:#ffffff;color:#111111;">
          <div style="background:#0d0d0f;color:#ffffff;padding:14px 18px;font-weight:800;letter-spacing:0.06em;">
            POBO<span style="color:#ed3237;">.</span> ARENA AUTO-START
          </div>
          <p style="margin:16px 0 8px;font-size:14px;">PC Server baru saja menyala atau menyambung ulang tunnel publik.</p>
          <p style="margin:12px 0;font-size:15px;">
            <strong>Link Publik Terbaru:</strong><br/>
            <a href="${liveUrl}" style="color:#ed3237;font-weight:700;word-break:break-all;">${liveUrl}</a>
          </p>
          <p style="margin:8px 0;font-size:13px;color:#52525b;">
            Admin Panel: <a href="${liveUrl}/admin" style="color:#111111;">${liveUrl}/admin</a><br/>
            Waktu Aktif: ${sentAt}
          </p>
        </div>
      `,
    });
    log(`Email notification sent to ${gmailUser} with URL ${liveUrl}`);
  } catch (err) {
    log(`Email notification failed (non-fatal): ${err instanceof Error ? err.message : String(err)}`);
  }
}

function recordLiveUrl(url) {
  const content = [
    `POBO ARENA - LIVE PUBLIC URL`,
    `============================`,
    `URL Publik  : ${url}`,
    `Admin Panel : ${url}/admin`,
    `Health      : ${url}/api/health`,
    `Diperbarui  : ${nowWib()}`,
    `Watchdog PID: ${process.pid}`,
    '',
  ].join('\r\n');
  try {
    fs.writeFileSync(LIVE_URL_FILE, content, 'utf8');
  } catch (err) {
    log(`Failed writing LIVE_URL.txt: ${err instanceof Error ? err.message : String(err)}`);
  }
}

let shuttingDown = false;
let nextChild = null;
let tunnelChild = null;
let lastPublishedUrl = '';

function startNextServer() {
  if (shuttingDown || nextChild) return;
  const nextBin = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  if (!fs.existsSync(nextBin)) {
    log(`ERROR: Next.js binary not found at ${nextBin}`);
    return;
  }

  truncateIfHuge(NEXT_LOG);
  const out = fs.createWriteStream(NEXT_LOG, { flags: 'a' });
  log('Starting Next.js production server on port 3000...');
  const child = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: ROOT,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  nextChild = child;
  child.stdout?.pipe(out);
  child.stderr?.pipe(out);

  child.on('exit', (code, signal) => {
    log(`Next.js process exited (code=${code}, signal=${signal}).`);
    nextChild = null;
    out.end();
    if (!shuttingDown) {
      setTimeout(() => void ensureNextRunning(), 4000);
    }
  });
}

async function ensureNextRunning() {
  if (shuttingDown) return;
  if (await isNextHealthy()) {
    return;
  }
  // Double-check port before spawning so we never collide during slow warmup
  if (await isTcpPortOpen(PORT)) {
    return;
  }
  startNextServer();
}

function startCloudflareTunnel() {
  if (shuttingDown || tunnelChild) return;
  const bin = resolveCloudflaredBin();
  truncateIfHuge(TUNNEL_LOG);
  const out = fs.createWriteStream(TUNNEL_LOG, { flags: 'a' });
  log(`Starting Cloudflare Quick Tunnel via ${bin}...`);

  const child = spawn(bin, ['tunnel', '--url', `http://localhost:${PORT}`], {
    cwd: ROOT,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  tunnelChild = child;
  let outputBuffer = '';

  const inspectChunk = chunk => {
    const text = chunk.toString('utf8');
    out.write(text);
    outputBuffer = (outputBuffer + text).slice(-4096);
    const match = outputBuffer.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
    if (match && match[0] !== lastPublishedUrl) {
      lastPublishedUrl = match[0];
      log(`Detected new Cloudflare Quick Tunnel URL: ${lastPublishedUrl}`);
      recordLiveUrl(lastPublishedUrl);
      void sendUrlEmail(lastPublishedUrl);
    }
  };

  child.stdout?.on('data', inspectChunk);
  child.stderr?.on('data', inspectChunk);

  child.on('error', err => {
    log(`Cloudflared spawn error: ${err.message}`);
  });

  child.on('exit', (code, signal) => {
    log(`Cloudflared exited (code=${code}, signal=${signal}). Restarting in 5s...`);
    tunnelChild = null;
    out.end();
    if (!shuttingDown) {
      setTimeout(() => startCloudflareTunnel(), 5000);
    }
  });
}

function shutdown(reason) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`Shutting down watchdog (${reason})...`);
  try {
    tunnelChild?.kill();
  } catch {
    // ignore
  }
  try {
    nextChild?.kill();
  } catch {
    // ignore
  }
  releaseLock();
  setTimeout(() => process.exit(0), 500);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('exit', releaseLock);

async function main() {
  truncateIfHuge(WATCHDOG_LOG);
  acquireLock();
  log(`=== POBO Arena Auto-Start Watchdog started (PID ${process.pid}) ===`);

  await waitForMysql(60000);
  await ensureNextRunning();

  // Wait briefly for Next.js to bind port 3000 before opening tunnel
  for (let i = 0; i < 15; i++) {
    if (await isNextHealthy()) break;
    await sleep(1000);
  }

  startCloudflareTunnel();

  // Periodic health check so Next.js auto-recovers even if an external instance dies
  setInterval(() => {
    if (!shuttingDown && !nextChild) {
      void ensureNextRunning();
    }
  }, 15000);
}

void main();
