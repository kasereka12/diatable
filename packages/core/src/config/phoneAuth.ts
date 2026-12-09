/**
 * Channel of the phone sign-in code (Supabase phone auth, Twilio Verify).
 * 'whatsapp' needs a WhatsApp sender set up on the Twilio Verify service;
 * switch back to 'sms' here if WhatsApp delivery has to be turned off.
 * The code is checked the same way for both (verifyOtp type 'sms').
 */
// SMS until the WhatsApp sender is approved by Meta (owner, 2026-12-09).
export const PHONE_OTP_CHANNEL = 'sms' as 'sms' | 'whatsapp'
/** Shown in the texts ({{otpChannel}}): "par SMS" / "par WhatsApp". */
export const PHONE_OTP_CHANNEL_LABEL = PHONE_OTP_CHANNEL === 'whatsapp' ? 'WhatsApp' : 'SMS'
