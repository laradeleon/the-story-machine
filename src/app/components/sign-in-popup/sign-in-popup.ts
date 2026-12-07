import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { AuthService, readApiError } from '../../services/account/auth.service';
import {
  checkPasswordRules,
  emailHasDomain,
  passwordNotTooLong,
  passwordsMatch,
  strongPassword,
} from '../../services/account/auth-validators';
import { AUTH_MESSAGES } from '../../../models/auth-messages';
import { GUEST_USER } from '../../../models/auth';
import { ModalDialog } from '../../directives/modal-dialog';

// usernames nobody can register with (for now just 'guest')
const RESERVED_USERNAMES = [GUEST_USER.username];

// fails for a reserved username
const notReservedUsername: ValidatorFn = (control) => {
  const username = control.value.trim().toLowerCase();
  if (RESERVED_USERNAMES.includes(username)) {
    return { reservedUsername: true };
  }
  return null;
};
// the forms the popup can show
export type AuthFormMode = 'signIn' | 'createAccount' | 'forgotPassword';

/**
 * SignInPopup
 *
 * Opened by the Profile button on the landing page, only shown to guests.
 * startMode picks which form shows first (Sign in or Create account in the menu)
 * Has three forms: sign in, create account, and forgot password (sends a reset link by email).
 * Links at the bottom switch between them.
 * Closes the same ways as the story preview: the x, esc, or clicking the background.
 */
@Component({
  imports: [ReactiveFormsModule, ModalDialog],
  selector: 'app-sign-in-popup',
  styleUrls: ['../../styles/auth-form.css', './sign-in-popup.css'],
  templateUrl: './sign-in-popup.html',
})
export class SignInPopup {
  startMode = input<AuthFormMode>('signIn'); // which form to show when the popup opens
  closed = output<void>(); // tells the landing page it was closed

  private auth = inject(AuthService);
  private modal = viewChild.required(ModalDialog); // the popup, opened by the appModal directive

  protected readonly messages = AUTH_MESSAGES; // shared error messages

  protected mode = linkedSignal(() => this.startMode()); // which form is showing

  protected signInForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, emailHasDomain],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  protected createAccountForm = new FormGroup(
    {
      email: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.email, emailHasDomain],
      }),
      // 3 to 9 characters, only letters, numbers and underscores, and not a reserved name
      username: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.pattern(/^[a-zA-Z0-9_]{3,9}$/),
          notReservedUsername,
        ],
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [strongPassword, passwordNotTooLong],
      }),
      confirmPassword: new FormControl('', { nonNullable: true }),
    },
    { validators: passwordsMatch },
  );

  // ticks each password rule off while you type
  private newPassword = toSignal(this.createAccountForm.controls.password.valueChanges, {
    initialValue: '',
  });
  protected passwordChecks = computed(() => checkPasswordRules(this.newPassword()));

  // the forgot password form, just the email to send the reset link to
  protected forgotPasswordForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, emailHasDomain],
    }),
  });
  protected resetLinkSent = signal(false); // swaps the forgot password form for the "check your email" note

  protected submitting = signal(false);
  protected errorMessage = signal<string | null>(null); // shown above the form
  protected noticeMessage = signal<string | null>(null); // note above the sign in form
  protected fieldErrors = signal<Record<string, string>>({}); // backend messages under each field

  constructor() {
    // once backend says a field is invalid and the user edits the field to fix it, don't show the error anymore
    for (const [field, control] of Object.entries(this.createAccountForm.controls)) {
      control.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.clearFieldError(field));
    }
  }

  // removes the backend message for one field once the user starts to edit what was causing the error
  private clearFieldError(field: string) {
    if (!(field in this.fieldErrors())) {
      return;
    }
    this.fieldErrors.update((errors) =>
      Object.fromEntries(Object.entries(errors).filter(([name]) => name !== field)),
    );
  }

  protected close() {
    this.modal().close(); // fires (closed), which tells the landing page
  }

  // swaps between the sign in and create account forms
  protected switchTo(mode: AuthFormMode) {
    this.mode.set(mode);
    this.resetLinkSent.set(false);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);
    this.fieldErrors.set({});
  }

  // from the sign in form, keeps the email they already typed so they don't type it twice
  protected forgotPassword() {
    this.forgotPasswordForm.setValue({ email: this.signInForm.controls.email.value });
    this.switchTo('forgotPassword');
  }

  // asks the backend to email a reset link
  protected async sendResetLink() {
    if (this.submitting()) {
      return; // already waiting for the backend
    }
    if (this.forgotPasswordForm.invalid) {
      this.forgotPasswordForm.markAllAsTouched(); // shows the messages under the email
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.auth.forgotPassword(this.forgotPasswordForm.controls.email.value);
      // the backend answers the same whether the email has an account or not,
      // so the note doesn't say which either
      this.resetLinkSent.set(true);
    } catch (error) {
      const { message, fieldErrors } = readApiError(error);
      this.errorMessage.set(Object.values(fieldErrors)[0] ?? message);
    } finally {
      this.submitting.set(false);
    }
  }

  protected async signIn() {
    if (this.submitting()) {
      return; // already waiting for the backend
    }
    if (this.signInForm.invalid) {
      this.signInForm.markAllAsTouched(); // shows the "required" messages
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.noticeMessage.set(null);
    try {
      const { email, password } = this.signInForm.getRawValue();
      await this.auth.login(email, password);
      this.close(); // signed in, nothing else to do in the popup
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        // wrong email or password, the backend gives the same answer whether the account exists or not
        this.errorMessage.set(AUTH_MESSAGES.invalidLogin);
      } else {
        // this form has no messages under its fields, so a field problem goes in the box at the top
        const { message, fieldErrors } = readApiError(error);
        this.errorMessage.set(Object.values(fieldErrors)[0] ?? message);
      }
      this.signInForm.controls.password.reset(); // so the wrong password isn't left in the box
    } finally {
      this.submitting.set(false);
    }
  }

  // makes the account, then signs straight in
  protected async createAccount() {
    if (this.submitting()) {
      return; // already waiting for the backend
    }
    if (this.createAccountForm.invalid) {
      this.createAccountForm.markAllAsTouched(); // shows the messages under each field
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.fieldErrors.set({});
    const { email, username, password } = this.createAccountForm.getRawValue();

    try {
      await this.auth.register({ email, username, password });
    } catch (error) {
      // the account wasn't made
      const { message, fieldErrors } = readApiError(error);
      this.errorMessage.set(message);
      this.fieldErrors.set(fieldErrors);
      this.submitting.set(false);
      return;
    }

    try {
      await this.auth.login(email, password);
      this.close(); // account made and signed in
    } catch {
      // if account was properly registered but autosign in failed
      // submitting this form again would only say it's taken
      // move to the sign in form with their email filled in so they just need their password
      this.switchTo('signIn');
      this.signInForm.setValue({ email, password: '' });
      this.noticeMessage.set(AUTH_MESSAGES.accountCreatedSignIn);
    } finally {
      this.submitting.set(false);
    }
  }
}
