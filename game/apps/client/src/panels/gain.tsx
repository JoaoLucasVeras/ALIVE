/** What was just added to a store, such as +54. */
export function Gain({ amount }: { amount: number | undefined }) {
  return amount ? <em class="delta up">+{amount}</em> : null;
}
