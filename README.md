# React + TypeScript + Vite update 02032026

## Login and management routes

User pages are grouped by feature in `src/pages/User/Attendance`, `src/pages/User/Report`, and `src/pages/User/Management`. Checkpoint and patrol-area pages belong to Attendance because they lead into check-in/out, while the existing work-assignment form lives in Management. Admin management pages live in `src/pages/Admin/Management`; `AdminLogin.tsx` and `AdminMenu.tsx` stay at the Admin root. The User landing menu is `UserMenu.tsx`. Each page and matching stylesheet uses a `User` or `Admin` prefix (for example, `UserPatrolReport.tsx` and `UserPatrolReport.module.css`). `UserLogin.tsx` and `AdminLogin.tsx` share the form in `src/components/AuthLoginForm.tsx`.

- `/login` (or `/`): employee login and personal ESS menu.
- `/admin/login`: separate Admin/Super Admin login; successful login opens the compact Admin menu at `/admin`. Each menu item opens its own `/admin/...` page rather than a dashboard panel.
- `/workspace/login`: HR or Supervisor login route; `/workspace` shows no management data until scoped permissions are implemented.

`src/route.tsx` chooses the login page for each area. Route names, URL paths, and refresh restoration live in `src/routeConfig.ts`; add new pages there and render them from `src/App.tsx`.

Shared controls can stay at the root of `src/components`; shared dialogs live in `src/components/Modal` and `src/components/Popup`. Attendance, Management, and Report dialogs live in their feature folders. `BackButton.tsx` uses its own CSS module, while `src/index.css` holds only global tokens, reset, and base layout rules; shared attendance styles live in `src/pages/User/Attendance/AttendanceShared.css`.

Frontend types are grouped in `src/types/admin` and `src/types/users`. `src/store/store.ts` composes the Auth and Admin workspace slices in the single `src/store/Slice` folder. Login state remains shared by both areas so switching menus does not create a second session.

Admin record pages read employees, policies, policy assignments, authorities, and action definitions from `/api/admin/workspace` using the signed login token. Management lists support search, status filtering, and 25-row pagination. The employee page summarizes ready face profiles from `/api/face-profiles`; if that request fails, it shows an error instead of treating employees as unregistered. Shift and face-profile lists load all API batches before client-side search and pagination, rather than stopping at the first 100 rows. Shift changes use the existing shift editor and require an Admin token. Record pages remain read-only because their write APIs and approval rules are not implemented. Menu visibility is not permission enforcement. The current development database has no HR/Supervisor roles and all policy assignments are suspended.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
