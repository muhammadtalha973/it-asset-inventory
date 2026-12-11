import { useEffect, useState } from 'react';

/**
 * Returns `value`, but only after it stopped changing for `delay` ms.
 * Used for the search box: we call the API once the user stops typing,
 * not on every key press.
 */
export default function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
