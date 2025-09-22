# 🤖 Native Android App Testing with Playwright + Appium + Elasticsearch

This project demonstrates how to run **end-to-end tests** on a native Android app using:

- 🧪 [Playwright](https://playwright.dev/) as the test runner
- 📱 [Appium](https://appium.io/) to drive Android apps
- ⚙️ [WebdriverIO](https://webdriver.io/) to create Appium sessions
- 🧩 A test APK (`ApiDemos`) provided by the Appium project

![Mobile App testing](docs/experiment_elastic-synthetics-native-app-1.gif)

## ✅ Prerequisites

Ensure you have the following tools installed and configured on your machine:

### 1. Node.js and npm

Install from [https://nodejs.org/](https://nodejs.org/)

```bash
node -v
npm -v
```

### 2. Android Studio + Android SDK + Emulator

- Install Android Studio: [https://developer.android.com/studio](https://developer.android.com/studio)
- Create a virtual device (AVD) with a system image (e.g., Pixel 3a, API 34)
- Make sure the Android SDK is in your PATH (`$ANDROID_HOME`)

Test with:

```bash
emulator -list-avds
adb devices
```

### 3. ADB (Android Debug Bridge)

Should be installed with Android Studio (`$ANDROID_HOME/platform-tools/adb`)

Add to your path if necessary:

```bash
export PATH=$PATH:$HOME/Library/Android/sdk/platform-tools
```

### 4. Xcode (Optional for iOS)

Only required if you plan to run iOS tests later.

## 📦 Installation

```bash
npm init -y
npm install --save-dev @playwright/test appium webdriverio
npx appium driver install uiautomator2 xcuitest
```

### Optional: Install Appium Inspector plugin for server-side usage

```bash
npm install appium-inspector-plugin
npx appium plugin install --source=npm appium-inspector-plugin
```

⚠️ You also need to initialize TypeScript for this project:

```bash
npx tsc --init
```

## ⚙️ Environment Configuration

Before pushing test results to Elasticsearch, you must configure the `.env` file.

1. Copy the example template:

   ```bash
   cp .env_template .env
   ```

2. Edit `.env` and fill in the required values:

   ```bash
   ELASTIC_CLOUD_ID="your_cloud_id"
   ELASTIC_API_KEY="your_api_key"

   # Optional overrides:
   # ELASTIC_INDEX_NAME="my-other-index"
   # PLAYWRIGHT_RESULTS_PATH="../other_result_folder/results.json"
   ```

This file is used by the script that pushes Playwright results to Elasticsearch.

## 📥 Download Demo APK

This app will be used for testing:

```bash
wget https://github.com/appium/android-apidemos/releases/download/v3.1.0/ApiDemos-debug.apk -O apidemos.apk
```

## 🚀 Full Step-by-Step Test Flow (Android)

### 1️⃣ Start ADB server

```bash
adb start-server
adb devices
```

You should see:

```bash
List of devices attached
emulator-5554   device
```

### 2️⃣ Launch Android Emulator

```bash
emulator -avd Pixel_3a_API_34_extension_level_7_arm64-v8a
```

Replace the AVD name with the one listed in:

```bash
emulator -list-avds
```

### 3️⃣ Start Appium Server

```bash
npx appium
```

You should see:

```bash
[Appium] Appium REST http interface listener started on 0.0.0.0:4723
```

### 4️⃣ Run the Playwright Test

```bash
npx playwright test
```

The test will:

- Launch the emulator
- Install the APK
- Click through `ApiDemos` app menus

## 🧪 Sample Test Output

A successful run should show output like:

```bash
✓ tests/login.spec.ts:5:5 › Interact with ApiDemos app
```

You can view test results in HTML:

```bash
npx playwright show-report
```

## 🧰 Troubleshooting

- Emulator not showing in `adb devices` → Restart ADB / emulator
- Appium connection refused → Ensure Appium server is running
- App not launching → Check APK path, deviceName, and permissions

## 📊 Kibana Dashboards

Upon test completion, a `results.json` file is generated. You can push it to Elasticsearch using the included script.  
If you want to analyze the results within Kibana, you can import the dashboard located in this repository.

## 🕵️ Appium Inspector & Test Recording

> Note: If you want to use the Appium Inspector directly via the Appium server UI (e.g. through `http://localhost:4723/inspector`), you must install the `appium-inspector-plugin` as described in the installation section.

You can use **Appium Inspector** to visually inspect and record interactions with your Android app.

### 1️⃣ Install Appium Inspector

Download the official Appium Inspector from the GitHub releases:

👉 https://github.com/appium/appium-inspector/releases

Install it for your OS (macOS, Windows, or Linux).

### 2️⃣ Configure Appium Inspector (WebdriverIO Mode)

Once installed, open Appium Inspector and configure the session as follows:

- **Remote Host**: `127.0.0.1`
- **Remote Port**: `4723`
- **Remote Path**: `/`
- **Automation Name**: `UIAutomator2`
- **Platform Name**: `Android`
- **Device Name**: `emulator-5554` (or the name shown in `adb devices`)
- **App**: Absolute path to your downloaded `apidemos.apk`

Example capabilities JSON:

```json
{
  "platformName": "Android",
  "appium:deviceName": "emulator-5554",
  "appium:automationName": "UIAutomator2",
  "appium:app": "/absolute/path/to/apidemos.apk"
}
```

> Ensure that the emulator is running and the Appium server is started via `npx appium`.

Once configured, click **Start Session**. While being connected to the Appium server, you can now click on the '+' button to Tap over the mobile phone screen. Finally go to the recorder tab and select the "JS - WebdriverIO" output type and hit record button at the top and make your test scenario.

You can now inspect elements and use the **Recorder** tab to generate WebdriverIO-compatible test code.

![Appium Inspector](docs/experiment_elastic-synthetics-native-app-2.png)

### 3️⃣ Reuse the Recorded Code

Once you've recorded your test:

- Click **Code Editor > Copy to Clipboard**
- Save the code to a new `.spec.ts` file in the `tests/` folder of your project
- Adapt the test structure to match Playwright test runner expectations

You now have a full test case ready to be run, pushed to Elasticsearch, and analyzed via Kibana.

## 🧪 Running Tests and Pushing Results

To execute a full test run and push the results to Elasticsearch:

```bash
npm run test-and-push
```

This command does the following:

1. Runs Playwright tests via `playwright test`
2. Parses the resulting `results.json` file
3. Pushes it to your Elasticsearch index

### Other available scripts

- `npm run push-results`: Pushes the most recent test results to Elasticsearch without running new tests.
- `npm test`: Lunch the tests and output to json file without pushing to elasticsearch

## 🗂️ Import Dashboard

A prebuilt Kibana dashboard is included in this repository. To use it:

1. Open Kibana.
2. Navigate to **Stack Management > Saved Objects**.
3. Click **Import** and select the dashboard NDJSON file.
4. Choose "Playwright Tests Dashboard" and complete the import process.

This dashboard visualizes test results stored in the `playwright-tests` index.

![Kibana Dashboard](docs/experiment_elastic-synthetics-native-app-1.png)
