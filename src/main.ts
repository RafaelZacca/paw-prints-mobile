import { bootstrapApplication } from '@angular/platform-browser';
import { registerAppIcons } from '@shared/utils/icon.utils';

import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

registerAppIcons();

bootstrapApplication(AppComponent, appConfig);
