// Something is on its way. Beside words that say what, so it is read out to
// nobody. It stands still for a reader who has asked for less movement.
export const Spinner = () => (
  <span
    aria-hidden="true"
    className="inline-block size-3.5 shrink-0 animate-spin rounded-pill border-2 border-current border-r-transparent motion-reduce:animate-none"
  />
);
