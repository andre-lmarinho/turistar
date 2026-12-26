# Self-hosting

Run Turistar on your own domain, connected to a Supabase project that you already have. The project can be hosted on supabase.com or [run by you](https://supabase.com/docs/guides/self-hosting/docker). This guide covers one app container. It does not install Supabase.

## Before you start

You need:

- A server with Docker, Docker Compose, and Git. The image build needs about 2 GB of free memory and internet access.
- A domain for the app, such as `trips.example.com`, that points to the server.
- A Supabase project of its own, with Postgres 17, whose API has an HTTPS address. Do not share it with another app: the migrations write to the `public` schema and add a `photos` bucket to Storage.
- A [Geoapify](https://www.geoapify.com/) key for place search, and a [CARTO](https://carto.com/) key for map tiles.
- An SMTP account that sends the confirmation and password reset emails.

HTTPS is required for the app and for Supabase. The app tells browsers to load everything over HTTPS (`upgrade-insecure-requests`), so it does not work at `http://` on any address except `localhost`. It also sends `Strict-Transport-Security` with `includeSubDomains` for two years. Browsers then refuse plain HTTP on the app's domain and **every subdomain below it**. Use a dedicated subdomain, not `example.com`, unless everything under that domain already has HTTPS.

## 1. Get the code

```sh
git clone https://github.com/andre-lmarinho/turistar.git
cd turistar
```

## 2. Write the configuration

Create a file named `.env` in the repository folder. Do not copy `.env.example`: it is for local development.

```sh
# Public. Built into the image.
NEXT_PUBLIC_SITE_URL=https://trips.example.com
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Secret. Read when the container starts.
SUPABASE_SERVICE_ROLE_KEY=
GEOAPIFY_KEY=
CARTO_KEY=

# Secret. Read only by the migration and backup commands.
SUPABASE_DB_URL=
```

Then keep other users of the server from reading it:

```sh
chmod 600 .env
```

| Variable                        | Where to find it                                                                                                                                                                                                                                                                 |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`          | The app's address: `https://` and the domain, without a path.                                                                                                                                                                                                                    |
| `NEXT_PUBLIC_SUPABASE_URL`      | The project's API URL. On your own Supabase, the `SUPABASE_PUBLIC_URL`. Browsers and the app container must both reach it.                                                                                                                                                       |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The project's `anon` or publishable key.                                                                                                                                                                                                                                         |
| `SUPABASE_SERVICE_ROLE_KEY`     | The project's `service_role` or secret key. It bypasses all access rules.                                                                                                                                                                                                        |
| `SUPABASE_DB_URL`               | A Postgres connection string for the `postgres` user. On supabase.com, open **Connect** and copy the **Session pooler** string. The direct one needs IPv6. Add `?sslmode=require` unless the database is on the same machine. Percent-encode special characters in the password. |

**The `NEXT_PUBLIC_` values are compiled into the image.** After you change one, rebuild with `docker compose up -d --build`. A restart is not enough. For the secrets, `docker compose up -d` is enough.

## 3. Create the database

```sh
docker compose run --rm --build migrate
```

This applies the migrations in `supabase/migrations` that the database does not have yet, and nothing else. Do not run `supabase/seed.sql` or `supabase db reset` against this database. The seed creates a demo account whose password is public, and the reset deletes all data.

## 4. Configure Auth

On supabase.com, use **Authentication → URL Configuration** and **Authentication → Emails → SMTP Settings**. On your own Supabase, set the variables in its `.env` and restart it.

| Setting       | Your own Supabase                                                                          | Value                                                                            |
| ------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| API URL       | `SUPABASE_PUBLIC_URL`, and `API_EXTERNAL_URL` with `/auth/v1` after it                     | Supabase's HTTPS address. Email links use it. On supabase.com it is already set. |
| Site URL      | `SITE_URL`                                                                                 | `https://trips.example.com`                                                      |
| Redirect URLs | `ADDITIONAL_REDIRECT_URLS`                                                                 | `https://trips.example.com/**`                                                   |
| Custom SMTP   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_ADMIN_EMAIL`, `SMTP_SENDER_NAME` | Your SMTP account                                                                |

The `/**` matters. Without it, password reset links and invitations to a trip open the home page instead.

The email service built into supabase.com is only for trials: it sends a few messages per hour, and only to members of your Supabase organization. Set up SMTP before you invite anyone.

Anyone who can open the site can create an account. To close registration after your group has signed up, turn off new sign-ups in Auth (`DISABLE_SIGNUP=true` on your own Supabase).

## 5. Start the app

```sh
docker compose up -d --build --wait
```

The command returns when the container is healthy. The app listens on `127.0.0.1:3000`, which only the server itself can reach. Set `APP_PORT` in `.env` to use another port.

## 6. Put HTTPS in front of it

Any reverse proxy works if it terminates HTTPS and passes the original `Host` header. [Caddy](https://caddyserver.com/docs/install) does both and gets the certificate for you. With Caddy installed on the server, this is the whole `/etc/caddy/Caddyfile`:

```
trips.example.com {
	reverse_proxy 127.0.0.1:3000
}
```

With nginx, add `proxy_set_header Host $host;`.

If you also run Supabase, its proxy must allow WebSockets. Caddy does by default.

## 7. Check the installation

1. Open the site and create an account. The confirmation email arrives, and its link opens the site.
2. Create a trip. The destination field suggests places, which tests the Geoapify key.
3. Open the trip's map. Streets appear, which tests the CARTO key.
4. Create a second account in another browser, then add it to the trip from the share dialog.
5. Open the trip in both browsers and move an activity. The other browser shows the change without a reload.

If something fails, read `docker compose logs app`, then the browser console. A `connect-src` error there means that `NEXT_PUBLIC_SUPABASE_URL` was wrong when the image was built.

## Update

Make a [backup](#back-up) first. Migrations have no automatic way back.

```sh
git pull
docker compose run --rm --build migrate
docker compose up -d --build --wait
```

## Back up

The container holds no data. Back up `.env` and the database. The plans on supabase.com that include backups cover the database. This command works on any Supabase, and writes the accounts and the trips to one file:

```sh
( set -a; . ./.env; umask 077; docker run --rm --network host postgres:17 pg_dump "$SUPABASE_DB_URL" --data-only --schema=public --schema=auth --exclude-table=auth.schema_migrations --exclude-table='public.demo_*' > "turistar-$(date +%F).sql" )
```

The file contains email addresses and password hashes. Store it like a password.

It does not contain the photos that people add. They are files in the `photos` bucket of Supabase Storage, so copy that bucket too. Without the files, people show with their initial again, and activities show the photo of their place or a pin.

To restore, use a **new, empty** Supabase project. Set its values in `.env`, run [step 3](#3-create-the-database), then:

```sh
( set -a; . ./.env; docker run --rm -i --network host postgres:17 psql "$SUPABASE_DB_URL" --single-transaction -v ON_ERROR_STOP=1 -c "set session_replication_role = replica" -f - < turistar-2026-01-31.sql )
```

Continue from step 4. Everyone has to sign in again, with the same password. Try a restore before you need one.

## What is different from turistar.me

- The demo is hidden, and `/demo` does not exist.
- The terms and the privacy policy of turistar.me are hidden, because they name its operator. If the law requires yours, publish them yourself.
- Analytics are off.
- Turistar is licensed under the [AGPL-3.0](../LICENSE). If you change the code and let others use your version, you must offer them its source.
