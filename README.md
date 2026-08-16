# Civil Class Hub

A comprehensive hub for civil engineering students to manage courses, semester resources, assignments, and policies. It provides features to sync data locally, download resources in bulk or individually, and ensure updates across the web, Android, and Desktop platforms.

## Features
- **Profile Management**: Maintain student info and settings.
- **Resource Repository**: Browse and download files (PDFs, PPTs, etc.) organized by course/module.
- **Offline & Sync**: Uses local storage (Supabase local DB equivalents or cached files) for offline resilience.
- **Cross-platform**: Built as a PWA and wrapped with Capacitor for Android, and Electron for Windows.

## Scripts
- \`npm run dev\` - Starts Vite development server.
- \`npm run build\` - Builds the web application into \`dist/\`.
- \`npm run electron:build\` - Builds the Windows desktop app via Electron Builder.
- \`npm run generate-assets\` - Generates standard Android icons/splash screens using capacitor-assets.

## Environment Variables
Create a \`.env\` file in the root using \`.env.example\` as a guide:
- \`VITE_SUPABASE_URL\` - Your Supabase project URL
- \`VITE_SUPABASE_ANON_KEY\` - Your Supabase anonymous key

### Handling Secrets
To avoid exposing sensitive environment variables:
1. Ensure \`.env\` is listed in your \`.gitignore\`.
2. Do not commit actual keys.
3. For deployment (e.g. Vercel, Netlify), add the variables into their Environment Variables settings on their respective dashboards.

## Project Structure
- \`src/\`, \`components/\`, \`pages/\`: UI Code (React / Tailwind).
- \`sql/\`: Helper scripts for Supabase schema and functions.
- \`electron/\`: Contains the main process script for the desktop app.
- \`android/\`: Capacitor generated Android project.
## Routing
The application conditionally uses `BrowserRouter` on the web to avoid hash routing (which can mess with some analytics or tracking), but automatically switches to `HashRouter` when running in Capacitor (Android) or Electron (Windows) to allow correct local file resolving.

## Build Instructions

For detailed instructions on how to compile this application for Android (APK) and Windows (EXE), please refer to the [Build Instructions](BUILD_INSTRUCTIONS.md) document.

To run the electron desktop app in development mode, run:
```bash
npm run electron:dev
```
