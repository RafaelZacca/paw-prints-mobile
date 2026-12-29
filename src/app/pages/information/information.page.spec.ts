import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppLanguage } from '@shared/utils/app-language.utils';
import { provideTestTranslations } from '../../core/testing/translate';
import { InformationPage } from './information.page';

describe('InformationPage', () => {
  let component: InformationPage;
  let fixture: ComponentFixture<InformationPage>;

  const create = (lang: AppLanguage) => {
    TestBed.configureTestingModule({ providers: provideTestTranslations(lang) });
    fixture = TestBed.createComponent(InformationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  const text = (): string => fixture.nativeElement.textContent;
  const alt = (): string | null =>
    fixture.nativeElement.querySelector('.info-picture img').getAttribute('alt');

  it('should create', () => {
    create('es');

    expect(component).toBeTruthy();
  });

  it('should show the page in Spanish', () => {
    create('es');

    expect(text()).toContain('Información');
    expect(text()).toContain('Versión 0.1');
    expect(text()).toContain('Con PAW PRINTS te ayudamos');
    expect(alt()).toBe('Imagen de un estetoscopio');
  });

  it('should show the page in English', () => {
    create('en');

    expect(text()).toContain('Information');
    expect(text()).toContain('Version 0.1');
    expect(text()).toContain("PAW PRINTS helps you keep a record of your pets' medical history");
    expect(alt()).toBe('Stethoscope picture');
  });
});
