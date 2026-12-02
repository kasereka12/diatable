/**
 * Channel of the phone sign-in code (Supabase phone auth, Twilio Verify).
 * 'whatsapp' needs a WhatsApp sender set up on the Twilio Verify service;
 * switch back to 'sms' here if WhatsApp delivery has to be turned off.
 * The code is checked the same way for both (verifyOtp type 'sms').
 */
export const PHONE_OTP_CHANNEL: 'sms' | 'whatsapp' = 'whatsapp'
