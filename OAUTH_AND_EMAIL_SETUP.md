# OAuth & Transactional Email Setup Guide (CtrlFin)

This guide covers activating real **Google**, **GitHub**, and **Apple** OAuth sign-in and **Resend** transactional emails on Vercel.

All environment variables are listed in `.env.example`.

---

## 1. Base URLs (Production)

Replace `<YOUR_DOMAIN>` with your Vercel production domain (for example, `ctrlfin.vercel.app`).

| Variable | Example Value |
|---|---|
| `AUTH_URL` | `https://<YOUR_DOMAIN>` |
| `NEXT_PUBLIC_APP_URL` | `https://<YOUR_DOMAIN>` |
| `AUTH_SECRET` | Random 32-byte secret (`openssl rand -base64 32`) |

---

## 2. Google OAuth (`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`)

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Select or create a project.
3. Go to **APIs & Services → OAuth consent screen**:
   - Choose **External** (or **Internal** for Google Workspace only).
   - Fill in app name (**CtrlFin**), support email, and developer contact email.
   - Save and add scopes: `openid`, `email`, `profile`.
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
5. Choose **Web application**.
6. Configure:
   - **Authorized JavaScript origins**:
     - `http://localhost:3000`
     - `https://<YOUR_DOMAIN>`
   - **Authorized redirect URIs**:
     - `http://localhost:3000/api/auth/callback/google`
     - `https://<YOUR_DOMAIN>/api/auth/callback/google`
7. Copy the **Client ID** and **Client Secret** into:
   - `AUTH_GOOGLE_ID`
   - `AUTH_GOOGLE_SECRET`

---

## 3. GitHub OAuth (`AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`)

1. Open [GitHub Developer Settings → OAuth Apps](https://github.com/settings/developers).
2. Click **New OAuth App**.
3. Fill in:
   - **Application name**: `CtrlFin`
   - **Homepage URL**: `https://<YOUR_DOMAIN>` (or `http://localhost:3000` for a dev app)
   - **Authorization callback URL**:
     - Production: `https://<YOUR_DOMAIN>/api/auth/callback/github`
     - Local dev: `http://localhost:3000/api/auth/callback/github`
     *(GitHub allows one callback URL per OAuth App — create a separate app for local development.)*
4. Click **Register application**.
5. Generate a new **Client Secret** and copy both values into:
   - `AUTH_GITHUB_ID`
   - `AUTH_GITHUB_SECRET`

---

## 4. Apple OAuth (`AUTH_APPLE_ID` / `AUTH_APPLE_SECRET`)

Apple requires an active **Apple Developer Program** membership.

1. Open [Apple Developer → Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/).
2. **Create an App ID** (Identifiers → `+` → App IDs → App):
   - Enable **Sign in with Apple**.
3. **Create a Services ID** (Identifiers → `+` → Services IDs):
   - This identifier (e.g., `com.ctrlfin.web`) will be your `AUTH_APPLE_ID`.
   - Enable **Sign in with Apple** → **Configure**:
     - Primary App ID: select the App ID from step 2.
     - **Domains and Subdomains**: `<YOUR_DOMAIN>` (no `https://`).
     - **Return URLs**: `https://<YOUR_DOMAIN>/api/auth/callback/apple`
4. **Create a Sign in with Apple Key** (Keys → `+`):
   - Enable **Sign in with Apple** and associate it with your Primary App ID.
   - Download the `.p8` private key (shown only once) and note the **Key ID** and your **Team ID**.
5. **Generate the `AUTH_APPLE_SECRET` JWT** (Apple expects a signed ES256 JWT valid for up to 6 months):
   - Using `node` with `jose` or NextAuth's official Apple secret generator, sign a JWT with:
     - Header: `{ alg: "ES256", kid: "<KEY_ID>" }`
     - Payload: `{ iss: "<TEAM_ID>", iat: <now>, exp: <now + 15552000>, aud: "https://appleid.apple.com", sub: "<AUTH_APPLE_ID>" }`
   - Set `AUTH_APPLE_ID` to your Services ID and `AUTH_APPLE_SECRET` to the generated JWT.
   - Remember to rotate `AUTH_APPLE_SECRET` before the 6-month expiration.

---

## 5. Resend Transactional Email (`RESEND_API_KEY` / `EMAIL_FROM`)

CtrlFin uses Resend's HTTP API directly via `fetch("https://api.resend.com/emails")` in `src/lib/email.ts` (zero extra dependencies). When `RESEND_API_KEY` is unset, emails gracefully fall back to `{ sent: false, previewUrl }` so API routes never throw.

1. Create an account at [resend.com](https://resend.com/).
2. **Verify a sending domain**:
   - Go to **Domains → Add Domain** and enter your domain (e.g., `ctrlfin.app` or a subdomain like `mail.ctrlfin.app`).
   - Add the required **DNS records** (SPF, DKIM, and optional DMARC) at your DNS provider.
   - Wait until the domain status shows **Verified**.
   *(For quick testing before domain verification, Resend allows sending only to your own account email from `onboarding@resend.dev`.)*
3. **Create an API key**:
   - Go to **API Keys → Create API Key**.
   - Scope it to **Sending access** for your verified domain.
   - Copy the key (starts with `re_...`).
4. Set:
   - `RESEND_API_KEY="re_..."`
   - `EMAIL_FROM="CtrlFin <noreply@<YOUR_VERIFIED_DOMAIN>>"` (defaults to `"CtrlFin <noreply@ctrlfin.vercel.app>"` if omitted).

---

## 6. Configure Environment Variables on Vercel

1. Open your project in the [Vercel Dashboard](https://vercel.com/dashboard).
2. Go to **Settings → Environment Variables**.
3. Add each variable for **Production** (and optionally **Preview** / **Development**):
   - `AUTH_SECRET`
   - `AUTH_URL`
   - `NEXT_PUBLIC_APP_URL`
   - `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`
   - `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`
   - `AUTH_APPLE_ID`, `AUTH_APPLE_SECRET`
   - `RESEND_API_KEY`, `EMAIL_FROM`
4. Or set them via the Vercel CLI:
   ```bash
   vercel env add RESEND_API_KEY production
   vercel env add EMAIL_FROM production
   ```
5. **Redeploy** the project so the new environment variables take effect:
   ```bash
   vercel --prod
   ```
