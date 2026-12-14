// Where the "Get early access" email goes.
//
// Leave WAITLIST_ENDPOINT empty and the form opens the visitor's mail app with a
// ready-to-send message to CONTACT_EMAIL, so nothing is lost but nothing is stored
// either. Set it to a URL that accepts a JSON POST (`{ "email": "..." }`, for
// example a Formspree form, a Google Apps Script web app or a Supabase edge
// function) and the form posts there instead and shows the thank-you in place.
export const WAITLIST_ENDPOINT = '';
export const CONTACT_EMAIL = 'support@spurth.com';
