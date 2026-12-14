// OAuth 2.1 server utilities using Web Crypto API

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = [...salt].map(b => b.toString(16).padStart(2, "0")).join("");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" }, key, 256);
  const hashHex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${saltHex}:${hashHex}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored.includes(":")) {
    // Legacy unsalted SHA-256 — verify only, new signups use PBKDF2
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
    return btoa(String.fromCharCode(...new Uint8Array(hash))) === stored;
  }
  const colonIdx = stored.indexOf(":");
  const saltHex = stored.slice(0, colonIdx);
  const expectedHex = stored.slice(colonIdx + 1);
  const salt = new Uint8Array((saltHex.match(/../g) ?? []).map((h: string) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" }, key, 256);
  const hashHex = [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
  return hashHex === expectedHex;
}

export function generateId(): string {
  return crypto.randomUUID();
}

export function generateToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, "").slice(0, 43);
}

// OAuth 2.1 authorization server metadata
export function getAuthMetadata(baseUrl: string) {
  return {
    issuer: baseUrl,
    authorization_endpoint: `${baseUrl}/auth/authorize`,
    token_endpoint: `${baseUrl}/auth/token`,
    registration_endpoint: `${baseUrl}/auth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: ["notes:read", "notes:write", "admin"],
  };
}

// Simple login page HTML
export function loginPage(baseUrl: string, params: Record<string, string>): string {
  const qs = new URLSearchParams(params).toString();
  return `<!DOCTYPE html>
<html>
<head><title>Stockroom Sign In</title>
<style>body{font-family:sans-serif;max-width:400px;margin:80px auto;padding:20px}
input{width:100%;padding:8px;margin:8px 0;box-sizing:border-box}
button{width:100%;padding:10px;background:#0070f3;color:white;border:none;cursor:pointer}
h2{color:#333}.err{color:red}</style></head>
<body>
<h2>Stockroom Sign In</h2>
<form method="POST" action="/auth/authorize?${qs}">
  <input type="email" name="email" placeholder="Email" required />
  <input type="password" name="password" placeholder="Password" required />
  <button type="submit">Sign In</button>
</form>
<p>No account? <a href="/auth/signup?${qs}">Create one</a> &nbsp;·&nbsp; <a href="/auth/reset-password">Forgot password?</a></p>
</body></html>`;
}

export function signupPage(baseUrl: string, params: Record<string, string>): string {
  const qs = new URLSearchParams(params).toString();
  return `<!DOCTYPE html>
<html>
<head><title>Stockroom Sign Up</title>
<style>body{font-family:sans-serif;max-width:400px;margin:80px auto;padding:20px}
input{width:100%;padding:8px;margin:8px 0;box-sizing:border-box}
button{width:100%;padding:10px;background:#0070f3;color:white;border:none;cursor:pointer}
h2{color:#333}</style></head>
<body>
<h2>Create Stockroom Account</h2>
<form method="POST" action="/auth/signup?${qs}">
  <input type="email" name="email" placeholder="Email" required />
  <input type="password" name="password" placeholder="Password (min 8 chars)" minlength="8" required />
  <input type="text" name="company" placeholder="Company name" required />
  <button type="submit">Create Account</button>
</form>
</body></html>`;
}
