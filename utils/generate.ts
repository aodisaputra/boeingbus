export function generateBookingCode(length = 6): string {
  let number = "";
  for (let i = 0; i < length; i++) {
    number += Math.floor(Math.random() * 10);
  }
  return `BB-${number}`;
}

export function generateExpireTime(hour: number): Date {
	return new Date(Date.now() + hour * 60 * 60 * 1000);
}