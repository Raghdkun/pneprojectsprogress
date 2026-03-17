# Database Switching (PostgreSQL / MySQL)

## Current Active Connection

This project is currently configured for PostgreSQL in `.env`:

- `DB_CONNECTION=pgsql`
- `DB_HOST=127.0.0.1`
- `DB_PORT=5432`
- `DB_DATABASE=ppp`
- `DB_USERNAME=raghd`

## PostgreSQL Setup

1. Ensure PostgreSQL is running on port `5432`.
2. Ensure database `ppp` exists.
3. Run:

```bash
php artisan config:clear
php artisan migrate --seed
```

## MySQL Setup

To switch to MySQL, update `.env` to:

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=ppp
DB_USERNAME=root
DB_PASSWORD=
```

Then run:

```bash
php artisan config:clear
php artisan migrate --seed
```

## One-off Connection Checks

```bash
DB_CONNECTION=pgsql DB_HOST=127.0.0.1 DB_PORT=5432 DB_DATABASE=ppp DB_USERNAME=raghd DB_PASSWORD= php artisan migrate:status
DB_CONNECTION=mysql DB_HOST=127.0.0.1 DB_PORT=3306 DB_DATABASE=ppp DB_USERNAME=root DB_PASSWORD= php artisan migrate:status
```
