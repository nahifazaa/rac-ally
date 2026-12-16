# Institutional Ownership & Handover Guide — RAC Ally

This document ensures **RAC College** holds complete, independent ownership of all source code, data, authentication, storage, and hosting—without relying on any developer's personal servers or credentials.

## 1. Accounts Owned Exclusively by the College

| Asset | Institutional Owner Action |
| :--- | :--- |
| **GitHub Repository** | Transfer or fork repository into the college's official GitHub organization; enable branch protection on `main`. |
| **Supabase Organization & Project** | Create the Supabase organization under an official college institutional email (`it@` or `admin@`), not a student's personal Gmail. |
| **Database & Private Storage** | All tables (`profiles`, `academic_resources`, `book_donations`, `grievances`, `safety_reports`, etc.) and storage buckets (`vault-documents`, `commons-images`) live inside the college's Supabase project. |
| **Cloudflare Pages Hosting** | Connect the college GitHub repo to a Cloudflare account owned by the college; bind the institutional domain (e.g., `ally.rac.edu...`). |

## 2. Database Backup & Export Guidance

- Enable **Supabase Daily Automated Backups** (and Point-in-Time Recovery on Pro plans if required).
- Perform periodic logical exports (`pg_dump`) of PostgreSQL tables and sync private Storage buckets using the Supabase Management API / S3-compatible endpoint to institutional cold storage.
- Never export `safety_reports` or `grievances` to unencrypted personal laptops; keep exports restricted to designated welfare officers and IT custody.

## 3. Account & Role Administration Protocol

1. **Students & Faculty:** Provision accounts via Supabase Auth invite or institutional SSO/email verification. Never enable open public sign-up for privileged roles.
2. **Faculty Verification:** An authorized `admin` reviews faculty credentials and verifies them inside **Administration Portal → Profiles & Faculty** (backed by `user_roles` and `profiles.is_verified_faculty`).
3. **Designated Welfare Officers:** Only the Principal / Head of Institution should authorize adding a `welfare_officer` row in `public.user_roles`. General `admin` accounts are intentionally blocked by Row-Level Security from reading `public.safety_reports`.
4. **Support Contacts:** Keep **Important Contacts** accurate via **Administration Portal → Support Contacts** before launch so students never see unconfigured placeholders.

## 4. Pre-Launch Checklist

- [ ] Remove all competition demonstration fixtures (`is_demonstration = true`) before opening to students.
- [ ] Verify `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are set in Cloudflare Pages (and verify zero `service_role` keys exist in frontend code).
- [ ] Confirm server-side magic-byte inspection and malware scanning are active on `vault-documents` uploads.
- [ ] Test **Campus Login**, **Administration Login**, and **Welfare Officer Desk** access isolation with real accounts.
