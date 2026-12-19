import { useEffect, useState } from "react";
import { request } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

// untuk status loading, success, empty dan error
export default function useFetch(path, { isEmpty } = {}) {
  const { token } = useAuth();
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let ignore = false;
    setState((s) => ({ ...s, status: "loading", error: null }));
    request(path, { token })
      .then((data) => {
        if (ignore) return;
        const empty = isEmpty ? isEmpty(data) : !data;
        setState({ status: empty ? "empty" : "success", data, error: null }); 
      })
      .catch((err) => !ignore && setState({ status: "error", data: null, error: err.message }));
    return () => { ignore = true; };
  }, 
  [path, token, tick]);

  return { ...state, retry: () => setTick((t) => t + 1) };
}
