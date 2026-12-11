# Database migrations

SQL migrations are embedded in the backend and applied in numeric filename order during store startup.

- Keep the initial schema in `001_init.sql`.
- Add schema changes and one-time data changes in new numbered files. Do not edit a migration after it has shipped.
- `Store.ensureSchema` applies the base schema, runs legacy column compatibility checks, then applies later migrations. This order lets data migrations rely on columns added for older installations.
- Keep table creation and schema changes out of business repository files.

The `schema_migrations` table records applied versions. Migration statements should be safe to retry if a process stops before recording the version.
