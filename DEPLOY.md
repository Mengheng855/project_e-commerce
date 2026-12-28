# TosTinh demo on Render, Neon and Vercel

Use this setup for a personal, non-commercial demo. [Vercel Hobby terms](https://vercel.com/legal/terms) restrict commercial use. [Render Free](https://render.com/docs/free) is intended for development and demos. Check each provider's quotas and billing settings before enabling extras.

## 1. Keep the VPS separate

- The current [VPS workflow](.github/workflows/deploy.yml) runs on pushes to **main**, including merges. It resets the VPS checkout, rebuilds containers and runs migrations. Publish your demo changes on a separate branch such as `free-demo`. Leave `main`, the VPS repository secrets and the VPS deployment targets alone.
- Keep the existing Compose stack, `backend/Dockerfile`, frontend Nginx, certificates, MySQL volumes and DNS as they are. This guide uses `backend/Dockerfile.render`, a new Neon database and the providers' own domains.
- Never upload local environment files or credentials to Git. Set secrets in the host's environment settings. Use a new app key, database role and test accounts. The commands below use Bash and Docker from the repository root.
- Generate the Laravel key once in a private terminal. Save the full output in your password manager for Render. Keep it stable across redeploys.

```bash
printf 'base64:%s\n' "$(openssl rand -base64 32)"
```

## 2. Create a fresh Neon database

1. In [Neon](https://console.neon.tech/), create a Free project in a region near your Render service. Choose PostgreSQL 17 to match the local migration check if available. Select the new branch, database and owner role.
2. Click **Connect** and choose a [connection string](https://neon.com/docs/connect/connect-from-any-app). Copy the **direct** URL with pooling off for migrations. Copy a second URL with pooling on for Render. Keep the URL-encoded credentials and SSL query parameters intact.
3. Confirm both URLs refer to the new demo database. A typical pooled URL looks like `postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DATABASE?sslmode=require&channel_binding=require`. Laravel reads `DB_URL`. Its PostgreSQL connector forwards `sslmode`. Keep `sslmode=require` or stronger in the URL, since URL parameters override configuration defaults.
4. After reviewing the target, run the following **once for the new demo database** on your machine. The input prompt hides the direct URL. The subshell discards the exported variables on exit. Render startup does not run migrations.

```bash
docker build -f backend/Dockerfile.render -t tostinh-demo backend
(
  set -eu
  read -rsp 'New Neon demo direct URL: ' DB_URL
  printf '\n'
  export DB_URL
  docker run --rm -e DB_URL tostinh-demo php artisan migrate --force
  docker run --rm -e DB_URL tostinh-demo php artisan migrate:status
)
```

Review pending migrations before repeating this for updates. Avoid reset, refresh, fresh and seed commands on hosted databases. The existing demo seeders include publicly documented account passwords. A fresh migration creates an empty store. It does not copy VPS users, products, images or orders. PostgreSQL text searches and email comparisons can be case-sensitive.

## 3. Configure the Render backend

In [Render](https://dashboard.render.com/), select **New → Web Service**, connect the repository and select the demo branch. Use these [Docker settings](https://render.com/docs/docker).

| Setting | Value |
| --- | --- |
| Branch | `free-demo` or your separate branch |
| Runtime and instance | Docker, Free |
| Root Directory | `backend` |
| Dockerfile Path | `./Dockerfile.render` relative to that root |
| Docker Build Context Directory | `.` |
| Docker Command | Leave blank so the image starts Nginx and PHP-FPM |
| Health Check Path | `/up` |
| Auto-Deploy | Off for manual releases |

Use **Environment** to enter the following values. Replace every placeholder. Use origins without paths or trailing slashes. If the final URLs are unknown, use the intended provider hostnames, then update both once assigned. For an unknown frontend use `https://pending.invalid` until step 4.

```dotenv
APP_NAME=TosTinh
APP_ENV=production
APP_DEBUG=false
APP_KEY=<new-base64-key-including-prefix>
APP_URL=https://<service>.onrender.com
FRONTEND_URL=https://<project>.vercel.app
PORT=8080
DB_CONNECTION=pgsql
DB_URL=<Neon-pooled-URL-with-sslmode-require>
DB_SSLMODE=require
LOG_CHANNEL=stderr
LOG_LEVEL=warning
QUEUE_CONNECTION=sync
CACHE_STORE=database
SESSION_DRIVER=database
SESSION_SECURE_COOKIE=true
FILESYSTEM_DISK=local
MAIL_MAILER=array
```

- The [image](backend/Dockerfile.render) supplies production, logging, PostgreSQL, SSL and queue defaults. It sets `RENDER=true`, `AUTORUN_ENABLED=false` and `SSL_MODE=off` because Render handles incoming HTTPS. Database TLS is independent. PHP accepts 10 MB files with 12 MB request limits in PHP and Nginx. Application validation still applies.
- Leave `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`, `SESSION_DOMAIN`, `CORS_ALLOWED_ORIGINS` and `SANCTUM_STATEFUL_DOMAINS` unset. Render uses only `FRONTEND_URL` for CORS and password reset links. The VPS retains its separate CORS list.
- **Email is disabled with `array`**. This prevents codes and reset links from entering the logs. Configure step 5 before inviting users. There is no queue worker, scheduler, Redis or WebSocket service to start.

Create the service. Confirm the assigned `APP_URL`, save corrections and deploy. Open `https://<service>.onrender.com/up`. A 200 checks Laravel startup. Use `/api/v1/products` separately to verify database access.

## 4. Configure the Vercel frontend

1. In [Vercel](https://vercel.com/new), import the repository as a new project. Choose **Vite**, Root Directory `frontend`, Install Command `npm ci`, Build Command `npm run build` and Output Directory `dist`.
2. Add the following **Production** environment variable. The full path is required. Anything prefixed with `VITE_` is visible in the browser.

   ```dotenv
   VITE_API_URL=https://<service>.onrender.com/api/v1
   ```

3. Set the project's production branch to `free-demo` under **Settings → Environments → Production**. If the import built the repository default branch, deploy the demo branch and confirm the production deployment shows the right commit. Redeploy after any Vite variable change.
4. Copy the stable production origin into Render's `FRONTEND_URL`, save and redeploy Render. Preview domains are separate origins and will be blocked. [The SPA rewrite](frontend/vercel.json) handles direct links such as `/login` and `/reset-password`.
5. Leave `VITE_API_BASE_URL` and `VITE_DEV_BACKEND_ORIGIN` unset on Vercel. The first remains a fallback for the VPS. The second is for the local Vite proxy. With neither API variable supplied, the browser uses same-origin `/api/v1`. The existing SEO metadata and sitemap still point at the VPS domain. Keep the demo out of search results if you do not want it indexed.

## 5. Email, uploads and integrations

**Email verification is required for new accounts.** The demo uses [Laravel's Resend mailer](https://resend.com/laravel) over HTTPS. The PHP SDK is included in Composer. [Render Free restricts common SMTP ports](https://render.com/docs/free).

1. In [Resend Domains](https://resend.com/domains), add the domain used after `@` in the sender address. Enable sending and leave inbound email and tracking disabled.
2. In Cloudflare, add the exact DKIM and SPF records Resend provides, including the bounce subdomain's MX record. Keep existing website, root MX and DMARC records intact. Wait for Resend to verify sending.
3. Create a [sending-only API key](https://resend.com/api-keys) scoped to this domain. Save the key only in the Render demo service's environment. Never put it in Vercel, Git, or client code.
4. Set the following variables together, replacing the placeholders, and deploy the demo branch containing the SDK. Confirm that `FRONTEND_URL` points to the live demo for reset links.

```dotenv
MAIL_MAILER=resend
RESEND_API_KEY=<domain-scoped-sending-key>
MAIL_FROM_ADDRESS=<sender-at-verified-domain>
MAIL_FROM_NAME=TosTinh
```

The Render app checks the Resend message ID before reporting success. If the mailer is disabled or the provider does not acknowledge a send, the API returns HTTP 503. Check Render logs for `Resend accepted account email` and use the message ID to check delivery in [Resend Emails](https://resend.com/emails). A receipt confirms acceptance only. Keep email addresses, codes and reset links out of logs.

Accounts created while the array mailer was active can sign in with their existing credentials to receive a fresh code. No second registration is needed. Check verification and password reset with an inbox you control. Confirm the reset link opens your Vercel origin. Never send codes to application logs. For admin access, promote only your own verified demo account in the **new Neon database** after checking the account identity.

**Uploads are temporary.** Product images, banners, logos and avatars explicitly use the local `public` disk. Bundled images return with each build. New files disappear on Render restart, redeploy or sleep, even though Neon retains their URLs. Use external image URLs where supported. Persistent uploads require an additional storage adapter and public URL configuration, for example Cloudflare R2. Changing `FILESYSTEM_DISK` alone does not switch these controllers.

**Optional backend integrations** can stay unset for browsing. Use isolated test credentials on Render only.

| Variables | Use |
| --- | --- |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Order notifications |
| `BAKONG_BANK_ACCOUNT`, `BAKONG_MERCHANT_NAME`, `BAKONG_MERCHANT_CITY`, `BAKONG_PHONE` | KHQR generation. City defaults to Phnom Penh |
| `BAKONG_TOKEN`, `BAKONG_API_BASE_URL` | Payment verification token and optional remote QR API |

Avoid real purchases on the demo. Existing payment flows can fail without valid configuration.

**Optional Cloudflare DNS** can use an unused subdomain like `demo.example.com`. Add it to the demo Vercel project's Domains section first, then create only the [DNS records](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/) Vercel requests for that subdomain. Start with DNS only and verify HTTPS. Change `FRONTEND_URL` to that single origin. Keep the VPS apex, `www`, certificates and nameservers untouched. Provider domains work without Cloudflare changes.

## 6. Optional cron-job.org check every 10 minutes

1. In [cron-job.org](https://cron-job.org/en/faq/) create a cronjob called `TosTinh demo health`.
2. Use GET on `https://<service>.onrender.com/up` with no credentials, request body or query string. Select every 10 minutes, every day. The equivalent schedule is `*/10 * * * *`.
3. Run a test, confirm HTTP 200 and check execution history. A cold start can exceed the scheduler timeout. Retry after startup. Disable the job when the demo is idle.

[Render Free](https://render.com/docs/free) normally sleeps after 15 minutes without traffic. Regular requests can keep it running and consume up to 744 of the workspace's 750 free hours in a 31-day month. Other services share the allowance. This does not guarantee uptime, preserve uploads or keep Neon awake. Check current terms and usage before enabling.

## 7. Release checks

- Reload a nested frontend path and confirm you get the React app. If a request returns HTML instead of JSON, check `VITE_API_URL` and rebuild Vercel.
- Check `/up` and `/api/v1/products` separately. For a database error, check the demo database name, SSL URL, migrations and Render stderr logs. Keep debug off.
- In browser developer tools, check that the login preflight allows the exact frontend origin and the Authorization header. Sign in, verify `GET /api/v1/auth/me` succeeds, then log out. The old bearer token should return 401. Cookies across domains are unnecessary.
- For each update, review migrations, back up existing demo data and deploy the selected branch deliberately. No VPS command is required.
