
// Keep rewards as integer points. Convert to a two-decimal display only at the UI boundary.
export const fmt = value => Number(value || 0).toLocaleString('en-US');
export const usd = points => {
  const value = Number(points || 0);
  const cents = Math.round(Math.abs(value) / 10);
  return (value < 0 && cents ? '-$' : '$') + (cents / 100).toFixed(2);
};

export const methods = [
  ['paypal','PayPal','Recipient email','Cash transfer to a PayPal account.'],
  ['amazon','Amazon','Recipient email','Gift card for your store region.'],
  ['binance','Binance','Binance Pay ID','Send to a Binance Pay ID.'],
  ['googleplay','Google Play','Recipient email','Gift card for your Play Store country.'],
  ['itunes','Apple / iTunes','Recipient email','Gift card for your Apple account region.'],
  ['bitcoin','Bitcoin','Bitcoin address (BTC)','Use the Bitcoin network only.'],
  ['usdt','USDT','USDT address (TRC-20)','Use the TRC-20 network only.'],
  ['litecoin','Litecoin','Litecoin address (LTC)','Use the Litecoin network only.'],
  ['cwallet','Cwallet','Cwallet ID','Send to a Cwallet account.']
].map(([code,label,field,hint]) => ({
  code, label, field, hint, gift:['amazon','itunes','googleplay'].includes(code),
  image:['paypal','binance','bitcoin','googleplay','itunes','litecoin','usdt'].includes(code) ? `assets/${code}.svg` : ''
}));
export const method = code => methods.find(x => x.code === code);
export const minimum = option => Math.max(method(option.code)?.gift ? 5000 : 1, Number(option.min_points) || 1000);

export function validateAmount(option, points, balance) {
  if (!option || !method(option.code)) throw Error('Choose an available payout method.');
  if (!Number.isSafeInteger(points) || points < minimum(option)) {
    throw Error('Enter whole points meeting the minimum.');
  }
  if (!Number.isSafeInteger(balance) || points > balance) throw Error('This amount exceeds your available balance.');
}


