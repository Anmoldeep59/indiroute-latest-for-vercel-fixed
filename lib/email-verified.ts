export function isCustomerEmailVerified(
  user: { emailVerified: boolean },
  profile: { emailOtpVerified?: boolean },
) {
  return user.emailVerified || profile.emailOtpVerified === true;
}
