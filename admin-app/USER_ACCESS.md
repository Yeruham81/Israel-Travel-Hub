# Users & access

The four existing fixed roles remain. Multiple owners are supported with equal permissions; only active owners who have changed their temporary password can manage accounts. The initial owner and existing credentials remain unchanged. The user intends to maintain two owner accounts; additional roles are optional, not mandatory or automatically created. New accounts default to Viewer in the form so full ownership must be selected explicitly.

## Deployment and migration

Before deployment, back up the production database using the existing Hostinger backup mechanism. The explicitly approved isolated admin deployment copies and runs `private-admin/bin/migrate-user-access.php` with /usr/bin/php before replacing PHP code if an existing private config is present. This is an additive, idempotent migration of admin_users (five nullable/defaulted columns, no new tables, no existing passwords changed). The old application remains compatible with the added columns. Migration failure stops the upload; no credentials are printed. Fresh installations get the same schema from schema.sql. Do not remove the new columns as part of a code rollback. No public signup.

## Account lifecycle

Create an individual account with username, optional full name/email, fixed role and confirmed temporary password. Generate password uses browser cryptographic randomness only after a click; email is contact metadata, not a login or delivery mechanism. New/reset accounts must set a different password before any module, export or administrative POST is accessible; logout remains available. Existing bcrypt credentials keep working. New passwords are 14–72 bytes (ASCII recommended), stored with bcrypt; neither passwords nor session tokens are logged. All authenticated roles have Change password. No extra reauthentication, MFA or recovery codes. Changing one's password retains the current session and revokes other sessions. Owners may reset other accounts and revoke all sessions by incrementing auth_version; self-revocation signs the owner out. No device-level active session enumeration.

Account mutations lock account rows and revalidate actor authorization. Self demotion, self disabling and self deletion are prohibited; the last active owner cannot be disabled or demoted. Delete archives the identity, disables login, invalidates sessions, replaces password hash and clears optional profile data; username and audit references remain reserved. Owners can view archived accounts via filter. Activity shows latest 50 user-related events including known-account failed logins, but does not enumerate unknown usernames, raw IPs or passwords. Date displays use Israel time. Existing audit history before this change is not reconstructed.

## Acceptance

CI uses a disposable MySQL database and independent browser-style sessions. Verify creation of Owner and Administrator, forced change and blocked bypasses, own password change, reset, disable, session revocation, duplicate rejection, archive, role boundaries and owner protection. After approved merge and deployment, verify the migration output and sign in with the existing owner, then create the second real owner in Users & access and test in a separate browser session before signing out of the first. No production account is created by code deployment. No additional cron jobs or credentials are required.
