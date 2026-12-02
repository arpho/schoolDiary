import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LoginPage } from './login.page';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { Firestore } from '@angular/fire/firestore';
import { ToasterService } from 'src/app/shared/services/toaster.service';
import { AuthService } from 'src/app/shared/services/auth.service';
import { IonicModule } from '@ionic/angular';

describe('LoginPage', () => {
  let component: LoginPage;
  let fixture: ComponentFixture<LoginPage>;

  const toasterServiceMock = {
    presentToast: jasmine.createSpy('presentToast')
  };

  const authServiceMock = {
    signInWithEmailAndPassword: jasmine.createSpy('signInWithEmailAndPassword').and.returnValue(Promise.resolve({ user: { uid: '123' } }))
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), LoginPage],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: ToasterService, useValue: toasterServiceMock },
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
        { provide: Firestore, useValue: {} }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
