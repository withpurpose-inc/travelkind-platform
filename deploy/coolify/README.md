# Staging on Coolify

CI passes on the `staging` branch, the **Deploy staging** workflow builds the image and pushes
it to GitHub's registry, then asks Coolify to deploy. `compose.yaml` here runs
the release step, then the web server and the worker.

## Once

1. **Database.** On the Postgres Coolify already runs, make an empty database:
   `CREATE DATABASE travelkind;`. The app is tested on PostgreSQL 18.
2. **Registry.** So the server can pull the private image, run
   `docker login ghcr.io` on it with a GitHub token that may only read packages.
3. **Resource.** Add the Git repository, branch `staging`, as a _Docker Compose_
   resource, with the Compose file `/deploy/coolify/compose.yaml`. Then:
   - turn off deploying on each push: the workflow asks, once the image exists;
   - turn on _Connect To Predefined Network_, so it reaches the database;
   - give the `web` service the domain, on port 3000.
4. **Settings** (below), in the resource's environment variables.
5. **Coolify API.** Enable it, and make a token that may deploy.
6. **GitHub**, under the repository's Actions settings:

   | Kind     | Name                                 | Value                                             |
   | -------- | ------------------------------------ | ------------------------------------------------- |
   | Secret   | `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | `openssl rand -base64 32`, once. Keep it          |
   | Secret   | `COOLIFY_TOKEN`                      | The token                                         |
   | Variable | `COOLIFY_DEPLOY_URL`                 | `https://<coolify>/api/v1/deploy?uuid=<resource>` |

   Until the variable is set, the workflow does nothing.

7. **First deploy.** Actions → Deploy staging → Run workflow, on `staging`.
8. **First Admin.** In a terminal of the `web` container:
   `cd release && node dist/first-admin.js you@example.com`.

## Settings

| Name                         | Value                                                     |
| ---------------------------- | --------------------------------------------------------- |
| `APP_URL`                    | `https://` and the domain                                 |
| `AUTH_SECRET`                | `openssl rand -base64 32`. Changing it signs everyone out |
| `DATABASE_URL`               | The private address, ending in `/travelkind`              |
| `DATABASE_ALLOW_UNENCRYPTED` | `true`: the database is on a private network              |
| `EMAIL_FROM`                 | A sender Postmark has verified                            |
| `SMTP_HOST`                  | `smtp.postmarkapp.com`                                    |
| `SMTP_USER`, `SMTP_PASSWORD` | The Postmark server token, in both                        |
| `SENTRY_DSN`                 | Optional                                                  |
| `MAX_ACTIVE_APPLICATIONS`    | Optional: the most applications a Volunteer has open      |

To keep uploaded files (placement images) in Cloudflare R2, set all of these, or
none: without them the app runs and takes no uploads. The buckets need the rules
in R2's dashboard: the private one lets the app's address upload to it (CORS),
and only the public one can be read by anyone.

| Name                                                 | Value                                                  |
| ---------------------------------------------------- | ------------------------------------------------------ |
| `STORAGE_PROVIDER`                                   | `r2`                                                   |
| `STORAGE_ENDPOINT`                                   | `https://<account-id>.r2.cloudflarestorage.com`        |
| `STORAGE_REGION`                                     | `auto`                                                 |
| `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY` | An R2 token that reads and writes objects in both      |
| `STORAGE_PRIVATE_BUCKET`, `STORAGE_PUBLIC_BUCKET`    | The two bucket names, which must differ                |
| `STORAGE_PUBLIC_BASE_URL`                            | The public bucket's custom domain, or `r2.dev` address |

Staging uses one database account for everything. Before production, give the app
an account of its own, which can't change or drop a table (docs/02 §4), by
setting three:

| Name                    | Value                                                    |
| ----------------------- | -------------------------------------------------------- |
| `OWNER_DATABASE_URL`    | The address with the account that owns the tables        |
| `APP_DATABASE_PASSWORD` | `openssl rand -hex 32`, once                             |
| `DATABASE_URL`          | The same address, as `travelkind_app` with that password |

The release step makes `travelkind_app` and, on every deploy, gives it the rows of
each table, so keep all three set. The owner needs the right to make roles. The
password is used when the account is first made: to change it, change it in the
database too (`ALTER ROLE travelkind_app PASSWORD '…'`). Roles belong to the whole
Postgres server, so databases on one server share the account and its password.

Staging emails whatever address is typed in. A new Postmark account may only
email some addresses until it is approved.

## Cloudflare

Simplest is a DNS record set to **DNS only**: Coolify's proxy gets the
certificate, and nothing else changes.

With Cloudflare's proxy on instead:

- set SSL/TLS mode to **Full (strict)**;
- set `CLIENT_ADDRESS_HEADER=cf-connecting-ip`, and let only Cloudflare reach the
  server, or a caller could write that header themselves;
- turn off Rocket Loader and Email Address Obfuscation, which add scripts the
  app's security policy refuses.
