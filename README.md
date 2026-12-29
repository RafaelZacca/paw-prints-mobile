# 🐾 Paw Prints App

[![CI](https://github.com/RafaelZacca/paw-prints-mobile/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/RafaelZacca/paw-prints-mobile/actions/workflows/ci.yml)

An **Ionic Angular** mobile and web application designed to manage pets and their medical history, powered by a clean and modern UI.

Built to work seamlessly across **iOS**, **Android**, and **web**.

Attempts to follow at a top level this [_Adobe XD design_](https://xd.adobe.com/view/b1f381db-0046-4f1c-7c9f-e217c8f3c015-c7c2/grid/) with some tweaks and modifications to simplify the development.

## ✨ Features

- 🔐 Google Authentication (OAuth2 + JWT)
- 🐶 Manage your pets (create, view details, medical records, images)
- 📸 Upload pet photos directly from the device (camera or gallery)
- 🏥 Add medical records (vaccines, surgeries, checkups), with an optional next dose date
- 📱 Responsive, mobile-first UI with Ionic components
- 🌐 Spanish or English UI, chosen from the device language
- 📦 Capacitor plugins for native device features
- 🧪 Integrated with the Paw Prints NestJS Backend API

## 📁 Project Structure

```
src/app/
├── pages/
│   ├── home/                # Home page (pet listing)
│   ├── pet-details/         # Pet details page
│   ├── pet-creation/        # Pet creation form
│   ├── create-medical-record/ # Add new medical record
│   ├── profile/             # User profile
│   └── info/                # Informational page
│
├── core/
│   ├── services/            # API services (user, pet, medical records)
│   ├── interceptors/        # Loading and Auth interceptors
│   ├── guards/              # Auth guards for routing
│   └── models/              # Typescript interfaces
│
├── shared/
│   ├── enums/               # Enums
│   ├── utils/               # Utility functions
│
└── assets/                  # Images, icons, etc.
    └── i18n/                # UI text: es.json and en.json
```

## 🚀 Setup

### 1. Clone the Repository

Clone the repository, then:

```bash
cd paw-prints-mobile
```

### 2. Install Dependencies

Use the Node version pinned in `.nvmrc` (e.g. via [nvm](https://github.com/nvm-sh/nvm)):

```bash
nvm use
npm ci           # installs the exact versions in package-lock.json
```

### 3. Configure Environment

Edit the placeholder values in `src/environments/environment.ts` (development) and `src/environments/environment.prod.ts` (used by `npm run build`):

```typescript
export const environment = {
  // Replace with your API URL
  apiUrl: 'https://develop.api.example.com',
  // Replace with your Google Client ID
  googleClientId: 'DEVELOPMENT_CLIENT_ID.apps.googleusercontent.com',
  production: false,
};
```

## 📱 Running the App

### 1. Serve in the Browser

```bash
npm start
```

> This serves the app at `http://localhost:4200` by default. With the [Ionic CLI](https://ionicframework.com/docs/cli) installed, `ionic serve` also works (port 8100).

### 2. Run on Android/iOS (Capacitor)

The iOS app targets **iOS 15.0 or later**. Its native dependencies use CocoaPods, pinned with Bundler: install the Ruby version from `.ruby-version` (e.g. via [rbenv](https://github.com/rbenv/rbenv)), then install the gems once:

```bash
rbenv install --skip-existing   # reads .ruby-version; no-op if already installed
bundle install                  # installs the CocoaPods version pinned in Gemfile.lock
```

Then build and sync. `npx cap sync` finds the `Gemfile` and runs `bundle exec pod install` for iOS:

```bash
npm run build
npx cap sync
npx cap open android
npx cap open ios
```

> To refresh only the iOS pods: `cd ios/App && bundle exec pod install`.

## 🐳 Run the web app with Docker

Run the web app in a container, with no Node or Ionic on your machine. The image is the production build served by nginx as a non-root user: content-hashed bundles are cached long-term, and everything else is revalidated on every use.

### Prerequisites

- Docker Desktop (or another engine, such as Colima) with Docker Compose v2
- [paw-prints-api](https://github.com/RafaelZacca/paw-prints-api) running first, as its README says. It serves `http://localhost:3000`, where the app sends its requests by default.

### Start

```bash
docker compose up -d --build
```

Then open http://localhost:4200.

```bash
docker compose ps            # the web service is "healthy"
docker compose logs -f web   # follow the web server logs
```

### Stop and rebuild

```bash
docker compose down           # stop and remove the container
docker compose up -d --build  # rebuild after pulling changes
```

### Settings

Set these in your shell or in a `.env` file next to `docker-compose.yml`:

| Variable   | Default                 | Description                                                                                                                                                                                                                                                                                      |
| ---------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `API_URL`  | `http://localhost:3000` | The URL your browser uses to reach the API. It's read when the container starts, so changing it only needs `docker compose up -d` (the container is recreated), not a rebuild. Only `http://` or `https://` URLs are accepted; anything else stops the container with an error naming `API_URL`. |
| `WEB_PORT` | `4200`                  | The host port of the web app, bound to `127.0.0.1`.                                                                                                                                                                                                                                              |

### Ports

- If you change `WEB_PORT`, set the API's `WEB_REDIRECT_URL` to the same port (for example `http://localhost:4300`) and recreate the API, or sign-in returns to the wrong address.
- `npm start` and the container both use port 4200, so stop one before starting the other.

### Google sign-in

Completing a real Google sign-in needs real Google OAuth credentials configured in the API (see its README). Without them you reach the login screen only.

## 🧪 Tests and CI

```bash
npx ng lint --max-warnings=0                                              # lint, check only
npx ng test --configuration=ci --browsers=ChromeHeadless --code-coverage  # unit tests, one headless run, with coverage
npm test                                                                  # unit tests in Chrome, re-run on every change
```

CI runs lint (no warnings allowed), the unit tests in headless Chrome with coverage and the production build on every pull request into `main` and on every push to `main`. A separate job builds the Docker image from the `Dockerfile` (the image is not pushed).

On a pull request, CI also checks out the base branch in the same run, measures its coverage with the same command and the pull request's `karma.conf.js`, and fails if line, statement, branch or function coverage drops by more than 0.1 percentage points ([`.github/scripts/coverage-compare.js`](.github/scripts/coverage-compare.js)). The check uses the exact counts, so its numbers can differ in the last decimal from Karma's own summary. On `main` it only prints the four numbers. Coverage counts the files the specs load: untested code added to them lowers the numbers, and a new file that no spec imports is not counted.

## 🔐 Authentication

The app uses Google OAuth for login.

- First time: User is redirected to Google Login
- Each sign-in sends a fresh random `nonce` (from the platform's secure random source) to `GET /auth/google`.
- The app only accepts a sign-in callback that returns that nonce, once, within 10 minutes of starting sign-in. Any other callback (forged, replayed or too old) stores nothing, keeps the current session and shows a short message.
- Needs a Paw Prints API that echoes the sign-in `nonce`; with an older API every sign-in is refused.
- Once authenticated: Token is stored securely (`Capacitor Preferences`)
- On start, a stored session is checked (expiry on the device, then `GET /users/me`): valid or unverifiable while offline opens the home tab; expired or rejected clears it and shows the login screen.
- Signed-in screens need a stored session that hasn't expired; without one the login screen opens.
- When the API answers 401 to any request, the session ends: the token is removed and the login screen opens with a short message.

All authenticated API calls automatically inject the JWT using an **Auth Interceptor**, which also ends the session on a 401.

## 🌐 Languages

The UI is in Spanish or English, chosen once when the app starts (a cold start, or a reload on the web). There is no language setting in the app.

1. The device's first preferred language decides: `es` or `es-*` gives Spanish, `en` or `en-*` gives English.
2. For any other language, the time zone decides: a zone of a Spanish-speaking country (the list is `SPANISH_TIME_ZONES` in [`app-language.utils.ts`](src/app/shared/utils/app-language.utils.ts)) gives Spanish.
3. Anything else gives English.

Dates follow the same language ("5 de marzo de 2026" or "March 5, 2026"), and so do the date pickers.

**Adding a string:** add the key to both [`src/assets/i18n/es.json`](src/assets/i18n/es.json) and [`en.json`](src/assets/i18n/en.json), then use it with the `translate` pipe in a template or `TranslateService.instant()` in code. A spec fails if a key is missing from either file, or if a pet type, gender or record type has no label.

**iOS permission prompts** (camera and photo library) are system texts, so iOS picks them from the device languages, not from the rule above: [`ios/App/App/es.lproj/InfoPlist.strings`](ios/App/App/es.lproj/InfoPlist.strings) for Spanish and `en.lproj` for English and every other language. A device that lists Spanish after another language gets the Spanish prompts.

## ⚙️ Core Technologies Used

- **Ionic Angular 7+**
- **Capacitor 5+**
- **RxJS 7+**
- **Prisma Backend API Integration**
- **JWT Auth & OAuth**

## 🧪 Development Highlights

- **Form Management**: Native Ionic inputs, custom design for Pet Creation
- **Image Handling**: Using Capacitor Camera API (with fallback to file upload for browsers)
- **Navigation**: Router + Tabs architecture
- **Loading Experience**: Global loading spinner via HTTP interceptor
- **Error Handling**: Basic console errors (expandable)

## 📦 API Endpoints Used

- `POST /auth/google`
- `GET /users/me`
- `GET /pets`
- `GET /pets/:id`
- `POST /pets`
- `POST /pet-images`
- `POST /medical-records`

> **Note:** All except `/auth/google` require JWT authentication.

## 🛤️ Future Improvements

- [ ] Add unit tests
- [ ] Profile editing (user image, name, more info)
- [ ] Pet editing (name, picture, age, more info)
- [ ] Medical records editing (title, images, more info)

## 🧑‍💻 Author

Developed by **Rafael Francisco Zacca Romano**

## 🐾 License

MIT
