import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { TranslateService } from '@ngx-translate/core';

import { TabsComponent } from './tabs.component';
import { provideTestTranslations } from '../../../core/testing/translate';

describe('TabsComponent', () => {
  let component: TabsComponent;
  let fixture: ComponentFixture<TabsComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [TabsComponent],
      providers: [...provideTestTranslations(), provideIonicAngular(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TabsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const labels = () =>
    Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('ion-label')).map((label) =>
      label.textContent?.trim(),
    );

  it('should name the tabs in Spanish', () => {
    expect(labels()).toEqual(['Inicio', 'Perfil', 'Información']);
  });

  it('should name the tabs in English', () => {
    TestBed.inject(TranslateService).use('en');
    fixture.detectChanges();

    expect(labels()).toEqual(['Home', 'Profile', 'Information']);
  });
});
