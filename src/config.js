// Where the "Get early access" email goes.
//
// The site is static (GitHub Pages), so the form posts to FormSubmit (formsubmit.co), a free
// form-to-email service: each sign-up arrives in WAITLIST_INBOX as an email whose reply-to is
// the visitor's address and whose message reads "I want to be beta tester".
//
// One-time setup: the first sign-up makes FormSubmit email WAITLIST_INBOX a confirmation link.
// Click it once and every later sign-up is delivered. (The confirmation then gives a random
// alias for the address; swapping it in below keeps the address out of the page source.)
//
// Set WAITLIST_ENDPOINT to '' to fall back to opening the visitor's mail app, addressed to
// CONTACT_EMAIL. Any endpoint that accepts a JSON POST works in its place.
export const WAITLIST_INBOX = 'mjgautamx@gmail.com';
export const WAITLIST_ENDPOINT = `https://formsubmit.co/ajax/${WAITLIST_INBOX}`;
export const WAITLIST_MESSAGE = 'I want to be beta tester';
export const CONTACT_EMAIL = 'support@spurth.com';
