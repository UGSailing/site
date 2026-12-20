This project is hosted on [ugentsailing.be](https://ugentsailing.be)

# Development

Follow these instructions for setting up a development environment.

> You don't need Discord credentials to work on the site.
> `pnpm run dev` turns on a dev login, which logs you in as a test user, and you can pick that user's roles on `/account`.
> See [Dev login](#dev-login).

## Tools

1. Install [asdf](https://asdf-vm.com/).
2. Add the required asdf plugins: `sh .asdf-plugins`.
3. Use these plugins to install the dependencies: `asdf install`.
4. Run `asdf reshim`.
5. Add `$HOME/.asdf/shims` to your `$PATH`.

## Environment variables

To run the code, first you need to fill out create the necessary environment variables.
Start with making a copy of the `example-dev.env.local` file and renaming it to `.env.local`.

Let's start easy, first create the auth_secret.
Next-auth has a cli tool for this:

```bash
pnpx auth secret --copy
```

Paste this value as `AUTH_SECRET`.

If you want to host this on your own website, edit `AUTH_URL`.
If you run in dev mode, this is set to <http://localhost:3000> and should work in this tutorial.

## Setting up postgres

### Using docker

If you have docker installed you can use the following command to spin up a basic postgres database:

```sh
docker compose -f docker-compose.dev.yml up -d
```

### Postgres on your system

If for some reason you don't want to use docker, you can follow these instructions.

If you haven't set up postgres yet, you can use the [tutorial](https://www.geeksforgeeks.org/postgresql/install-postgresql-on-windows/) from geeksforgeeks.

Next create a table for this project:

```psql
CREATE USER ugs_site WITH PASSWORD '*****';
CREATE DATABASE ugs_site WITH OWNER = ugs_site;
GRANT ALL PRIVILEGES ON DATABASE ugs_site TO ugs_site;
```

For development purposes, prisma allows to test migrations on a shadow database, configure a shadow database as well:

```psql
CREATE USER ugs_site WITH PASSWORD '*****';
CREATE DATABASE ugs_site WITH OWNER = ugs_site;
GRANT ALL PRIVILEGES ON DATABASE ugs_site TO ugs_site;
```

Now you can configure the `DATABASE_URL` and the `SHADOW_DATABASE_URL`.

## Dev login

The site normally logs in through Discord, and your roles come from your roles on the UGent Sailing Discord server.
Since this repo is public, we can't share the Discord app's credentials, so development uses a dev login instead.

`pnpm run dev` starts the server with `DEV_LOGIN=true`. With dev login on:

- Opening a page that needs a login (such as `/admin`) logs you in straight away as **Dev User** and sends you back to that page.
- `/login` shows an extra **Dev login (no Discord)** button.
- `/account` shows a **Dev roles** box. Tick the roles you want to test with and press **Save roles**. The change applies from the next page load, so you can quickly check what each role can and can't do.

The dev user starts without any roles, so give it `Web`, `Captain` or `Team` on `/account` to use the admin pages.

Dev login only works when `NODE_ENV` isn't `production` **and** `DEV_LOGIN=true`.
Production builds (`next build`/`next start`, and the production Docker image) always have it off, even if `DEV_LOGIN` is set by mistake.
Keep `DEV_LOGIN=false` in the production env file anyway.

You still need an `AUTH_SECRET` (see [Environment variables](#environment-variables)); Auth.js won't start without one.

The code lives in `src/lib/dev-login.ts`, `src/lib/dev-login-actions.ts` and `src/components/dev-role-picker.tsx`.

## Setting up discord

This step is optional for development: you only need it if you want to test the real Discord login.

Discord is the only authentication provider.
Go to [the discord developers portal](https://discord.com/developers/) and create a new app.
Fill in the name and press create.
Now choose oauth2 and copy the client ID, this is the `AUTH_DISCORD_ID`.

Reset the client secret and copy it to `AUTH_DISCORD_SECRET`.
Add the following url to the redirects: `http://localhost:3000/api/auth/callback/discord`.

Now the discord login should work.

## Finishing up

First time running you will need to install all packages.
Run the following:

```bash
pnpm install
```

Next run the migrations and setup the database:

```bash
pnpm run db:migrate
```

Now you are ready to run the development server:

```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

# Contribute

Found an error, want to edit some code, improve this project. Please open an issue, or fork and submit a pull request.

## Backend

The backend is written in zenstack.
The code is auto generated from the `models/schema.zmodel` file, using the `npm run db:generate` command.

An OpenAPI spec is also generated to `models/prisma/openapi.json`.

To create a new table and expose it in the API, simply edit `models/schema.zmodel`.

To create migrations for the database, you can use `pnpm run db:makemigrations`, you can find the newly created migration file in `models/prisma/migrations/`.
Check the migrations and if you are happy, run `pnpm run db:migrate` which will apply the migrations.

After running all that, your newly created model will be availble under `/api/model/rest/<model-name>`.

Zenstack automatically prevents users from reading, updating, creating an deleting entries.
In order to allow users to update/create entries, add the following code:
```zmodel
@@allow("create,update,delete", auth().roles?[role.name == "role-name"])
@@allow("read", true)
```

The role IDs are the IDs of the matching roles on the Discord server; a user's roles are synced from Discord every time they log in.
These are the roles the site knows about:

|         id          |  name   | Role on site                                                                  |
|---------------------|:-------:|-------------------------------------------------------------------------------|
| 1424126937290248302 | Web     | Admin: same as Captain, and can also read sessions (for the web team)         |
| 1424125799056806051 | Captain | Admin: can edit and delete everything, and manage users and their roles       |
| 1422579667914854440 | Team    | Team member: can create and edit events, news, board, partners and media      |
| 1442468154034094221 | Partner | Partner: can open the admin area, but has no pages of its own yet             |
| 1442980971505914056 | Penning | Not used by the site yet                                                      |

The roles are inserted by `models/prisma/migrations/20260928155304_rename_roles/migration.sql`.
In the frontend, the role groups used by admin pages (`ADMIN`, `TEAM`, `PARTNER`) are defined in `src/lib/auth-types.ts`.

The full Zenstack Documentation can be found [here](https://zenstack.dev/docs/the-complete-guide).

# Learn More

## Next.js

Next-js is used for the frontend rendering. Next-js also hosts the api, which is generated from the zenstack model.

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

## Zenstack

Zenstack is used to handle all database and backend related setup.

The Zenstack schema is used to create the necessary tables in the database. Zenstack limits crud operations to users which are allowed to perform the operation. Zenstack also allows to generate routes for all models.

- [Zenstack Documentation](https://zenstack.dev/docs/the-complete-guide)

## Auth.js

Nextauth is a flexible framework which implements authentication of users. It allows to handle multiple login systems simultaniously and provides interfaces to react and prisma (zenstack is built on top of prisma).

- [Auth.js Documentation](https://next-auth.js.org/getting-started/introduction)
