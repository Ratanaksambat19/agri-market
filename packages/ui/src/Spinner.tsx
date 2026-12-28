/** Only for the eyes. Say "loading" with aria-busy or a status text next to it. */
export function Spinner() {
  return <span aria-hidden="true" className="block size-5 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}
