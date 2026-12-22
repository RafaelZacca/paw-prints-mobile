import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  ToastController,
  provideIonicAngular,
} from '@ionic/angular/standalone';

@Component({
  standalone: true,
  imports: [
    IonBackButton,
    IonButton,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonLabel,
    IonSegment,
    IonSegmentButton,
  ],
  template: `
    <ion-button mode="md">Nuevo registro</ion-button>
    <ion-back-button mode="md" text="Atrás" defaultHref="/"></ion-back-button>
    <ion-segment mode="md" value="a">
      <ion-segment-button value="a" mode="md"><ion-label>Vacuna</ion-label></ion-segment-button>
    </ion-segment>
    <ion-item-sliding>
      <ion-item-options>
        <ion-item-option mode="md">Borrar</ion-item-option>
      </ion-item-options>
    </ion-item-sliding>
  `,
})
class ButtonsHostComponent {}

// Ionic's Material (md) styles uppercase button text; src/global.scss turns that off so labels
// read exactly as written. These checks run against Ionic's real md stylesheets.
describe('Global button text case', () => {
  let toastController: ToastController;
  let alertController: AlertController;
  let overlays: (HTMLIonToastElement | HTMLIonAlertElement)[];

  // Waits until the component has rendered its native button inside its shadow root.
  const nativeButton = async (host: HTMLElement, tag: string) => {
    await customElements.whenDefined(tag);
    const el = host.querySelector(tag) as HTMLElement;
    let native = el.shadowRoot?.querySelector('.button-native');
    for (let i = 0; !native && i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      native = el.shadowRoot?.querySelector('.button-native');
    }
    return { el, native };
  };

  const textTransform = (el: Element | null | undefined): string => {
    expect(el).withContext('element rendered').toBeTruthy();
    return el ? getComputedStyle(el).textTransform : '';
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ButtonsHostComponent],
      providers: [provideIonicAngular(), provideRouter([])],
    });
    toastController = TestBed.inject(ToastController);
    alertController = TestBed.inject(AlertController);
    overlays = [];
  });

  afterEach(async () => {
    for (const overlay of overlays) {
      await overlay.dismiss();
    }
  });

  ['ion-button', 'ion-back-button', 'ion-segment-button', 'ion-item-option'].forEach((tag) => {
    it(`should show ${tag} text as written in md mode`, async () => {
      const fixture = TestBed.createComponent(ButtonsHostComponent);
      fixture.detectChanges();
      const { el, native } = await nativeButton(fixture.nativeElement, tag);

      expect(el.classList.contains('md')).withContext('md styles applied').toBeTrue();
      expect(textTransform(native)).toBe('none');
      fixture.destroy();
    });
  });

  it('should show toast button text as written in md mode', async () => {
    const toast = await toastController.create({
      message: 'No pudimos guardar el registro.',
      mode: 'md',
      animated: false,
      buttons: [{ text: 'Reintentar' }],
    });
    overlays.push(toast);
    await toast.present();

    expect(toast.classList.contains('md')).withContext('md styles applied').toBeTrue();
    expect(textTransform(toast.shadowRoot?.querySelector('[part~="button"]'))).toBe('none');
  });

  it('should show alert button text as written in md mode', async () => {
    const alert = await alertController.create({
      message: '¿Borrar el registro?',
      mode: 'md',
      animated: false,
      buttons: [{ text: 'Reintentar' }],
    });
    overlays.push(alert);
    await alert.present();

    expect(alert.classList.contains('md')).withContext('md styles applied').toBeTrue();
    expect(textTransform(alert.querySelector('.alert-button'))).toBe('none');
  });
});
