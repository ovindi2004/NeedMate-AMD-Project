# NeedMate – Community Help Request App

**Helping Hands, Stronger Communities.**

NeedMate is a cross-platform mobile application developed using React Native and Expo. It connects people who need help with community members who are willing to help.

Users can create help requests, explore available requests, accept requests, manage their own requests, and communicate with other users.

## Features

- **User Authentication** – Register, login, and logout using Firebase Authentication.
- **Create Help Requests** – Create requests with titles, descriptions, categories, and locations.
- **Browse Requests** – Explore help requests created by other users.
- **Request Management** – Create, read, update, and delete help requests.
- **Request Acceptance** – Allow community members to accept available requests.
- **Request Status Management** – Manage accepted and completed requests.
- **Real-time Chat** – Communicate with other users through the chat functionality.
- **Location Selection** – Select help request locations using Google Maps.
- **State Management** – Manage application data using React Context API.
- **REST API Integration** – Retrieve and create help requests using the Firestore REST API.
- **Light and Dark Themes** – Support different appearance preferences.

## Technologies Used

| Technology | Purpose |
|---|---|
| React Native | Mobile application development |
| Expo SDK 58 | Cross-platform development |
| TypeScript | Type-safe development |
| Expo Router | Application navigation |
| Firebase Authentication | User authentication |
| Cloud Firestore | Persistent data storage |
| Firebase SDK | Firebase integration |
| React Context API | Global state management |
| Firestore REST API | RESTful API integration |
| AsyncStorage | Authentication persistence |
| React Native Maps | Map integration |
| Expo Location | Location services |
| Expo Image Picker | Image selection |

## Project Structure

```text
needMate/
├── src/
│   ├── app/          # Application screens and routes
│   ├── components/   # Reusable UI components
│   ├── context/      # Global state management
│   ├── firebase/     # Firebase configuration
│   ├── services/     # API and application services
│   ├── types/        # TypeScript types
│   ├── constants/    # Application constants
│   └── hooks/        # Custom hooks
├── assets/           # Images, icons and other assets
├── app.config.ts     # Expo configuration
├── eas.json          # EAS Build configuration
├── package.json
└── README.md
```

## Prerequisites

Before running the project, install:

- Node.js
- npm
- Expo CLI (available through npx)
- Expo Go or an Android development environment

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

### 4. Configure Firebase

1. Create a Firebase project using the [Firebase Console](https://console.firebase.google.com/).
2. Enable Firebase Authentication and configure the required sign-in provider.
3. Create a Cloud Firestore database.
4. Configure appropriate Firestore security rules.
5. Add your Firebase project configuration to:

```text
src/firebase/config.ts
```

Replace the existing Firebase configuration values with the configuration from your own Firebase project.

### 5. Configure Google Maps (Optional)

Copy `.env.example` to `.env` and add your Google Maps API key if you want to use native Google Maps functionality.

```env
GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_API_KEY
```

Platform-specific keys can also be configured:

```env
GOOGLE_MAPS_ANDROID_API_KEY=YOUR_ANDROID_MAPS_API_KEY
GOOGLE_MAPS_IOS_API_KEY=YOUR_IOS_MAPS_API_KEY
```

Do not commit your `.env` file or private credentials to GitHub.

## Running the Application

Start the Expo development server:

```bash
npx expo start
```

Run on the web:

```bash
npx expo start --web
```

For Windows users, use `npx.cmd` if PowerShell execution policies prevent running npm scripts.

## Android APK Build

This project uses Expo Application Services (EAS) for Android builds.

Build an APK using the preview profile:

```bash
npx eas-cli build --platform android --profile preview
```

The generated APK can be downloaded from the EAS build page after the build is completed.

## REST API Integration

NeedMate integrates with the Cloud Firestore REST API to perform data operations.

Implemented REST API operations include:

- **GET** – Retrieve available help requests.
- **POST** – Create new help requests.

Firebase Authentication is used to obtain the authentication token for authorized API requests.

## GitHub Repository

[NeedMate – AMD Project](https://github.com/ovindi2004/NeedMate-AMD-Project)

## Academic Information

- **Programme:** Graduate Diploma in Software Engineering
- **Module:** ITS 2127 – Advanced Mobile Developer
- **Assignment:** Final Examination Assignment
- **Project:** NeedMate – Community Help Request App
- **Development Framework:** React Native Expo

## Author

Developed as an academic project for the Advanced Mobile Developer module.
