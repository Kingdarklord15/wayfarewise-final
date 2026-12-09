import { useEffect, useState } from "react";
import { travelService } from "../services/travelService";

let cache = null;

export default function useCatalogue() {
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (cache) return;
    travelService.catalogue().then((d) => { cache = d; setData(d); }).catch(() => {});
  }, []);
  return data || { destinations: [], cities: [] };
}
