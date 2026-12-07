import { ValidatorFn, Validators } from '@angular/forms';
import { AUTH_MESSAGES } from '../../../models/auth-messages';

// checks shared by the create account form and the reset password page,
// so both follow the same rules as the backend

// the symbols the backend accepts
const PASSWORD_SYMBOLS = /[-#!$@£%^&*()_+|~=`{}[\]:";'<>?,./\\ ]/;

// the same password rules the backend checks, shown as a checklist while you type
export const PASSWORD_RULES = [
  { label: AUTH_MESSAGES.passwordRuleLength, test: (password: string) => password.length >= 8 },
  {
    label: AUTH_MESSAGES.passwordRuleUppercase,
    test: (password: string) => /[A-Z]/.test(password),
  },
  {
    label: AUTH_MESSAGES.passwordRuleLowercase,
    test: (password: string) => /[a-z]/.test(password),
  },
  { label: AUTH_MESSAGES.passwordRuleNumber, test: (password: string) => /\d/.test(password) },
  {
    label: AUTH_MESSAGES.passwordRuleSymbol,
    test: (password: string) => PASSWORD_SYMBOLS.test(password),
  },
];

// ticks each rule off for the password typed so far
export function checkPasswordRules(password: string) {
  return PASSWORD_RULES.map((rule) => ({ label: rule.label, met: rule.test(password) }));
}

// the backend saves passwords with bcrypt, which only reads the first 72 bytes
// most characters are 1 byte, but emojis and accented letters take more
const MAX_PASSWORD_BYTES = 72;
export const passwordNotTooLong: ValidatorFn = (control) =>
  new TextEncoder().encode(control.value).length <= MAX_PASSWORD_BYTES
    ? null
    : { passwordTooLong: true };

// fails until the password passes every rule above
export const strongPassword: ValidatorFn = (control) =>
  PASSWORD_RULES.every((rule) => rule.test(control.value)) ? null : { weakPassword: true };

// Angular's email check allows "ada@localhost", but the backend needs a dot after the @ (like .com)
export const emailHasDomain = Validators.pattern(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);

// fails when the two password boxes are different (goes on the form, not one field)
export const passwordsMatch: ValidatorFn = (form) =>
  form.get('password')?.value === form.get('confirmPassword')?.value
    ? null
    : { passwordsDontMatch: true };
