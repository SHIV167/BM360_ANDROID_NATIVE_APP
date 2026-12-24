# BM360 Facility Management - Android App

Native Android application for the BM360 Bharat Mandapam housekeeping and facility operations platform. Built with Expo + React Native + TypeScript.

![Expo](https://img.shields.io/badge/Expo-58-000000?style=for-the-badge&logo=expo)
![React Native](https://img.shields.io/badge/React_Native-0.88.1-61DAFB?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0.3-3178C6?style=for-the-badge&logo=typescript)

## Table of Contents

- [Features](#features)
- [Screens](#screens)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [Running the App](#running-the-app)
- [Building APK](#building-apk)
- [Project Structure](#project-structure)
- [API Integration](#api-integration)
- [Authentication](#authentication)
- [Permissions](#permissions)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Features

### Core Functionality
- **Splash Screen** — Custom BM360 branded splash screen with logo
- **Multi-Role Authentication** — Support for different user types
- **Role-Based Dashboards** — Different interfaces based on user role
- **Zone-Based Filtering** — Users see only data relevant to their assigned zones
- **Real-Time Sync** — Seamless integration with PostgreSQL database via API
- **Photo Uploads** — Camera and gallery integration for evidence and attendance
- **Push Notifications** — Zone-scoped alert system for updates
- **QR Code Scanning** — For attendance and verification
- **Network Status** — Offline detection and handling

### User Roles
- **Agency Manager/Supervisor/Field Staff** — Complaints management, attendance tracking, profile
- **ITPO Official** — Zone-scoped complaints, create new complaints
- **ITPO Administrator** — Officials directory management
- **Admin** — Full CRUD operations for complaints, agencies, staff, officials, zones, attendance, notifications

## Screens

### 1. Splash/Loading Screen
- Displays BM360 logo with branded background
- Shows loading categories: OPERATIONS, MAINTENANCE, HOUSEKEEPING
- Auto-transitions after 3 seconds

### 2. Login Screen
- Mobile OTP authentication (10-digit mobile + OTP `123456`)
- Admin/ITPO username-password login
- Form validation and error handling

### 3. Agency Dashboard
- View assigned complaints
- Mark attendance with GPS location
- Upload photos for complaint evidence
- View profile information

### 4. ITPO Official Dashboard
- View zone-scoped complaints
- Create new complaints
- Track complaint status

### 5. ITPO Administrator Dashboard
- Manage officials directory
- View and edit official information

### 6. Admin Dashboard
- **Complaints** — Full CRUD operations
- **Agencies** — Manage service agencies
- **Staff** — Manage field staff members
- **Officials** — Manage ITPO officials
- **Zones** — Define and manage operational zones
- **Attendance** — View and manage attendance records
- **Notifications** — Send zone-scoped notifications

## Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| **Expo SDK** | 58.1.1 | React Native framework |
| **React Native** | 0.88.1 | Mobile UI framework |
| **TypeScript** | 6.0.3 | Type safety |
| **Expo Router** | 58.0.34 | File-based navigation |
| **expo-secure-store** | 58.0.3 | Encrypted token storage |
| **expo-image-picker** | 58.0.10 | Camera and photo library |
| **expo-location** | 58.0.24 | GPS for attendance |
| **expo-notifications** | 58.1.11 | Push notifications |
| **expo-camera** | 58.0.14 | Camera access |
| **@expo/vector-icons** | 15.1.1 | Ionicons |
| **react-native-qrcode-svg** | 6.3.57 | QR code generation |
| **react-native-toast-message** | 2.5.2 | Toast notifications |

## Prerequisites

### Software Requirements
- **Node.js** 18.x or higher
- **npm** or **yarn** package manager
- **Git** for version control
- **Android Studio** (for building APK)
- **Java JDK** 17 or higher
- **Android SDK** (API level 37)

### Hardware Requirements
- Android device with Android 7.0 (API 24) or higher
- Minimum 2GB RAM
- 50MB free storage space

### Development Tools
- **Expo Go** app (for development testing)
- **Android Emulator** (optional)
- **Physical Android device** (recommended)

## Installation

### 1. Clone the Repository

```bash
git clone https://github.com/SHIV167/BM360_ANDROID_NATIVE_APP.git
cd BM360_ANDROID_NATIVE_APP
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment

The app uses the production API by default. For local development, you may need to update the API base URL in `app.json`:

```json
"extra": {
  "apiBase": "https://facility-management-housekeeping-d404.onrender.com"
}
```

## Configuration

### App Configuration (app.json)

Key configuration options:

```json
{
  "expo": {
    "name": "BM360 Facility Management",
    "slug": "bm360-facility",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/native-logo.jpg",
    "userInterfaceStyle": "light",
    "android": {
      "package": "com.bm360.facility",
      "adaptiveIcon": {
        "backgroundColor": "#0B3C4A",
        "foregroundImage": "./assets/native-logo.jpg"
      },
      "permissions": [
        "ACCESS_COARSE_LOCATION",
        "ACCESS_FINE_LOCATION"
      ]
    },
    "plugins": [
      "expo-router",
      "expo-secure-store",
      "expo-location",
      ["expo-splash-screen", {
        "backgroundColor": "#0B3C4A",
        "image": "./assets/native-logo.jpg",
        "imageWidth": 200
      }],
      "expo-status-bar",
      "expo-image-picker",
      "expo-local-authentication",
      ["expo-notifications", {
        "icon": "./assets/native-logo.jpg",
        "color": "#0B3C4A"
      }]
    ]
  }
}
```

### Android Permissions

The app requires the following permissions:
- **ACCESS_COARSE_LOCATION** — For approximate location (attendance)
- **ACCESS_FINE_LOCATION** — For precise GPS coordinates (attendance)

## Running the App

### Development Mode with Expo Go

1. Start the development server:
```bash
npx expo start
```

2. Scan the QR code with **Expo Go** app on your Android device

3. Or press `a` to run on Android Emulator

### Development Build (Recommended)

For a production-like experience with native modules:

```bash
# Generate native files
npx expo prebuild

# Run on Android
npx expo run:android
```

## Building APK

### Prerequisites for APK Build

1. Ensure you have the Android SDK installed
2. Set `JAVA_HOME` environment variable
3. Set `ANDROID_HOME` environment variable

### Build Process

#### Option 1: Using Gradle (Local Build)

```bash
# Generate native files
npx expo prebuild

# Navigate to android directory
cd android

# Clean previous builds
.\gradlew.bat clean

# Build release APK
.\gradlew.bat assembleRelease
```

The APK will be generated at:
```
android/app/build/outputs/apk/release/app-release.apk
```

#### Option 2: Using EAS Build (Cloud Build)

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Configure build (if needed)
eas build:configure

# Build APK
eas build --platform android --profile production
```

### Build Scripts

The project includes convenience scripts:

**build-apk.bat** (Windows):
```batch
@echo off
set JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-25.0.5.10002-hotspot
set ANDROID_HOME=C:\Users\Admin\AppData\Local\Android\Sdk
set PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%ANDROID_HOME%\emulator;%PATH%
cd android
gradlew.bat assembleRelease
cd ..
```

**build-apk.ps1** (PowerShell):
```powershell
$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-25.0.5.10002-hotspot"
$env:ANDROID_HOME = "C:\Users\Admin\AppData\Local\Android\Sdk"
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:PATH"
cd android
.\gradlew.bat assembleRelease
```

### Build Configuration

To build for specific architectures only (reduces build time), edit `android/gradle.properties`:

```properties
# Build only for arm64-v8a (most modern devices)
reactNativeArchitectures=arm64-v8a

# Or build for all architectures
reactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64
```

## Project Structure

```
BM360_ANDROID_NATIVE_APP/
├── app.json                  # Expo configuration
├── package.json              # Dependencies and scripts
├── tsconfig.json             # TypeScript configuration
├── .gitignore                # Git ignore rules
├── AGENTS.md                 # Project-specific agent rules
├── LICENSE                   # License file
├── README.md                 # This file
├── build-apk.bat             # Windows batch build script
├── build-apk.ps1             # PowerShell build script
├── eas.json                  # EAS build configuration
├── assets/                   # Static assets
│   ├── native-logo.jpg       # App icon and splash image
│   ├── bm360_logo.png        # Logo for screens
│   ├── loader-banner*.jpg    # Loading screen backgrounds
│   ├── login-banner.jpg      # Login screen background
│   ├── android-icon-*.png    # Android adaptive icons
│   └── ...
├── src/
│   ├── app/                  # Expo Router routes
│   │   ├── _layout.tsx       # Root layout with auth provider
│   │   ├── index.tsx         # Initial route (splash/redirect)
│   │   ├── login.tsx         # Login screen route
│   │   └── dashboard.tsx     # Dashboard route
│   ├── components/           # Reusable UI components
│   │   ├── DashboardShell.tsx  # Header + bottom navigation
│   │   ├── LoadingScreen.tsx   # Custom splash screen
│   │   ├── NetworkStatus.tsx   # Network status indicator
│   │   ├── QRScanner.tsx       # QR code scanner
│   │   └── ui.tsx               # UI components (cards, buttons, modals)
│   ├── lib/                  # Utilities and services
│   │   ├── api.ts            # HTTP client with bearer token
│   │   ├── auth.tsx          # Auth context and session management
│   │   ├── cache.ts          # Local caching utilities
│   │   ├── notifications.ts  # Push notification setup
│   │   ├── theme.ts          # Colors, spacing, typography
│   │   └── useServices.ts    # Custom hooks
│   └── screens/              # Dashboard screen implementations
│       ├── LoginScreen.tsx       # Login UI
│       ├── AgencyDashboard.tsx   # Agency user dashboard
│       ├── OfficialDashboard.tsx # ITPO official dashboard
│       ├── ItpoDashboard.tsx     # ITPO admin dashboard
│       └── AdminDashboard.tsx    # Full admin dashboard
└── android/                  # Generated native Android code (not in git)
    └── app/
        └── build/
            └── outputs/
                └── apk/
                    └── release/
                        └── app-release.apk  # Built APK
```

## API Integration

### Base URL

The app connects to the production API:

```
https://facility-management-housekeeping-d404.onrender.com
```

### API Client

The `src/lib/api.ts` file provides a configured HTTP client:

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

const apiBase = 'https://facility-management-housekeeping-d404.onrender.com';

export async function apiRequest(endpoint: string, options?: RequestInit) {
  const token = await AsyncStorage.getItem('auth_token');
  
  const response = await fetch(`${apiBase}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options?.headers,
    },
  });

  return response.json();
}
```

### Key API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/login` | POST | User authentication |
| `/api/auth/verify-otp` | POST | OTP verification |
| `/api/complaints` | GET/POST | Complaint CRUD |
| `/api/attendance` | POST | Mark attendance |
| `/api/notifications` | GET | Fetch notifications |
| `/api/users/profile` | GET | User profile |

## Authentication

### Mobile OTP Login

1. Enter 10-digit mobile number
2. Receive OTP (development: `123456`)
3. Verify OTP to login
4. Token stored securely in `expo-secure-store`

### Admin/ITPO Login

1. Enter username and password
2. Authenticate with backend
3. Receive JWT token
4. Token stored securely for subsequent requests

### Token Management

- Tokens are stored using `expo-secure-store` (encrypted)
- Tokens are sent as `Authorization: Bearer <token>` header
- Tokens are refreshed automatically on app launch
- Logout clears the token and redirects to login

## Permissions

### Required Permissions

| Permission | Purpose | When Requested |
|------------|---------|----------------|
| `ACCESS_FINE_LOCATION` | Precise GPS for attendance marking | When marking attendance |
| `ACCESS_COARSE_LOCATION` | Approximate location for attendance | When marking attendance |
| `CAMERA` | Photo capture for complaints | When uploading evidence |
| `READ_EXTERNAL_STORAGE` | Access photo gallery | When uploading evidence |
| `WRITE_EXTERNAL_STORAGE` | Save photos locally | When downloading evidence |

### Permission Handling

The app requests permissions at runtime when needed. Users can grant or deny permissions. Some features may not work without specific permissions.

## Troubleshooting

### Common Issues

#### "Unable to load script" Error

**Cause**: Metro bundler not running or cache issues

**Solution**:
```bash
# Clear Metro cache
npx expo start --clear

# Or clear cache manually
rm -rf node_modules/.cache
```

#### Build Fails with Path Length Error (Windows)

**Cause**: Windows path length limitation (260 characters)

**Solution**:
- Move project to shorter path (e.g., `C:\bm360`)
- Or enable long path support in Windows
- Use `C:\bm360` which is configured for this project

#### APK Build Fails

**Cause**: Missing Android SDK or Java issues

**Solution**:
```bash
# Check Android SDK
echo %ANDROID_HOME%

# Check Java
java -version

# Clean and rebuild
cd android
.\gradlew.bat clean
.\gradlew.bat assembleRelease
```

#### App Crashes on Startup

**Cause**: Native module mismatch or missing prebuild

**Solution**:
```bash
# Regenerate native files
npx expo prebuild --clean

# Rebuild
npx expo run:android
```

#### Login Issues

**Cause**: Incorrect API URL or network issues

**Solution**:
- Check `app.json` `extra.apiBase` value
- Verify backend is running
- Check network connectivity
- Check token storage in secure-store

### Development Issues

#### Hot Reloading Not Working

**Solution**:
```bash
# Shake device and select "Reload"
# Or press 'r' in terminal
```

#### Styles Not Updating

**Solution**:
```bash
# Clear Metro cache
npx expo start --clear
```

## Development

### Type Checking

```bash
npx tsc --noEmit
```

### Linting

```bash
npx expo lint
```

### Doctor (Check for Issues)

```bash
npx expo-doctor
```

### Fix Dependencies

```bash
npx expo install --fix
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Commit Guidelines

- Use clear, descriptive commit messages
- Follow conventional commit format:
  - `feat:` for new features
  - `fix:` for bug fixes
  - `docs:` for documentation
  - `style:` for formatting changes
  - `refactor:` for code refactoring
  - `test:` for adding tests
  - `chore:` for maintenance tasks

### Code Style

- Use TypeScript for type safety
- Follow existing code patterns
- Add comments for complex logic
- Use meaningful variable and function names

## License

This project is licensed under the terms specified in the [LICENSE](LICENSE) file.

## Support

For issues, questions, or contributions:
- Open an issue on GitHub
- Contact the development team
- Check the documentation at [Expo Docs](https://docs.expo.dev)

## Acknowledgments

- Built with [Expo](https://expo.dev)
- Uses [React Native](https://reactnative.dev)
- Icons by [Ionicons](https://ionicons.com)
- Backend API hosted on [Render](https://render.com)

---

**Note**: This app is part of the BM360 Facility Management ecosystem and shares the same PostgreSQL database with the web application. All API calls go through the Next.js backend — there is no direct database access from the mobile app.
