# Agent artifacts

Project handoff documentation for **AJ Journal**, the private text, audio, and photo journal intended for your configured production domain.

| Document                                | Contents                                                             |
| --------------------------------------- | -------------------------------------------------------------------- |
| [Stack](STACK.md)                       | Technologies, responsibilities, and replacement boundaries           |
| [Working](WORKING.md)                   | Recording, processing, persistence, security, and recovery           |
| [Deployment](DEPLOYMENT.md)             | Environment setup, services, migrations, and Vercel deployment       |
| [Status](STATUS.md)                     | Implemented features, verified checks, pending work, and limitations |
| [Design direction](design-direction.md) | Interface conventions, navigation, composer, and sample preview      |
| [Development](DEVELOPMENT.md)           | Local commands, linting, tests, and maintenance conventions          |

These files describe the checked-in implementation. They do not prove that external services are configured or that the production domain is deployed. Keep this folder updated when behavior, infrastructure, or validation results change. Never put credentials, diary content, or private recording samples here.

## Ecosystem launcher

Cross-app architecture and integration instructions: [AJ launcher documentation](../../aj-app-launcher/agent-artifacts/README.md) (local workspace; remote repository creation pending). Local canonical source is the sibling aj-app-launcher/agent-artifacts directory. The public menu grants no application access.

## Native Android

[Native Android contracts and setup](native-android.md) describes the additive migration, browser authorization/PKCE, device revocation, app links, sync and WAV compatibility. Server source is prepared; no production migration or deployment was performed.


## Required loading and feedback states

Follow [Loading, placeholders and feedback](loading-states.md) for all new or changed UI: real pending states, contextual loaders, layout-preserving placeholders/skeletons, restrained shimmers where useful, explicit empty/error/retry states, accessibility and reduced motion. Never substitute sample content for private data or hide usable cached content during refresh.
