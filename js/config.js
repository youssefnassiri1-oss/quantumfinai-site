
// Only these HTTPS origins use the original production services.
// Other origins use a self-contained demo with no authentication or partner calls.
export const demo = !['https://quantumfinai.me'].includes(location.origin);
export const support = 'support@quantumfinai.me';
export const withdrawals = true;



