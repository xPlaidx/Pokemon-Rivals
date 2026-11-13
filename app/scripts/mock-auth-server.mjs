// A tiny stand-in for the account endpoints, for testing the sign-up and password-reset screens without
// sending real email or touching the live server. The code it "emails" is always 012345 (leading zero on purpose).
// Usage: node scripts/mock-auth-server.mjs [port]   (default 3002; build the app with VITE_API_URL=http://localhost:3002)
// Sign in with any email and the password correct-horse-1. Special addresses: taken@example.com is already registered (409 on sign-up), closed@example.com gets 403,
// busy@example.com gets 429. Everything else works. Send the wrong code to see the 400 message.
import http from "node:http";
const port = Number(process.argv[2] || 3002), CODE = "012345";
const issued = new Map();
const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization" });
  res.end(body === undefined ? undefined : JSON.stringify(body));
};
http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, 204);
  if (req.url === "/api/health") return send(res, 200, { ok: true, version: "mock", apiVersion: 1 });
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const b = raw ? JSON.parse(raw) : {};
    const gate = () => (/^busy@/.test(b.email) ? [429, { error: "Too many requests." }] : /^closed@/.test(b.email) ? [403, { error: "This feature is temporarily unavailable." }] : null);
    console.log(req.method, req.url, JSON.stringify({ ...b, password: b.password ? "***" : undefined }));
    if (req.url === "/api/auth/verification" || req.url === "/api/auth/recovery") {
      const g = gate(); if (g) return send(res, ...g);
      issued.set(b.email, Date.now());
      return send(res, 204);
    }
    if (req.url === "/api/auth/reset") {
      if (typeof b.code !== "string" || b.code !== CODE) return send(res, 400, { error: "Invalid or expired code." });
      return send(res, 204);
    }
    if (req.url === "/api/auth") {
      if (b.register) {
        if (/^taken@/.test(b.email)) return send(res, 409, { error: "That email address is already registered." });
        if (typeof b.code !== "string" || b.code !== CODE) return send(res, 400, { error: "Invalid or expired code." });
      } else if (b.password !== "correct-horse-1") return send(res, 401, { error: "Trainer name or password is incorrect." });
      return send(res, 200, { token: "mock-token" });
    }
    send(res, 404, { error: "Not found" });
  });
}).listen(port, () => console.log("Mock auth server on", port));
