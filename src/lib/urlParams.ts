/**
 * Current query parameters of the hash route, read at call time. React Router's functional
 * setSearchParams builds on the params from the last render, so two quick changes in a row can
 * lose the first one; building on the live URL avoids that.
 */
export function liveSearchParams(): URLSearchParams {
  const hash = window.location.hash
  const q = hash.indexOf('?')
  return new URLSearchParams(q >= 0 ? hash.slice(q + 1) : '')
}
