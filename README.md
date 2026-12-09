# NeedMate – Community Help Request App

**Helping Hands, Stronger Communities.**

NeedMate is a cross-platform mobile application developed using React Native, Expo, and TypeScript. It connects individuals who need assistance with community members willing to help—allowing users to post help requests, browse available requests, pick exact locations on a map, accept requests, and coordinate safely in real time.

## Project Overview & Objectives

### Overview
NeedMate provides a mobile-first platform for community mutual aid, where users can post everyday help requests (such as groceries, medicine, transport, education, household tasks, or other local needs) and receive real-time assistance from nearby community members.

### Objectives
- **Streamline Community Support:** Enable users to create, browse, edit, accept, and complete help requests with minimal friction.
- **Ensure Safe Coordination:** Protect participant privacy by restricting contact details and 1-to-1 chat access strictly to the request owner and accepted helper.
- **Provide Real-Time Communication:** Deliver instant messaging, image sharing, live location sharing, delivery/read receipts, and in-app notifications.
- **Demonstrate Full-Stack Mobile Architecture:** Combine Firebase Authentication, Cloud Firestore, authenticated Firestore REST API integration, Cloudinary media uploads, Google Maps, and React Context state management in a production-structured Expo Router app.

---

## Features

- **Firebase Authentication** – Register, login, and logout with email and password, backed by AsyncStorage session persistence.
- **Help Request CRUD** – Create, read, update, and delete help requests with title, description, category, needed date, and location coordinates.
- **Accept and Complete Requests** – Community members can accept open requests, and request owners can mark accepted requests as completed.
- **Google Maps Location Selection** – Interactive map picker (`react-native-maps` on native, fallback view on web) with GPS current-location detection, address search, and reverse geocoding.
- **Real-Time Chat** – 1-to-1 Firestore-backed real-time chat scoped to accepted/completed requests, including live location sharing and participant calling.
- **Chat Image Sharing** – Capture photos with the camera or select from the gallery (`expo-image-picker`) and share images in chat via Cloudinary.
- **Message Sent, Delivered, and Read Status** – Optimistic UI for instant message display with automatic **Sending → Sent → Delivered → Read** status updates and retry support for failed sends.
- **In-App Notifications** – Real-time notification feed and unread badge counts for accepted requests, completed requests, and new chat messages.
- **Profile Photo Upload (Cloudinary)** – Upload and update user profile photos via Cloudinary and synchronize them across Home, Explore, and Profile screens.
- **Change Password** – Secure password updates in the Profile screen using Firebase re-authentication (`EmailAuthProvider` + `reauthenticateWithCredential` + `updatePassword`).
- **Light and Dark Themes** – Automatic theme support (`useColorScheme`) with a unified Purple Gradient, White, and Warm Orange design system.

---

## Technologies Used

| Technology | Purpose |
|---|---|
| React Native (`0.88.1`) | Cross-platform mobile UI framework |
| Expo SDK 58 (`~58.1.1`) | Managed workflow, builds, and native APIs |
| TypeScript (`~6.0.3`) | Static type checking and maintainability |
| Expo Router (`~58.0.34`) | File-based navigation and routing |
| Firebase Authentication | User registration, login, session, and password updates |
| Cloud Firestore | Real-time NoSQL database and security rules |
| Firestore REST API | Authenticated `GET` and `POST` HTTP operations |
| React Context API | Global state (`AuthContext`, `NotificationContext`, `RequestContext`) |
| AsyncStorage | Local persistence for Firebase Auth sessions |
| Cloudinary (Unsigned Upload) | Free cloud image hosting for chat and profile photos |
| React Native Maps (`1.29.11`) | Interactive Google Maps location picker |
| Expo Location (`~58.0.24`) | GPS coordinates, permissions, and reverse geocoding |
| Expo Image Picker (`~58.0.10`) | Camera capture and gallery image selection |
| Expo Linear Gradient | Gradient headers, cards, and primary buttons |
| `@expo/vector-icons` | Cross-platform UI iconography |

---

## Project Structure

```text
needMate/
├── src/
│   ├── app/                  # Expo Router screens and navigation routes
│   │   ├── _layout.tsx       # Root Stack navigator & Context providers
│   │   ├── index.tsx         # Welcome / Splash screen
│   │   ├── login.tsx         # User login screen
│   │   ├── register.tsx      # User registration screen
│   │   ├── home.tsx          # Home dashboard & activity stats
│   │   ├── available-requests.tsx # Explore feed & category filters
│   │   ├── create-request.tsx     # Create help request screen
│   │   ├── edit-request.tsx       # Edit help request screen
│   │   ├── my-requests.tsx        # User's created requests
│   │   ├── accepted-requests.tsx  # Requests accepted by the user
│   │   ├── location-picker.tsx    # Interactive Google Maps picker
│   │   ├── contact-details.tsx    # Request & participant contact details
│   │   ├── chat.tsx               # Real-time 1-to-1 chat screen
│   │   ├── notifications.tsx      # In-app notifications screen
│   │   └── profile.tsx            # Profile, photo upload & Change Password
│   ├── components/           # Reusable UI components (UserAvatar, RequestCard, etc.)
│   ├── constants/            # Theme colors, typography, and request categories
│   ├── context/              # AuthContext, NotificationContext, RequestContext
│   ├── firebase/             # Firebase initialization (config.ts)
│   ├── hooks/                # Theme and color-scheme hooks
│   ├── services/             # authService, requestService, restApiService, contactChatService, notificationService
│   ├── types/                # TypeScript interfaces (user, request, chat, notification)
│   └── utils/                # Alert and location helper utilities
├── assets/                   # App icons, splash assets, and images
├── firestore.rules           # Cloud Firestore security rules
├── storage.rules             # Firebase Storage security rules
├── app.config.ts             # Dynamic Expo configuration (reads .env keys)
├── app.json                  # Base Expo app configuration
├── eas.json                  # EAS Build profiles (development, preview APK, production)
├── .env.example              # Environment variable template
├── package.json              # Dependencies and scripts
└── README.md
```

---

## Prerequisites

Before setting up and running the project, install:

- **Node.js** (LTS recommended)
- **npm** (included with Node.js)
- **Expo CLI** (via `npx expo` / `npx.cmd expo` on Windows)
- **Expo Go** (for quick mobile testing) or an **Android emulator / device**

---

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/ovindi2004/NeedMate-AMD-Project.git
```

### 2. Navigate to the Project Directory

```bash
cd NeedMate-AMD-Project
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Firebase & Deploy Firestore Security Rules

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** with the **Email/Password** sign-in provider.
3. Create a **Cloud Firestore** database.
4. Update `src/firebase/config.ts` with your Firebase project's web configuration values (do not commit private service account files).
5. Deploy the included `firestore.rules` so that user profiles, help requests, contact details, conversations, message delivery/read receipts, and notifications are properly authorized:
   - **Option A (Firebase Console):** Open **Firestore Database → Rules**, paste the contents of `firestore.rules`, and click **Publish**.
   - **Option B (Firebase CLI):**

     ```bash
     firebase deploy --only firestore:rules
     ```

### 5. Configure Cloudinary (Chat & Profile Image Uploads)

NeedMate uses **Cloudinary** unsigned uploads for chat photos and profile photos (no Firebase Storage Blaze billing required).

1. Create a free account on [Cloudinary](https://cloudinary.com/) and create an **unsigned upload preset**.
2. Copy `.env.example` to `.env`:

   ```bash
   cp .env.example .env
   ```

3. Set your Cloudinary values in `.env`:

   ```env
   EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloud_name
   EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET=your_unsigned_upload_preset
   ```

> **Note:** For EAS cloud builds, also configure `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` and `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` in your EAS Environment Variables for the `preview` / `production` environment.

### 6. Configure Google Maps API

`app.config.ts` reads Google Maps API keys from `.env` for native Android/iOS builds:

```env
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
# Optional platform-specific overrides:
# GOOGLE_MAPS_ANDROID_API_KEY=your_android_maps_api_key
# GOOGLE_MAPS_IOS_API_KEY=your_ios_maps_api_key
```

> **Security Reminder:** Never commit `.env`, API keys, passwords, or Firebase private credentials to GitHub. `.env` is already excluded in `.gitignore`.

---

## Running the Application

Start the Expo development server:

```bash
npx expo start
```

Run on Android:

```bash
npx expo start --android
```

Run on Web:

```bash
npx expo start --web
```

Typecheck the project:

```bash
npx tsc --noEmit
```

> **Windows PowerShell Note:** If PowerShell execution policies block `npx`, run `npx.cmd` instead (for example, `npx.cmd expo start` or `npx.cmd tsc --noEmit`).

---

## REST API Integration

In addition to real-time Firestore listeners, NeedMate integrates directly with the **Cloud Firestore REST API** (`https://firestore.googleapis.com/v1/projects/<projectId>/databases/(default)/documents`) in `src/services/restApiService.ts` using `fetch()` and Firebase Auth ID tokens (`Authorization: Bearer <idToken>`):

- **`GET /helpRequests?pageSize=100`** (`getHelpRequestsViaRest`) – Retrieves help requests via HTTP `GET` for the Explore / Available Requests feed and parses Firestore REST document fields into typed `HelpRequest` objects.
- **`POST /helpRequests`** (`createHelpRequestViaRest`) – Creates new help request documents via HTTP `POST` with structured Firestore REST field payloads (`stringValue`, `doubleValue`) from the Create Request screen.

---

## Android APK Build (EAS)

This project is configured with Expo Application Services (EAS) in `eas.json` (`preview` profile builds an installable Android `.apk`).

1. Install or run EAS CLI:

   ```bash
   npx eas-cli@latest login
   ```

2. Build the Android preview APK:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

3. Download and install the generated `.apk` from the EAS build link once the build completes.

---

## Screenshots

> Add screenshots of the running application below before final submission (e.g., stored in `assets/screenshots/`).

| Screen | Preview |
|---|---|
| Welcome & Login | `![Welcome Screen](assets/screenshots/welcome.png)` |
| Home Dashboard | `![Home Screen](assets/screenshots/home.png)` |
| Explore & Create Request | `![Explore Screen](assets/screenshots/explore.png)` |
| Location Picker (Map) | `![Location Picker](assets/screenshots/location-picker.png)` |
| Real-Time Chat & Statuses | `![Chat Screen](assets/screenshots/chat.png)` |
| Profile & Change Password | `![Profile Screen](assets/screenshots/profile.png)` |

---

## GitHub Repository

- [NeedMate – AMD Project](https://github.com/ovindi2004/NeedMate-AMD-Project)

---

## Academic Information

- **Programme:** Graduate Diploma in Software Engineering
- **Module:** ITS 2127 – Advanced Mobile Developer
- **Assignment:** Final Examination Assignment
- **Project:** NeedMate – Community Help Request App
- **Framework:** React Native (Expo SDK 58) & TypeScript

---

## Author

Developed by **Ovindi Jayawardena** as an academic project for **ITS 2127 – Advanced Mobile Developer**.
