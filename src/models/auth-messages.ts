import { API_MESSAGES } from './api-messages';

export const AUTH_MESSAGES = {
  emailRequired: 'Enter your email address.',
  emailInvalid: 'Enter an email address in the format name@example.com.',
  passwordRequired: 'Enter your password.',
  // the email or password is wrong (the backend doesn't say which, so nobody can check which emails have an account)
  invalidLogin: 'The email or password is incorrect. Check them and try again.',
  passwordWeak: "Your password doesn't meet all the rules below yet.",
  passwordTooLong: 'Use a shorter password, at most 72 characters (emojis count as more than one).',
  usernameRequired: 'Choose a username.',
  // hint under the username field and also shows as an error if the rules arent met
  usernameRules: 'Use 3 to 9 letters, numbers or underscores (_).',
  usernameReserved: "That username isn't available. Please choose a different one.",
  passwordsDontMatch:
    "The passwords don't match. Make sure to enter the same password in both fields.",

  // the password checklist on the create account form, each one turns green once it's met
  passwordRuleLength: 'At least 8 characters',
  passwordRuleUppercase: 'An uppercase letter',
  passwordRuleLowercase: 'A lowercase letter',
  passwordRuleNumber: 'A number',
  passwordRuleSymbol: 'A symbol, like ! or ?',

  // goes above form, for problems the backend reports
  accountTaken:
    'An account with that email or username already exists. Sign in instead, or use a different email or username.',
  checkFields: 'Some details need fixing. Check the messages below each field.',
  // the same as everywhere else in the app
  serverUnreachable: API_MESSAGES.serverUnreachable,
  unknownError: API_MESSAGES.unknownError,

  // in sign in form when the account was made but signing in straight after didnt work for whatever reason
  accountCreatedSignIn:
    "Your account was created but we couldn't sign you in. Enter your password to sign in.",

  // the forgot password form
  forgotPasswordIntro:
    "Enter your account's email and we'll send you a link to choose a new password.",
  // the same whether the email has an account or not, so nobody can use it to check who's signed up
  resetLinkSent:
    "If an account uses that email, we've sent it a link to reset your password. The link works for 30 minutes.",

  // the reset password page
  resetLinkInvalid:
    'This reset link has expired or was already used. Ask for a new link and use the newest email.',
  passwordResetDone: 'Your password has been changed. Sign in with your new password.',
} as const;
