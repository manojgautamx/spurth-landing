// Where the "Get early access" email goes.
//
// The site is static (GitHub Pages), so the form posts to Web3Forms (web3forms.com), a free
// form-to-email service. Each sign-up arrives in the inbox the key was created for as an email
// whose reply-to is the visitor's address and whose message reads "I want to be beta tester".
//
// Setup: enter the inbox address at https://web3forms.com, copy the access key it emails you
// and paste it into WEB3FORMS_KEY. The key is meant to be public (it can only send mail to that
// one inbox). While it is empty the form falls back to opening the visitor's mail app,
// addressed to WAITLIST_INBOX.
export const WEB3FORMS_KEY = '06dce5d4-b2c7-4882-9731-501e400a9923';
export const WAITLIST_ENDPOINT = WEB3FORMS_KEY ? 'https://api.web3forms.com/submit' : '';
export const WAITLIST_MESSAGE = 'I want to be beta tester';
export const WAITLIST_INBOX = 'mjgautamx@gmail.com'; // the fallback's recipient
export const CONTACT_EMAIL = 'support@spurth.com'; // the footer's Contact link
