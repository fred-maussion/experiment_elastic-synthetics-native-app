import { test, expect } from '@playwright/test';
import { remote } from 'webdriverio';
import path from 'path';

test('Interact with ApiDemos app', async () => {
  const driver = await remote({
    port: 4723,
    path: '/',
    capabilities: {
      platformName: 'Android',
      'appium:deviceName': 'emulator-5554',
      'appium:automationName': 'UiAutomator2',
      'appium:app': path.resolve(__dirname, '../apidemos.apk'),
    },
  });

  // Interact with 'Accessibility' menu
  const accessibility = await driver.$('~Accessibility');
  await accessibility.click();

  // Click on 'Accessibility Node Provider'
  const nodeProvider = await driver.$('~Accessibility Node Provider');
  await nodeProvider.click();

  // Go back
  await driver.back();
  await driver.back();

  // Click on 'App' menu
  const appMenu = await driver.$('~App');
  await appMenu.click();

  await driver.deleteSession();
});
