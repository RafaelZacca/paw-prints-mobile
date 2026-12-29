// This file is required by karma.conf.js and loads recursively all the .spec and framework files

import 'zone.js/testing';
import { getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting
} from '@angular/platform-browser-dynamic/testing';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { registerAppIcons } from '@shared/utils/icon.utils';

// First, initialize the Angular testing environment.
getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

// Register the app's Ionicons as main.ts does. Unregistered icon names make <ion-icon> log
// warnings from its async load, which can reach Karma after the run is complete; Karma then
// re-arms its no-activity timer and reports a spurious "Disconnected" 30 s later.
registerAppIcons();

// Register the Spanish date formats as main.ts does, so specs can format dates in es.
registerLocaleData(localeEs, 'es');
