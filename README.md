# Firebase Realtime Dissertation Management System

This is a complete frontend project for a Firebase-based dissertation workflow platform. It supports student and supervisor accounts, realtime submission updates, comments, notifications, and optional file upload through Firebase Storage.

## Repository scope

This repository is intentionally code-only. It excludes the dissertation report, presentation script, viva notes, and submission-pack documents.

Copyright remains with Arya R Patel. See `LICENSE.txt` and `COPYRIGHT.md`.

## What this project includes

- Email/password sign in and registration
- Student dashboard for creating dissertation submissions
- Supervisor dashboard for reviewing submissions in realtime
- Comment and status update workflow
- Notification feed
- Optional file upload to Firebase Storage
- Firebase Realtime Database rules
- Firebase Storage rules
- Demo mode that works immediately even before you connect your own Firebase project

## Project files

- `index.html` - the app entry page
- `styles.css` - the visual design and detailed UI styling
- `main.js` - app logic for demo mode and live Firebase mode
- `firebase-config.js` - placeholder config file for public code sharing
- `firebase-config.local.js` - private local backup pattern for your real Firebase binding
- `database.rules.json` - Realtime Database security rules
- `storage.rules` - Cloud Storage security rules
- `firebase.json` - Firebase hosting and rules config
- `demo-database.json` - example import data for Firebase Realtime Database
- `run-local-server.ps1` - starts a local server
- `START_DEMO_APP.bat` - opens the app automatically in demo mode

## Quick start in demo mode

You can run the project immediately without creating anything online.

### Step 1

The fastest option is to double-click:

`START_DEMO_APP.bat`

Or open PowerShell in this folder and run:

```powershell
powershell -ExecutionPolicy Bypass -File .\run-local-server.ps1
```

### Step 2

Open this address in your browser:

`http://127.0.0.1:4173`

### Step 3

Use one of the demo accounts shown on the screen:

- Student account: `student@example.com` / `Student123!`
- Supervisor account: `supervisor@example.com` / `Supervisor123!`

You can also register your own demo accounts. If Firebase is not configured, the app stores demo data locally in the browser.

If the demo login stops working because the local browser data changed, click the `Reset demo accounts` button on the page and try again.

## Connect the app to a real Firebase project

### Step 1: Create a Firebase project

1. Open the Firebase console.
2. Create a new project.
3. Add a web app to the project.
4. Copy the Firebase config values.

## Step 2: Enable Authentication

1. In Firebase console, open `Authentication`.
2. Open `Sign-in method`.
3. Enable `Email/Password`.

## Step 3: Create Realtime Database

1. Open `Realtime Database`.
2. Create the database in locked mode.
3. Replace the rules with the contents of `database.rules.json`.

## Step 4: Enable Cloud Storage

1. Open `Storage`.
2. Create the default bucket.
3. Replace the rules with the contents of `storage.rules`.

## Step 5: Paste your Firebase config

Open `firebase-config.js` and replace every `REPLACE_WITH_...` value with your real Firebase config values from the console.

If you are setting the project up from this repository, copy:

`firebase-config.example.js`

to:

`firebase-config.js`

Then replace the placeholder values with your own Firebase project settings.

For privacy, the public repository uses placeholder values in `firebase-config.js`. Keep any live project binding in a local-only file such as `firebase-config.local.js`, which is excluded from version control.

## Step 6: Run the project locally

Run:

```powershell
powershell -ExecutionPolicy Bypass -File .\run-local-server.ps1
```

Then open:

`http://127.0.0.1:4173`

The app will automatically switch from demo mode to live Firebase mode when the config file is complete.

## Step 7: Create a supervisor account

There are two simple ways to do this.

### Option A: Register in the app

Use the register form and choose `Supervisor`.

This is easiest for demonstration, but it is not the most secure production approach.

### Option B: Create the account first, then change the role in Realtime Database

1. Register the user normally.
2. In Realtime Database, open `users/<uid>/role`.
3. Change the value to `supervisor`.

This is the better approach if you want more control over who becomes a supervisor.

## Step 8: Optional Firebase Hosting deployment

This is the step that makes the app work on other computers. `127.0.0.1` only works on the same computer that started the local server.

### Fastest option on this computer

1. Double-click `PUBLISH_PUBLIC_APP.bat`
2. Sign in when the Firebase browser login opens
3. Wait for deployment to finish
4. Share either:
   - `https://dissertation-system-2026.web.app`
   - `https://dissertation-system-2026.firebaseapp.com`

### PowerShell option

1. Run `INSTALL_FIREBASE_TOOLS.ps1`
2. Run `deploy-to-firebase-hosting.ps1`
3. Sign in when Firebase CLI opens the Google login page
4. Share either:
   - `https://dissertation-system-2026.web.app`
   - `https://dissertation-system-2026.firebaseapp.com`

### Manual steps

1. Install Firebase CLI.
2. Run `firebase login`.
3. Run `firebase use --add`.
4. Run `firebase deploy`.

The project already includes `firebase.json` and `.firebaserc`, so Hosting is preconfigured.

For public code sharing, `.firebaserc` is intentionally excluded from version control so the repository does not force a specific Firebase project binding.

## Better verification emails

The project now includes a branded verification page:

- `verify-email.html`

To use it:

1. Open Firebase Console.
2. Go to `Authentication` -> `Templates`.
3. Open `Email address verification`.
4. Click the pencil icon.
5. Click `Customize action URL`.
6. Set it to:

`https://dissertation-system-2026.web.app/verify-email.html`

This makes the verification link open your hosted project page instead of a generic default handler. For better inbox placement, also configure a custom domain or your own SMTP sender in Firebase Authentication.

## Security note

This project is designed to be practical and easy to demonstrate. The Realtime Database rules enforce account ownership, role-aware reading, and controlled write access. The Storage rules allow any authenticated user to read uploaded files, while only the owning student can upload files. If you want tighter file access in production, the best next step is to use admin-controlled custom claims.

## Suggested presentation flow

1. Start in student view.
2. Create a new dissertation submission.
3. Sign out.
4. Sign in as a supervisor.
5. Show that the submission appears immediately.
6. Update the submission status and add a comment.
7. Sign back in as the student.
8. Show the updated status and the new notification.

## If you want the project extended further

Possible next upgrades:

- Admin panel for assigning supervisors
- Stronger file access with custom claims
- Search and filtering for supervisors
- Dissertation milestone calendar
- Export to PDF summary report
