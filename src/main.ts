import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { bootstrapApplication } from '@angular/platform-browser';
import { registerAppIcons } from '@shared/utils/icon.utils';

import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

registerAppIcons();
// Spanish date formats; en-US is built in.
registerLocaleData(localeEs, 'es');

bootstrapApplication(AppComponent, appConfig);
