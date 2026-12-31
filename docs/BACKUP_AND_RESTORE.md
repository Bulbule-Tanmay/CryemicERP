# Backup and Restore Guide

## Policy
- Daily encrypted backups of the PostgreSQL database and `school-files` storage bucket must be stored **outside Supabase** (e.g., encrypted local archive or external object storage).
- **Never commit student data or `.sql`/`.dump` backups to Git.**

## Daily Database Backup (pg_dump + age/gpg)
1. Export database using your Supabase Postgres connection string (Session pooler / direct DB URL):
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-acl -f backup-$(date +%F).dump
   ```
2. Encrypt before storing off-site:
   ```bash
   gpg --symmetric --cipher-algo AES256 backup-$(date +%F).dump
   rm backup-$(date +%F).dump
   ```

## Restore Verification (Test Before Real Pilot Data)
1. Decrypt the backup:
   ```bash
   gpg --decrypt backup-YYYY-MM-DD.dump.gpg > restore.dump
   ```
2. Restore into a fresh test Supabase project:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl -d "$TARGET_DB_URL" restore.dump
   rm restore.dump
   ```
3. Verify row counts in `schools`, `students`, `issued_documents`, and run `npm test`.
