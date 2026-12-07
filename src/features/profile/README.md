# Profile

This feature manages the slug, display name, and avatar of each profile. The slug identifies the user's dashboard at `/u/[slug]`.

## How it works

- The Auth trigger makes a profile in the signup transaction. It normalizes the requested username to a slug of 1 to 28 characters. Signup rejects invalid or taken usernames. Existing profiles keep their slugs.
- When a session exists, Auth handlers call `ensureProfile` to read the stored slug. The function does not write a profile.
- Profile creation and deletion are unavailable to authenticated clients. Account editing keeps its existing owner policies. The migration refuses to proceed if an existing Auth user has no profile.
- Account updates normalize and validate the username, require a display name and report slug conflicts. Authenticated tRPC handlers supply the viewer's user ID.
- A public tRPC procedure calls `ProfileService.isUsernameAvailable`. The handler uses the privileged repository adapter and returns only a boolean.
- The dashboard page checks the viewer and redirects a mismatched URL slug to their own dashboard. Page authorization lives in the route.

## Main files

| File                                                                        | Responsibility                           |
| --------------------------------------------------------------------------- | ---------------------------------------- |
| [ProfileService.ts](services/ProfileService.ts)                             | Profile lookup and update rules.         |
| [ProfileRepository.ts](repositories/ProfileRepository.ts)                   | Reads and writes to `profiles`.          |
| [validUsername.ts](utils/validUsername.ts)                                  | Username normalization and format rules. |
| [AccountSettingsDialog.tsx](../../modules/layout/AccountSettingsDialog.tsx) | Profile editing UI.                      |

## Related docs

- [Architecture](../../../docs/ARCHITECTURE.md)
- [Auth](../auth/README.md)
- [Feature guide](../README.md)
