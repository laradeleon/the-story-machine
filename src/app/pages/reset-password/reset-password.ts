import { Component, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, readApiError } from '../../services/account/auth.service';
import {
  checkPasswordRules,
  passwordNotTooLong,
  passwordsMatch,
  strongPassword,
} from '../../services/account/auth-validators';
import { AccountMenu } from '../../components/account-menu/account-menu';
import { AUTH_MESSAGES } from '../../../models/auth-messages';

// the backend makes tokens from 32 random bytes, written as 64 hex characters
const TOKEN_FORMAT = /^[0-9a-f]{64}$/i;

// what the page is showing
// - form: choosing the new password
// - invalidLink: the link is broken, expired or already used
// - done: the password was changed
type ResetStatus = 'form' | 'invalidLink' | 'done';

/**
 * ResetPassword page
 *
 * The page at /reset-password?token=<token>, which the password reset email links to.
 * - asks for a new password twice, with the same rules as creating an account
 * - after it's changed, offers the sign in popup (every device is signed out by the backend),
 *   and goes to the home page once they've signed in
 * - if the link doesn't work, offers to send a new one
 */
@Component({
  imports: [ReactiveFormsModule, RouterLink, AccountMenu],
  selector: 'app-reset-password',
  styleUrls: ['../../styles/auth-form.css', './reset-password.css'],
  templateUrl: './reset-password.html',
})
export class ResetPassword {
  private auth = inject(AuthService);
  private router = inject(Router);

  protected readonly messages = AUTH_MESSAGES; // shared error messages

  // the token from the link in the email
  private token = toSignal(inject(ActivatedRoute).queryParamMap, { requireSync: true });

  // a link that's missing its token, or was cut short when copied, can't work
  private hasUsableToken = computed(() => TOKEN_FORMAT.test(this.token().get('token') ?? ''));

  // set once the backend has answered
  // starts over if a different link is opened while the page is still showing,
  // otherwise the new link would show the last one's "changed" or "expired" message
  private result = linkedSignal<string | null, ResetStatus | null>({
    source: () => this.token().get('token'),
    computation: () => null,
  });
  protected status = computed<ResetStatus>(
    () => this.result() ?? (this.hasUsableToken() ? 'form' : 'invalidLink'),
  );

  protected form = new FormGroup(
    {
      password: new FormControl('', {
        nonNullable: true,
        validators: [strongPassword, passwordNotTooLong],
      }),
      confirmPassword: new FormControl('', { nonNullable: true }),
    },
    { validators: passwordsMatch },
  );

  // ticks each password rule off while you type
  private newPassword = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  protected passwordChecks = computed(() => checkPasswordRules(this.newPassword()));

  protected submitting = signal(false);
  protected errorMessage = signal<string | null>(null); // shown above the form
  protected passwordError = signal<string | null>(null); // the backend's message under the password

  constructor() {
    // the backend's message goes away once the password is edited
    this.form.controls.password.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.passwordError.set(null));

    // signing in with the new password is the last step, so go to the home page
    // replaceUrl so the back button doesn't come back to the used link
    effect(() => {
      if (this.status() === 'done' && this.auth.isSignedIn()) {
        void this.router.navigate(['/'], { replaceUrl: true });
      }
    });
  }

  protected async resetPassword() {
    if (this.submitting()) {
      return; // already waiting for the backend
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched(); // shows the messages under each field
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.auth.resetPassword(this.token().get('token')!, this.form.controls.password.value);
      this.result.set('done');
    } catch (error) {
      const { message, fieldErrors } = readApiError(error);
      if (fieldErrors['password']) {
        // the backend didn't like the password itself
        this.errorMessage.set(message);
        this.passwordError.set(fieldErrors['password']);
      } else if (error instanceof HttpErrorResponse && error.status === 400) {
        // anything else it turns away is the link: expired, already used, or not a real token
        this.result.set('invalidLink');
      } else {
        this.errorMessage.set(message); // no connection or the server failing, they can try again
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
