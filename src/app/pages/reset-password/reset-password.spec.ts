import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import {
  ActivatedRoute,
  ParamMap,
  Router,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { ResetPassword } from './reset-password';
import { AuthService } from '../../services/account/auth.service';
import { AccountMenu } from '../../components/account-menu/account-menu';
import { AUTH_MESSAGES } from '../../../models/auth-messages';
import { GUEST_USER } from '../../../models/auth';

// a token like the one in the email, 64 hex characters
const TOKEN = 'ab12'.repeat(16);
// a password that passes every rule
const GOOD_PASSWORD = 'NewSecret1!';

// builds an error like the one HttpClient gives when the backend says no
function backendError(status: number, body: unknown) {
  return new HttpErrorResponse({ status, error: body });
}

describe('ResetPassword', () => {
  let fixture: ComponentFixture<ResetPassword>;
  let compiled: HTMLElement;
  // fake auth service so nothing gets sent to the backend, each test decides what it answers
  let auth: {
    resetPassword: ReturnType<typeof vi.fn>;
    isSignedIn: ReturnType<typeof signal<boolean>>;
    currentUser: ReturnType<typeof signal<typeof GUEST_USER>>;
  };
  let openSignIn: ReturnType<typeof vi.spyOn>; // the account menu's sign in popup
  let queryParamMap: BehaviorSubject<ParamMap>; // the url's ?token=, can change while the page is open

  // opens /reset-password with these query params
  async function openPage(queryParams: Record<string, string>) {
    auth = {
      resetPassword: vi.fn().mockResolvedValue(undefined),
      isSignedIn: signal(false),
      currentUser: signal(GUEST_USER),
    };
    queryParamMap = new BehaviorSubject(convertToParamMap(queryParams));
    openSignIn = vi.spyOn(AccountMenu.prototype, 'openSignIn').mockImplementation(() => undefined);

    await TestBed.configureTestingModule({
      imports: [ResetPassword],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPassword);
    compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  afterEach(() => openSignIn.mockRestore());

  // types into the input with that formControlName, like a user would
  async function type(field: string, value: string) {
    const input = compiled.querySelector<HTMLInputElement>(`input[formControlName="${field}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur')); // counts as having visited the field
    await fixture.whenStable();
  }

  // presses the submit button and waits for the backend (the fake one) to answer
  async function submit() {
    compiled.querySelector('form')!.dispatchEvent(new Event('submit'));
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  async function fillInGoodPassword() {
    await type('password', GOOD_PASSWORD);
    await type('confirmPassword', GOOD_PASSWORD);
  }

  function clickButton(text: string) {
    const buttons = Array.from(compiled.querySelectorAll('button'));
    buttons.find((button) => button.textContent?.trim() === text)!.click();
  }

  describe('with a link from the email', () => {
    beforeEach(() => openPage({ token: TOKEN }));

    it('should ask for the new password', () => {
      expect(compiled.querySelector('h1')?.textContent).toContain('Choose a new password');
      expect(compiled.querySelector('input[formControlName="password"]')).not.toBeNull();
    });

    it('should tick off each password rule as it is met', async () => {
      await type('password', 'abc');
      expect(compiled.querySelectorAll('.password-rules .rule-met').length).toBe(1); // lowercase
    });

    it("should not send anything when the passwords don't match", async () => {
      await type('password', GOOD_PASSWORD);
      await type('confirmPassword', 'Different1!');
      await submit();

      expect(compiled.textContent).toContain(AUTH_MESSAGES.passwordsDontMatch);
      expect(auth.resetPassword).not.toHaveBeenCalled();
    });

    it("should not send a password that doesn't meet the rules", async () => {
      await type('password', 'weak');
      await type('confirmPassword', 'weak');
      await submit();

      expect(compiled.textContent).toContain(AUTH_MESSAGES.passwordWeak);
      expect(auth.resetPassword).not.toHaveBeenCalled();
    });

    it('should change the password and offer to sign in', async () => {
      await fillInGoodPassword();
      await submit();

      expect(auth.resetPassword).toHaveBeenCalledWith(TOKEN, GOOD_PASSWORD);
      expect(compiled.querySelector('.form-notice')?.textContent).toContain(
        AUTH_MESSAGES.passwordResetDone,
      );
      expect(compiled.querySelector('form')).toBeNull();

      clickButton('Sign in');
      expect(openSignIn).toHaveBeenCalledWith('signIn');
    });

    it('should go to the home page once they sign in with the new password', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      await fillInGoodPassword();
      await submit();
      expect(navigate).not.toHaveBeenCalled(); // still waiting for them to sign in

      auth.isSignedIn.set(true); // signed in from the popup
      await fixture.whenStable();

      expect(navigate).toHaveBeenCalledWith(['/'], { replaceUrl: true });
    });

    it('should say the link expired and offer a new one when the backend turns the token away', async () => {
      auth.resetPassword.mockRejectedValue(
        backendError(400, { success: false, message: 'Reset link is invalid or has expired' }),
      );
      await fillInGoodPassword();
      await submit();

      expect(compiled.querySelector('.form-error')?.textContent).toContain(
        AUTH_MESSAGES.resetLinkInvalid,
      );
      clickButton('Send a new link');
      expect(openSignIn).toHaveBeenCalledWith('forgotPassword');
    });

    it("should show the backend's message under the password when it turns the password away", async () => {
      auth.resetPassword.mockRejectedValue(
        backendError(400, {
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'password', message: 'Password is too common' }],
        }),
      );
      await fillInGoodPassword();
      await submit();

      expect(compiled.textContent).toContain('Password is too common');
      expect(compiled.querySelector('form')).not.toBeNull(); // they can pick another one

      await type('password', 'Another1!');
      expect(compiled.textContent).not.toContain('Password is too common');
    });

    it('should keep the form when the server cannot be reached, so they can try again', async () => {
      auth.resetPassword.mockRejectedValue(backendError(0, null));
      await fillInGoodPassword();
      await submit();

      expect(compiled.querySelector('.form-error')?.textContent).toContain(
        AUTH_MESSAGES.serverUnreachable,
      );
      expect(compiled.querySelector('form')).not.toBeNull();
    });
  });

  it('should say the link is broken when it has no token', async () => {
    await openPage({});
    expect(compiled.querySelector('.form-error')?.textContent).toContain(
      AUTH_MESSAGES.resetLinkInvalid,
    );
    expect(compiled.querySelector('form')).toBeNull();
  });

  it('should say the link is broken when the token was cut short', async () => {
    await openPage({ token: TOKEN.slice(0, 40) });
    expect(compiled.querySelector('.form-error')?.textContent).toContain(
      AUTH_MESSAGES.resetLinkInvalid,
    );
    expect(auth.resetPassword).not.toHaveBeenCalled();
  });

  it('should say the link is broken when the token has letters a real one never has', async () => {
    await openPage({ token: 'z'.repeat(64) });
    expect(compiled.querySelector('.form-error')?.textContent).toContain(
      AUTH_MESSAGES.resetLinkInvalid,
    );
  });

  describe('common reset mistakes', () => {
    beforeEach(() => openPage({ token: TOKEN }));

    it('should only send once when the button is pressed twice', async () => {
      // the backend hasn't answered the first one yet
      auth.resetPassword.mockReturnValue(new Promise(() => undefined));
      await fillInGoodPassword();
      compiled.querySelector('form')!.dispatchEvent(new Event('submit'));
      compiled.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();

      expect(auth.resetPassword).toHaveBeenCalledTimes(1);
      expect(compiled.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(
        true,
      );
    });

    it('should treat a token the backend calls badly formed as a broken link', async () => {
      auth.resetPassword.mockRejectedValue(
        backendError(400, {
          success: false,
          message: 'Validation failed',
          errors: [{ field: 'token', message: 'token must be a hexadecimal number' }],
        }),
      );
      await fillInGoodPassword();
      await submit();

      expect(compiled.querySelector('.form-error')?.textContent).toContain(
        AUTH_MESSAGES.resetLinkInvalid,
      );
    });

    it('should keep the form and not call the link expired when the server breaks', async () => {
      auth.resetPassword.mockRejectedValue(
        backendError(500, { success: false, message: 'Internal server error' }),
      );
      await fillInGoodPassword();
      await submit();

      expect(compiled.querySelector('.form-error')?.textContent).toContain(
        AUTH_MESSAGES.unknownError,
      );
      expect(compiled.textContent).not.toContain(AUTH_MESSAGES.resetLinkInvalid);
      expect(compiled.querySelector('form')).not.toBeNull();
    });

    it('should not send a password over 72 bytes, which bcrypt would cut short', async () => {
      const long = 'Aa1!' + '😀'.repeat(18); // 4 + 72 bytes
      await type('password', long);
      await type('confirmPassword', long);
      await submit();

      expect(compiled.textContent).toContain(AUTH_MESSAGES.passwordTooLong);
      expect(auth.resetPassword).not.toHaveBeenCalled();
    });

    it('should notice when the first password is changed after the confirm box matched it', async () => {
      await fillInGoodPassword();
      await type('password', 'Changed1!');
      await submit();

      expect(compiled.textContent).toContain(AUTH_MESSAGES.passwordsDontMatch);
      expect(auth.resetPassword).not.toHaveBeenCalled();
    });

    it('should not go to the home page straight away for someone who was already signed in', async () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      auth.isSignedIn.set(true);
      // like the real service, resetting signs this browser out
      auth.resetPassword.mockImplementation(async () => auth.isSignedIn.set(false));
      await fillInGoodPassword();
      await submit();

      // they still need to sign in with the new password first
      expect(compiled.querySelector('.form-notice')?.textContent).toContain(
        AUTH_MESSAGES.passwordResetDone,
      );
      expect(navigate).not.toHaveBeenCalled();
    });

    it('should start over when a newer link is opened while the page is showing', async () => {
      auth.resetPassword.mockRejectedValue(
        backendError(400, { success: false, message: 'Reset link is invalid or has expired' }),
      );
      await fillInGoodPassword();
      await submit();
      expect(compiled.textContent).toContain(AUTH_MESSAGES.resetLinkInvalid);

      queryParamMap.next(convertToParamMap({ token: 'cd34'.repeat(16) }));
      await fixture.whenStable();

      expect(compiled.textContent).not.toContain(AUTH_MESSAGES.resetLinkInvalid);
      expect(compiled.querySelector('form')).not.toBeNull();
    });
  });
});
