# React + Vite
## Developer
**Harsha Prabandhakavi**  
[View My Portfolio](https://harsha-prabandhakavi-portfolio.vercel.app/)
This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## Contact Email

Contact messages are sent by the Vercel serverless function at `/api/contact` using the Resend Node.js SDK. The Resend API key is read only by the server and must not use a `VITE_` prefix.

1. Create a Resend API key and verify the recipient address in Resend. For initial testing, the default sender is `Portfolio Contact <onboarding@resend.dev>`, which Resend can send only to a verified recipient.
2. Copy `.env.example` to `.env.local` and add the real `RESEND_API_KEY`. Keep `.env.local` private and out of version control.
3. Run `npm run dev:vercel` from the repository root and open the local URL printed by Vercel. This script loads the root `.env.local` and starts Vercel Dev with `--local`; `api/contact.js` also loads that file when `NODE_ENV=development`, overriding CLI-provided values only in development. Vite's `npm run dev` alone does not serve the root `api/` functions. Bare `vercel dev` can also load the linked project's Development environment. On the first API request, check the server log for `Email configuration availability`; it reports booleans only.
4. In Vercel Project Settings, add `RESEND_API_KEY` and `CONTACT_TO_EMAIL` for the required deployment environments, then redeploy. For production sending to arbitrary recipients, verify a domain in Resend and set `CONTACT_FROM_EMAIL` to an address on that verified domain. `onboarding@resend.dev` is only a restricted testing sender.

The endpoint has a honeypot and a best-effort in-memory limit of five messages per IP per ten minutes. Vercel instances do not share that memory, and it resets when an instance restarts, so it is not reliable distributed rate limiting.

To test locally, start `npm run dev:vercel`, open the printed local URL, and submit the Contact form with the recipient's verified email configured as `CONTACT_TO_EMAIL`. The form sends JSON with `Content-Type: application/json`; direct test clients should send that header and must not send an `Expect` header. The endpoint returns Resend's sanitized rejection message and HTTP status if the provider rejects a message; check the browser's Network panel for the response status and body. Never use a `VITE_` variable for the API key.
