# Auth

This feature handles sign-in, registration, password recovery, and viewer lookup. The [auth module](../../modules/README.md) contains the forms.

## How it works

- Browser handlers call Supabase Auth. Sign-in reads the user's profile. Registration reads it if a session exists. Otherwise, it reports that email confirmation is necessary.
- The database Auth trigger makes the profile. Sign-in only reads the profile and does not overwrite account settings.
- Password recovery sends an email, exchanges the returned code for a session and updates the password.
- A password change in the account settings first signs in with the current password. The shared demo account does not offer it.
- `getViewer` validates the server request with `auth.getUser()`. Pages and authenticated tRPC procedures use the viewer to control access.
- [proxy.ts](../../../proxy.ts) refreshes session cookies and supplies CSP headers. The `/u/[slug]` and `/p/[planId]` pages own their access checks.
- [AvatarMenu](../../modules/layout/AvatarMenu.tsx) handles sign-out.

## Main files

| File                                                                        | Responsibility                               |
| --------------------------------------------------------------------------- | -------------------------------------------- |
| [signInWithPassword.ts](handlers/signInWithPassword.ts)                     | Sign-in and profile resolution.              |
| [registerWithPassword.ts](handlers/registerWithPassword.ts)                 | Registration and email-confirmation outcome. |
| [exchangeResetPasswordSession.ts](handlers/exchangeResetPasswordSession.ts) | Recovery session exchange.                   |
| [session.ts](lib/session.ts)                                                | Server viewer lookup.                        |
| [redirect.ts](lib/redirect.ts)                                              | Local redirect validation and auth URLs.     |

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Profile](../profile/README.md)
- [Feature guide](../README.md)
