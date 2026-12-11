# Contact deletion repair — 2026-10-01

## Incident and cause

Bulk deletion of 11 selected contacts closed the confirmation dialog without deleting the contacts or displaying an error. Production logs at 23:11:27 and 23:11:35 UTC on deployment `240b5802-b834-4ef1-a027-5352e131501b` report PostgreSQL constraint `line_usage_log_recipient_id_fkey`.

Deleting a contact cascades to `campaign_recipients`. The optional `line_usage_log.recipient_id` reference used NO ACTION, so every contact associated with a usage record failed. Read-only diagnosis identified all 11 selected contacts and 13 related usage records.

## Correction

Migration `140_contact_delete_usage_history.sql` changes only that foreign key to ON DELETE SET NULL. Deleting a contact continues to use the existing authorized DELETE route. Usage records retain their status, timestamps, campaign and line; only the reference to a removed recipient becomes null.

The contacts screen now limits deletion to three requests at a time, displays failures in the confirmation dialog, removes successful items from selection, and retries only the failed IDs. It also reports network/session/permission errors and accepts an already absent contact on a retry. The confirmed selection is captured before execution, and a guard prevents duplicate submissions.

## Validation and production application

- Local PostgreSQL test reproduced the same FK failure before the migration, applied the migration twice, then deleted 11 fixtures through the actual route. All 12 usage records and messages were preserved; the 12th, unselected contact remained intact.
- UI tests cover partial success, retry targeting, complete network failure, authorization errors, non-JSON failures, duplicate IDs, bounded concurrency, and already absent contacts.
- Nine focused tests passed; production build and TypeScript passed.
- Migration committed on production at `2026-10-01T23:23:57.586Z`. The verified constraint uses ON DELETE SET NULL. All 113 usage records remained present.
- No real contacts were deleted as part of verification.

Deployment artifacts: `.local-tools/contacts-delete-20261001/`. The release snapshot starts from the latest production manifest and includes only this fix; unrelated workspace changes are not deployed.

Release deployment: `3b77b6e8-26c0-4f58-99bd-053185df32e9`, based on `ee012075-8772-4180-b0b6-025ea1a627a2`.

Post-deployment checks passed: Railway SUCCESS; page and contacts API HTTP 200; new deletion bundle served; all 11 originally selected contacts still present. Chrome verification selected a contact, opened the confirmation and cancelled successfully without deleting data.
